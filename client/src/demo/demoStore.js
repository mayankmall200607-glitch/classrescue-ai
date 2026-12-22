/**
 * Browser-persisted Demo Mode store for ClassRescue.
 * Mirrors every Express API route using localStorage so the entire app works
 * on static hosts like Vercel when no backend URL is configured/reachable.
 */

import { INITIAL_FACULTY, INITIAL_ROOMS, INITIAL_SETTINGS, INITIAL_TIMETABLE } from './seedData.js';
import { parseDisruption } from './parser.js';
import { planDisruptionResolution, validateTimetable } from './scheduler.js';
import { formatSlotShort } from './timeUtils.js';

const DEMO_STORAGE_KEY = 'classrescue_demo_db_v1';
let memoryFallback = null;

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function createInitialDb() {
  const now = new Date().toISOString();
  return {
    entries: INITIAL_TIMETABLE.map((e) => ({
      ...e,
      origin_id: e.id,
      status: 'normal',
      is_active: 1,
      disruption_id: null,
      original_start_hour: null,
      original_end_hour: null,
      original_faculty_name: null,
      original_room_name: null,
      change_note: null,
      created_at: now,
    })),
    originalTimetable: INITIAL_TIMETABLE.map((e) => ({ ...e })),
    unavailability: [],
    logs: [],
    notifications: [],
    settings: { ...INITIAL_SETTINGS },
  };
}

function readDb() {
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Fallback to memory
    }
  }
  if (memoryFallback) return memoryFallback;
  const fresh = createInitialDb();
  writeDb(fresh);
  return fresh;
}

function writeDb(db) {
  memoryFallback = db;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }
}

function buildContext(db) {
  const activeTimetable = db.entries
    .filter((e) => e.is_active === 1)
    .sort((a, b) => a.start_hour - b.start_hour || a.class_name.localeCompare(b.class_name) || a.subject.localeCompare(b.subject));

  const faculty = INITIAL_FACULTY.map((f) => ({
    ...f,
    assignedEntries: activeTimetable.filter((e) => e.faculty_name === f.name),
    unavailability: db.unavailability
      .filter((u) => u.resource_type === 'faculty' && u.resource_name === f.name)
      .map((u) => ({ start: u.start_hour, end: u.end_hour, reason: u.reason, disruptionId: u.disruption_id })),
  }));

  const rooms = INITIAL_ROOMS.map((r) => ({
    ...r,
    assignedEntries: activeTimetable.filter((e) => e.room_name === r.name),
    unavailability: db.unavailability
      .filter((u) => (u.resource_type === 'classroom' || u.resource_type === 'lab') && u.resource_name === r.name)
      .map((u) => ({ start: u.start_hour, end: u.end_hour, reason: u.reason, disruptionId: u.disruption_id })),
  }));

  return { faculty, rooms, activeTimetable, unavailability: db.unavailability };
}

function buildFullState(db) {
  const { faculty, rooms, activeTimetable } = buildContext(db);
  const supersededEntries = db.entries
    .filter((e) => e.is_active === 0)
    .sort((a, b) => a.start_hour - b.start_hour || a.class_name.localeCompare(b.class_name));

  const unavailableFacultyNames = new Set(
    db.unavailability
      .filter((u) => u.resource_type === 'faculty' && u.start_hour <= 10 && u.end_hour >= 13)
      .map((u) => u.resource_name)
  );
  const activeFacultyCount = faculty.filter((f) => !unavailableFacultyNames.has(f.name)).length;
  const availableRoomsCount = rooms.filter((r) => {
    const blockedAllDay = db.unavailability.some(
      (u) => u.resource_name === r.name && u.start_hour <= 10 && u.end_hour >= 13
    );
    return !blockedAllDay && r.freePeriods.length > 0;
  }).length;

  return {
    stats: {
      totalClassesToday: activeTimetable.length,
      activeFaculty: activeFacultyCount,
      availableRooms: availableRoomsCount,
      disruptionsResolved: db.logs.filter((l) => l.status === 'resolved').length,
      pendingDisruptions: db.logs.filter((l) => l.status === 'pending' || l.status === 'failed').length,
    },
    timetable: activeTimetable,
    originalTimetable: db.originalTimetable,
    supersededEntries,
    faculty,
    rooms,
    unavailability: [...db.unavailability].reverse(),
    logs: [...db.logs].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    notifications: [...db.notifications].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    settings: { ...db.settings },
    demoMode: true,
    aiStatus: {
      geminiConfigured: false,
      model: 'rule-based-demo',
      mode: 'Demo Mode (Browser Rule-Based NLP)',
    },
  };
}

export function demoGetState() {
  return buildFullState(readDb());
}

export function demoAnalyzeDisruption(description) {
  const db = readDb();
  const ctx = buildContext(db);
  const parsed = parseDisruption(description, ctx);
  if (parsed.needsClarification) {
    return {
      needsClarification: true,
      clarificationQuestion: parsed.clarificationQuestion,
      parsed,
      feasible: false,
    };
  }
  const plan = planDisruptionResolution(parsed, ctx);
  return {
    needsClarification: false,
    ...plan,
  };
}

