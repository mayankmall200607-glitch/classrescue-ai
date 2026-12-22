/**
 * ClassRescue Express Backend API Server
 * Serves REST endpoints for timetable state, AI disruption analysis,
 * validated commit/apply operations, notifications, demo reset, and settings.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getActiveTimetable,
  getDb,
  getFacultyList,
  getFullState,
  getRoomList,
  getUnavailability,
  resetDatabase,
} from './db.js';
import { parseDisruption } from './parser.js';
import { planDisruptionResolution, validateTimetable } from './scheduler.js';
import { formatSlotShort } from './timeUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Initialize DB on boot
getDb();

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ClassRescue API',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
  });
});

// Full dashboard/app state
app.get('/api/state', (_req, res) => {
  try {
    res.json(getFullState());
  } catch (err) {
    console.error('[GET /api/state]', err);
    res.status(500).json({ error: 'Failed to load ClassRescue state.' });
  }
});

// Analyze a natural language disruption WITHOUT modifying the database
app.post('/api/disruptions/analyze', async (req, res) => {
  try {
    const description = String(req.body?.description || '').trim();
    const db = getDb();
    const faculty = getFacultyList(db);
    const rooms = getRoomList(db);
    const activeTimetable = getActiveTimetable(db);
    const unavailability = getUnavailability(db);

    const parsed = await parseDisruption(description, { faculty, rooms });

    if (parsed.needsClarification) {
      return res.json({
        needsClarification: true,
        clarificationQuestion: parsed.clarificationQuestion,
        parsed,
        feasible: false,
      });
    }

    const plan = planDisruptionResolution(parsed, {
      faculty,
      rooms,
      activeTimetable,
      unavailability,
    });

    return res.json({
      needsClarification: false,
      ...plan,
    });
  } catch (err) {
    console.error('[POST /api/disruptions/analyze]', err);
    res.status(500).json({ error: 'Failed to analyze disruption.' });
  }
});

// Confirm and commit a disruption resolution inside a SQLite transaction.
// ALWAYS re-plans and independently re-validates on the server before writing.
app.post('/api/disruptions/apply', async (req, res) => {
  try {
    const description = String(req.body?.description || '').trim();
    const db = getDb();
    const faculty = getFacultyList(db);
    const rooms = getRoomList(db);
    const activeTimetable = getActiveTimetable(db);
    const unavailability = getUnavailability(db);

    const parsed = await parseDisruption(description, { faculty, rooms });
    if (parsed.needsClarification) {
      return res.status(400).json({
        error: parsed.clarificationQuestion,
        needsClarification: true,
      });
    }

    const plan = planDisruptionResolution(parsed, {
      faculty,
      rooms,
      activeTimetable,
      unavailability,
    });

    // Hard fail-safe: NEVER update timetable if infeasible or validation failed
    if (!plan.feasible || !plan.validation.passed) {
      const logId = `dis-${crypto.randomBytes(4).toString('hex')}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO disruption_logs (
          id, description, disruption_type, resource_type, resource_name,
          start_hour, end_hour, parser_source, affected_json, changes_json,
          validation_json, reason, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'failed', ?)
      `).run(
        logId,
        description,
        parsed.disruptionType,
        parsed.resourceType,
        parsed.resourceName,
        parsed.startHour,
        parsed.endHour,
        parsed.parserSource,
        JSON.stringify(plan.affected),
        JSON.stringify(plan.changes),
        JSON.stringify(plan.validation),
        plan.message,
        now
      );

      return res.status(409).json({
        error: plan.message,
        plan,
        state: getFullState(db),
      });
    }

    // Re-validate proposed entries independently before committing
    const combinedUnavail = [
      ...unavailability,
      {
        resource_type: parsed.resourceType,
        resource_name: parsed.resourceName,
        start_hour: parsed.startHour,
        end_hour: parsed.endHour,
        reason: parsed.summary || description,
      },
    ];
    const finalValidation = validateTimetable(
      plan.proposedTimetable,
      { faculty, rooms },
      combinedUnavail
    );
    if (!finalValidation.passed) {
      return res.status(409).json({
        error: 'Final deterministic clash validation failed. Timetable was not modified.',
        validation: finalValidation,
      });
    }

    const disruptionId = `dis-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      // 1. Record unavailability block
      db.prepare(`
        INSERT INTO resource_unavailability (
          disruption_id, resource_type, resource_name, start_hour, end_hour, reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        disruptionId,
        parsed.resourceType,
        parsed.resourceName,
        parsed.startHour,
        parsed.endHour,
        parsed.summary || description,
        now
      );

      // 2. Archive old affected active entries (is_active = 0, status = 'superseded')
      //    and insert new rescheduled active entries.
      const archiveStmt = db.prepare(`
        UPDATE timetable_entries
        SET is_active = 0, status = 'superseded', change_note = ?
        WHERE id = ?
      `);
      const insertNewStmt = db.prepare(`
        INSERT INTO timetable_entries (
          id, origin_id, start_hour, end_hour, class_name, subject, session_type,
          faculty_name, room_name, status, is_active, disruption_id,
          original_start_hour, original_end_hour, original_faculty_name, original_room_name,
          change_note, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'rescheduled', 1, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insertNoticeStmt = db.prepare(`
        INSERT INTO notifications (
          id, disruption_id, class_name, subject, time_label,
          faculty_name, room_name, message, whatsapp_text, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)
      `);

      for (const ch of plan.changes) {
        const old = ch.entry;
        const prop = ch.proposed;
        const newId = `${old.origin_id}-${disruptionId}`;
        const archiveNote = `Moved from ${formatSlotShort(old.start_hour, old.end_hour)} (${old.faculty_name}, ${
          old.room_name
        }) → ${formatSlotShort(prop.start_hour, prop.end_hour)} (${prop.faculty_name}, ${prop.room_name})`;

        archiveStmt.run(archiveNote, old.id);

        insertNewStmt.run(
          newId,
          old.origin_id,
          prop.start_hour,
          prop.end_hour,
          prop.class_name,
          prop.subject,
          prop.session_type,
          prop.faculty_name,
          prop.room_name,
          disruptionId,
          old.original_start_hour ?? old.start_hour,
          old.original_end_hour ?? old.end_hour,
          old.original_faculty_name ?? old.faculty_name,
          old.original_room_name ?? old.room_name,
          ch.reason,
          now
        );

        insertNoticeStmt.run(
          `ntf-${crypto.randomBytes(4).toString('hex')}`,
          disruptionId,
          ch.notice.className,
          ch.notice.subject,
          ch.notice.timeLabel,
          ch.notice.facultyName,
          ch.notice.roomName,
          ch.notice.message,
          ch.notice.whatsappText,
          now
        );
      }

      // 3. Log the resolved disruption
      const summaryReason =
        plan.changes.length > 0
          ? plan.changes.map((c) => `${c.shortTitle}: ${c.reason}`).join(' | ')
          : plan.message;

      db.prepare(`
        INSERT INTO disruption_logs (
          id, description, disruption_type, resource_type, resource_name,
          start_hour, end_hour, parser_source, affected_json, changes_json,
          validation_json, reason, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'resolved', ?)
      `).run(
        disruptionId,
        description,
        parsed.disruptionType,
        parsed.resourceType,
        parsed.resourceName,
        parsed.startHour,
        parsed.endHour,
        parsed.parserSource,
        JSON.stringify(plan.affected),
        JSON.stringify(plan.changes),
        JSON.stringify(finalValidation),
        summaryReason,
        now
      );

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    return res.json({
      ok: true,
      disruptionId,
      plan: {
        ...plan,
        validation: finalValidation,
      },
      state: getFullState(db),
    });
  } catch (err) {
    console.error('[POST /api/disruptions/apply]', err);
    res.status(500).json({ error: 'Failed to apply disruption resolution.' });
  }
});

// Reset database to original exact sample dataset
app.post('/api/reset', (_req, res) => {
  try {
    const state = resetDatabase();
    res.json({ ok: true, state });
  } catch (err) {
    console.error('[POST /api/reset]', err);
    res.status(500).json({ error: 'Failed to reset database.' });
  }
});

// Update coordinator settings
app.put('/api/settings', (req, res) => {
  try {
    const db = getDb();
    const allowed = [
      'coordinator_name',
      'department',
      'college_name',
      'academic_term',
      'prefer_lowest_load',
      'auto_generate_notices',
    ];
    const stmt = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) {
        stmt.run(key, String(req.body[key]));
      }
    }
    res.json({ ok: true, state: getFullState(db) });
  } catch (err) {
    console.error('[PUT /api/settings]', err);
    res.status(500).json({ error: 'Failed to save settings.' });
  }
});

// Mark notification copied/draft status
app.patch('/api/notifications/:id', (req, res) => {
  try {
    const db = getDb();
    const status = req.body?.status === 'copied' ? 'copied' : 'draft';
    db.prepare('UPDATE notifications SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ ok: true, state: getFullState(db) });
  } catch (err) {
    console.error('[PATCH /api/notifications/:id]', err);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

// Serve built frontend in production if present
const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`ClassRescue API server running on http://localhost:${PORT}`);
  console.log(
    `Parser mode: ${
      process.env.GEMINI_API_KEY?.trim() ? 'Gemini AI + rule-based fallback' : 'Rule-Based NLP (offline-ready)'
    }`
  );
});

