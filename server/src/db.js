/**
 * Persistent SQLite database layer using Node.js built-in node:sqlite (DatabaseSync).
 * Stores timetable entries (original, active, rescheduled, superseded), faculty/room
 * availability, active resource disruptions, change logs, and student notices.
 */

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_FACULTY, INITIAL_ROOMS, INITIAL_TIMETABLE } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = process.env.CLASSRESCUE_DB_PATH || path.join(DATA_DIR, 'classrescue.db');

let dbInstance = null;

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  dbInstance = new DatabaseSync(DB_PATH);
  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  initSchema(dbInstance);

  // Seed once if empty
  const countRow = dbInstance.prepare('SELECT COUNT(*) as c FROM faculty').get();
  if (countRow.c === 0) {
    seedDatabase(dbInstance);
  }
  return dbInstance;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS faculty (
      name TEXT PRIMARY KEY,
      department TEXT NOT NULL,
      title TEXT NOT NULL,
      honorific TEXT NOT NULL,
      subjects_json TEXT NOT NULL,
      email TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faculty_free_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_name TEXT NOT NULL REFERENCES faculty(name) ON DELETE CASCADE,
      start_hour INTEGER NOT NULL,
      end_hour INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      name TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('classroom', 'lab')),
      capacity INTEGER NOT NULL,
      building TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_free_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_name TEXT NOT NULL REFERENCES rooms(name) ON DELETE CASCADE,
      start_hour INTEGER NOT NULL,
      end_hour INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS timetable_entries (
      id TEXT PRIMARY KEY,
      origin_id TEXT NOT NULL,
      start_hour INTEGER NOT NULL,
      end_hour INTEGER NOT NULL,
      class_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      session_type TEXT NOT NULL CHECK(session_type IN ('lecture', 'lab')),
      faculty_name TEXT NOT NULL REFERENCES faculty(name),
      room_name TEXT NOT NULL REFERENCES rooms(name),
      status TEXT NOT NULL CHECK(status IN ('normal', 'rescheduled', 'superseded')),
      is_active INTEGER NOT NULL DEFAULT 1,
      disruption_id TEXT,
      original_start_hour INTEGER,
      original_end_hour INTEGER,
      original_faculty_name TEXT,
      original_room_name TEXT,
      change_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS original_timetable (
      id TEXT PRIMARY KEY,
      start_hour INTEGER NOT NULL,
      end_hour INTEGER NOT NULL,
      class_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      session_type TEXT NOT NULL,
      faculty_name TEXT NOT NULL,
      room_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS resource_unavailability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      disruption_id TEXT NOT NULL,
      resource_type TEXT NOT NULL CHECK(resource_type IN ('faculty', 'classroom', 'lab')),
      resource_name TEXT NOT NULL,
      start_hour INTEGER NOT NULL,
      end_hour INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS disruption_logs (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      disruption_type TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_name TEXT NOT NULL,
      start_hour INTEGER,
      end_hour INTEGER,
      parser_source TEXT NOT NULL,
      affected_json TEXT NOT NULL,
      changes_json TEXT NOT NULL,
      validation_json TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('resolved', 'failed', 'pending')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      disruption_id TEXT NOT NULL,
      class_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      time_label TEXT NOT NULL,
      faculty_name TEXT NOT NULL,
      room_name TEXT NOT NULL,
      message TEXT NOT NULL,
      whatsapp_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export function seedDatabase(db) {
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.exec(`
      DELETE FROM notifications;
      DELETE FROM disruption_logs;
      DELETE FROM resource_unavailability;
      DELETE FROM timetable_entries;
      DELETE FROM original_timetable;
      DELETE FROM faculty_free_periods;
      DELETE FROM room_free_periods;
      DELETE FROM faculty;
      DELETE FROM rooms;
    `);

    const insertFaculty = db.prepare(
      'INSERT INTO faculty (name, department, title, honorific, subjects_json, email) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insertFacultyFree = db.prepare(
      'INSERT INTO faculty_free_periods (faculty_name, start_hour, end_hour) VALUES (?, ?, ?)'
    );
    for (const f of INITIAL_FACULTY) {
      insertFaculty.run(f.name, f.department, f.title, f.honorific, JSON.stringify(f.subjects), f.email);
      for (const p of f.freePeriods) {
        insertFacultyFree.run(f.name, p.start, p.end);
      }
    }

    const insertRoom = db.prepare(
      'INSERT INTO rooms (name, display_name, type, capacity, building) VALUES (?, ?, ?, ?, ?)'
    );
    const insertRoomFree = db.prepare(
      'INSERT INTO room_free_periods (room_name, start_hour, end_hour) VALUES (?, ?, ?)'
    );
    for (const r of INITIAL_ROOMS) {
      insertRoom.run(r.name, r.displayName, r.type, r.capacity, r.building);
      for (const p of r.freePeriods) {
        insertRoomFree.run(r.name, p.start, p.end);
      }
    }

    const insertEntry = db.prepare(`
      INSERT INTO timetable_entries (
        id, origin_id, start_hour, end_hour, class_name, subject, session_type,
        faculty_name, room_name, status, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'normal', 1, ?)
    `);
    const insertOriginal = db.prepare(`
      INSERT INTO original_timetable (
        id, start_hour, end_hour, class_name, subject, session_type, faculty_name, room_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of INITIAL_TIMETABLE) {
      insertEntry.run(
        e.id,
        e.id,
        e.start_hour,
        e.end_hour,
        e.class_name,
        e.subject,
        e.session_type,
        e.faculty_name,
        e.room_name,
        now
      );
      insertOriginal.run(
        e.id,
        e.start_hour,
        e.end_hour,
        e.class_name,
        e.subject,
        e.session_type,
        e.faculty_name,
        e.room_name
      );
    }

    const upsertSetting = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING'
    );
    upsertSetting.run('coordinator_name', 'Dr. Meera Nair');
    upsertSetting.run('department', 'Computer Engineering');
    upsertSetting.run('college_name', 'AIgnite Institute of Technology');
    upsertSetting.run('academic_term', 'Even Semester 2026');
    upsertSetting.run('prefer_lowest_load', 'true');
    upsertSetting.run('auto_generate_notices', 'true');

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function resetDatabase() {
  const db = getDb();
  seedDatabase(db);
  return getFullState(db);
}

/**
 * Helper loaders used across API routes and the scheduling engine.
 */
export function getFacultyList(db = getDb()) {
  const rows = db.prepare('SELECT * FROM faculty ORDER BY name').all();
  const frees = db.prepare('SELECT * FROM faculty_free_periods ORDER BY start_hour').all();
  const active = db
    .prepare('SELECT * FROM timetable_entries WHERE is_active = 1 ORDER BY start_hour, class_name')
    .all();
  const unavail = db
    .prepare("SELECT * FROM resource_unavailability WHERE resource_type = 'faculty' ORDER BY start_hour")
    .all();

  return rows.map((f) => ({
    ...f,
    subjects: JSON.parse(f.subjects_json),
    freePeriods: frees
      .filter((fp) => fp.faculty_name === f.name)
      .map((fp) => ({ start: fp.start_hour, end: fp.end_hour })),
    assignedEntries: active.filter((e) => e.faculty_name === f.name),
    unavailability: unavail
      .filter((u) => u.resource_name === f.name)
      .map((u) => ({ start: u.start_hour, end: u.end_hour, reason: u.reason, disruptionId: u.disruption_id })),
  }));
}

export function getRoomList(db = getDb()) {
  const rows = db.prepare('SELECT * FROM rooms ORDER BY type, name').all();
  const frees = db.prepare('SELECT * FROM room_free_periods ORDER BY start_hour').all();
  const active = db
    .prepare('SELECT * FROM timetable_entries WHERE is_active = 1 ORDER BY start_hour, class_name')
    .all();
  const unavail = db
    .prepare("SELECT * FROM resource_unavailability WHERE resource_type IN ('classroom', 'lab') ORDER BY start_hour")
    .all();

  return rows.map((r) => ({
    ...r,
    freePeriods: frees
      .filter((fp) => fp.room_name === r.name)
      .map((fp) => ({ start: fp.start_hour, end: fp.end_hour })),
    assignedEntries: active.filter((e) => e.room_name === r.name),
    unavailability: unavail
      .filter((u) => u.resource_name === r.name)
      .map((u) => ({ start: u.start_hour, end: u.end_hour, reason: u.reason, disruptionId: u.disruption_id })),
  }));
}

export function getActiveTimetable(db = getDb()) {
  return db
    .prepare('SELECT * FROM timetable_entries WHERE is_active = 1 ORDER BY start_hour, class_name, subject')
    .all();
}

export function getOriginalTimetable(db = getDb()) {
  return db
    .prepare('SELECT * FROM original_timetable ORDER BY start_hour, class_name, subject')
    .all();
}

export function getSupersededEntries(db = getDb()) {
  return db
    .prepare('SELECT * FROM timetable_entries WHERE is_active = 0 ORDER BY start_hour, class_name')
    .all();
}

export function getUnavailability(db = getDb()) {
  return db.prepare('SELECT * FROM resource_unavailability ORDER BY created_at DESC').all();
}

export function getDisruptionLogs(db = getDb()) {
  return db
    .prepare('SELECT * FROM disruption_logs ORDER BY created_at DESC')
    .all()
    .map((l) => ({
      ...l,
      affected: JSON.parse(l.affected_json),
      changes: JSON.parse(l.changes_json),
      validation: JSON.parse(l.validation_json),
    }));
}

export function getNotifications(db = getDb()) {
  return db.prepare('SELECT * FROM notifications ORDER BY created_at DESC').all();
}

export function getSettings(db = getDb()) {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function getFullState(db = getDb()) {
  const activeTimetable = getActiveTimetable(db);
  const originalTimetable = getOriginalTimetable(db);
  const supersededEntries = getSupersededEntries(db);
  const faculty = getFacultyList(db);
  const rooms = getRoomList(db);
  const logs = getDisruptionLogs(db);
  const notifications = getNotifications(db);
  const unavailability = getUnavailability(db);
  const settings = getSettings(db);

  const unavailableFacultyNames = new Set(
    unavailability.filter((u) => u.resource_type === 'faculty' && u.start_hour <= 10 && u.end_hour >= 13).map((u) => u.resource_name)
  );
  const activeFacultyCount = faculty.filter((f) => !unavailableFacultyNames.has(f.name)).length;
  const availableRoomsCount = rooms.filter((r) => {
    const blockedAllDay = unavailability.some(
      (u) => u.resource_name === r.name && u.start_hour <= 10 && u.end_hour >= 13
    );
    return !blockedAllDay && r.freePeriods.length > 0;
  }).length;

  return {
    stats: {
      totalClassesToday: activeTimetable.length,
      activeFaculty: activeFacultyCount,
      availableRooms: availableRoomsCount,
      disruptionsResolved: logs.filter((l) => l.status === 'resolved').length,
      pendingDisruptions: logs.filter((l) => l.status === 'pending' || l.status === 'failed').length,
    },
    timetable: activeTimetable,
    originalTimetable,
    supersededEntries,
    faculty,
    rooms,
    unavailability,
    logs,
    notifications,
    settings,
    aiStatus: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      mode:
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()
          ? 'Gemini AI (with rule-based fallback)'
          : 'Rule-Based NLP Engine (offline-ready)',
    },
  };
}