export function demoApplyDisruption(description) {
  const db = readDb();
  const ctx = buildContext(db);
  const parsed = parseDisruption(description, ctx);

  if (parsed.needsClarification) {
    const err = new Error(parsed.clarificationQuestion);
    err.status = 400;
    err.payload = { error: parsed.clarificationQuestion, needsClarification: true };
    throw err;
  }

  const plan = planDisruptionResolution(parsed, ctx);
  const now = new Date().toISOString();

  if (!plan.feasible || !plan.validation.passed) {
    const logId = uid('dis');
    db.logs.push({
      id: logId,
      description,
      disruption_type: parsed.disruptionType,
      resource_type: parsed.resourceType,
      resource_name: parsed.resourceName,
      start_hour: parsed.startHour,
      end_hour: parsed.endHour,
      parser_source: parsed.parserSource,
      affected: plan.affected,
      changes: plan.changes,
      validation: plan.validation,
      reason: plan.message,
      status: 'failed',
      created_at: now,
    });
    writeDb(db);

    const err = new Error(plan.message);
    err.status = 409;
    err.payload = { error: plan.message, plan, state: buildFullState(db) };
    throw err;
  }

  const combinedUnavail = [
    ...ctx.unavailability,
    {
      resource_type: parsed.resourceType,
      resource_name: parsed.resourceName,
      start_hour: parsed.startHour,
      end_hour: parsed.endHour,
      reason: parsed.summary || description,
    },
  ];
  const finalValidation = validateTimetable(plan.proposedTimetable, ctx, combinedUnavail);
  if (!finalValidation.passed) {
    const err = new Error('Final deterministic clash validation failed. Timetable was not modified.');
    err.status = 409;
    err.payload = { validation: finalValidation };
    throw err;
  }

  const disruptionId = uid('dis');

  db.unavailability.push({
    id: db.unavailability.length + 1,
    disruption_id: disruptionId,
    resource_type: parsed.resourceType,
    resource_name: parsed.resourceName,
    start_hour: parsed.startHour,
    end_hour: parsed.endHour,
    reason: parsed.summary || description,
    created_at: now,
  });

  for (const ch of plan.changes) {
    const old = ch.entry;
    const prop = ch.proposed;
    const archiveNote = `Moved from ${formatSlotShort(old.start_hour, old.end_hour)} (${old.faculty_name}, ${old.room_name}) → ${formatSlotShort(prop.start_hour, prop.end_hour)} (${prop.faculty_name}, ${prop.room_name})`;

    const oldIdx = db.entries.findIndex((e) => e.id === old.id);
    if (oldIdx !== -1) {
      db.entries[oldIdx] = {
        ...db.entries[oldIdx],
        is_active: 0,
        status: 'superseded',
        change_note: archiveNote,
      };
    }

    db.entries.push({
      id: `${old.origin_id}-${disruptionId}`,
      origin_id: old.origin_id,
      start_hour: prop.start_hour,
      end_hour: prop.end_hour,
      class_name: prop.class_name,
      subject: prop.subject,
      session_type: prop.session_type,
      faculty_name: prop.faculty_name,
      room_name: prop.room_name,
      status: 'rescheduled',
      is_active: 1,
      disruption_id: disruptionId,
      original_start_hour: old.original_start_hour ?? old.start_hour,
      original_end_hour: old.original_end_hour ?? old.end_hour,
      original_faculty_name: old.original_faculty_name ?? old.faculty_name,
      original_room_name: old.original_room_name ?? old.room_name,
      change_note: ch.reason,
      created_at: now,
    });

    db.notifications.push({
      id: uid('ntf'),
      disruption_id: disruptionId,
      class_name: ch.notice.className,
      subject: ch.notice.subject,
      time_label: ch.notice.timeLabel,
      faculty_name: ch.notice.facultyName,
      room_name: ch.notice.roomName,
      message: ch.notice.message,
      whatsapp_text: ch.notice.whatsappText,
      status: 'draft',
      created_at: now,
    });
  }

  const summaryReason =
    plan.changes.length > 0
      ? plan.changes.map((c) => `${c.shortTitle}: ${c.reason}`).join(' | ')
      : plan.message;

  db.logs.push({
    id: disruptionId,
    description,
    disruption_type: parsed.disruptionType,
    resource_type: parsed.resourceType,
    resource_name: parsed.resourceName,
    start_hour: parsed.startHour,
    end_hour: parsed.endHour,
    parser_source: parsed.parserSource,
    affected: plan.affected,
    changes: plan.changes,
    validation: finalValidation,
    reason: summaryReason,
    status: 'resolved',
    created_at: now,
  });

  writeDb(db);
  return {
    ok: true,
    disruptionId,
    plan: { ...plan, validation: finalValidation },
    state: buildFullState(db),
  };
}

export function demoReset() {
  const fresh = createInitialDb();
  writeDb(fresh);
  return { ok: true, state: buildFullState(fresh) };
}

export function demoSaveSettings(settings) {
  const db = readDb();
  const allowed = [
    'coordinator_name',
    'department',
    'college_name',
    'academic_term',
    'prefer_lowest_load',
    'auto_generate_notices',
  ];
  for (const key of allowed) {
    if (settings?.[key] !== undefined) {
      db.settings[key] = String(settings[key]);
    }
  }
  writeDb(db);
  return { ok: true, state: buildFullState(db) };
}

export function demoUpdateNotificationStatus(id, status) {
  const db = readDb();
  const target = db.notifications.find((n) => n.id === id);
  if (target) {
    target.status = status === 'copied' ? 'copied' : 'draft';
    writeDb(db);
  }
  return { ok: true, state: buildFullState(db) };
}

