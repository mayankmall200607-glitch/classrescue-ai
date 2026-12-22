/**
 * Automated verification of ClassRescue's NLP parser, smart rescheduler,
 * deterministic clash validator, and exact two-disruption scenario.
 */

import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

// Use isolated temp DB so test never mutates user workspace data
process.env.CLASSRESCUE_DB_PATH = path.join(os.tmpdir(), `classrescue-test-${Date.now()}.db`);

const { getDb, resetDatabase, getFacultyList, getRoomList, getActiveTimetable, getUnavailability } =
  await import('../src/db.js');
const { parseDisruption } = await import('../src/parser.js');
const { planDisruptionResolution, validateTimetable } = await import('../src/scheduler.js');

getDb();
resetDatabase();

function getCtx() {
  const db = getDb();
  return {
    faculty: getFacultyList(db),
    rooms: getRoomList(db),
    activeTimetable: getActiveTimetable(db),
    unavailability: getUnavailability(db),
  };
}

function commitPlanInTest(plan) {
  const db = getDb();
  const now = new Date().toISOString();
  const disId = `test-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(
    'INSERT INTO resource_unavailability (disruption_id, resource_type, resource_name, start_hour, end_hour, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(disId, plan.parsed.resourceType, plan.parsed.resourceName, plan.parsed.startHour, plan.parsed.endHour, 'test', now);
  for (const ch of plan.changes) {
    db.prepare('UPDATE timetable_entries SET is_active = 0, status = ? WHERE id = ?').run('superseded', ch.entry.id);
    db.prepare(
      `INSERT INTO timetable_entries (id, origin_id, start_hour, end_hour, class_name, subject, session_type, faculty_name, room_name, status, is_active, disruption_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'rescheduled', 1, ?, ?)`
    ).run(
      `${ch.entry.origin_id}-${disId}`,
      ch.entry.origin_id,
      ch.proposed.start_hour,
      ch.proposed.end_hour,
      ch.proposed.class_name,
      ch.proposed.subject,
      ch.proposed.session_type,
      ch.proposed.faculty_name,
      ch.proposed.room_name,
      disId,
      now
    );
  }
}

console.log('1) Testing NLP expression variations...');
for (const phrase of [
  'Patil sir is on leave after 11.',
  "Patil sir won't be available post 11.",
  'Patil faculty is absent from 11 AM.',
]) {
  const p = await parseDisruption(phrase, getCtx());
  assert.equal(p.needsClarification, false, `Should parse: ${phrase}`);
  assert.equal(p.resourceType, 'faculty');
  assert.equal(p.resourceName, 'Patil');
  assert.equal(p.startHour, 11);
  assert.equal(p.endHour, 13);
}

const ambig1 = await parseDisruption('Patil sir is on leave', getCtx());
assert.equal(ambig1.needsClarification, true, 'Missing time should request clarification');

const ambig2 = await parseDisruption('Lab PCs are down today', getCtx());
assert.equal(ambig2.needsClarification, true, 'Missing lab name should request clarification');
console.log('   PASS: All NLP parsing & clarification tests passed.');

console.log('2) Testing Disruption 1: "Patil sir is on leave after 11."');
const p1 = await parseDisruption('Patil sir is on leave after 11.', getCtx());
const plan1 = planDisruptionResolution(p1, getCtx());
assert.equal(plan1.feasible, true);
assert.equal(plan1.affected.length, 1);
assert.equal(plan1.affected[0].class_name, 'SY-B');
assert.equal(plan1.affected[0].subject, 'DSA');
assert.equal(plan1.changes[0].proposed.faculty_name, 'Deshmukh');
assert.equal(plan1.changes[0].proposed.room_name, '302');
assert.equal(plan1.changes[0].proposed.start_hour, 11);
assert.equal(plan1.changes[0].proposed.end_hour, 12);
assert.equal(plan1.validation.passed, true);
assert.equal(
  plan1.changes[0].notice.message,
  'NOTICE: SY-B students are informed that the DSA lecture scheduled from 11 AM to 12 PM will now be conducted by Deshmukh sir in Room 302.'
);
commitPlanInTest(plan1);
console.log('   PASS: SY-B DSA 11–12 reassigned Patil -> Deshmukh in Room 302.');

console.log('3) Testing Disruption 2: "Lab 2 PCs are down today." (on UPDATED timetable)');
const p2 = await parseDisruption('Lab 2 PCs are down today.', getCtx());
assert.equal(p2.resourceType, 'lab');
assert.equal(p2.resourceName, 'Lab 2');
const plan2 = planDisruptionResolution(p2, getCtx());
assert.equal(plan2.feasible, true);
assert.equal(plan2.affected.length, 1);
assert.equal(plan2.affected[0].class_name, 'SY-A');
assert.equal(plan2.affected[0].subject, 'DBMS Lab');
assert.equal(plan2.changes[0].proposed.start_hour, 12);
assert.equal(plan2.changes[0].proposed.end_hour, 13);
assert.equal(plan2.changes[0].proposed.faculty_name, 'Kulkarni');
assert.equal(plan2.changes[0].proposed.room_name, 'Lab 1');
assert.equal(plan2.validation.passed, true);
assert.equal(plan2.previouslyRescheduledVerified.length, 1);
assert.equal(plan2.previouslyRescheduledVerified[0].stillValid, true);
assert.equal(
  plan2.changes[0].notice.message,
  'NOTICE: SY-A students are informed that the DBMS Lab scheduled from 11 AM to 12 PM has been rescheduled to 12 PM–1 PM in Lab 1. Kulkarni sir will conduct the session.'
);
commitPlanInTest(plan2);

const finalActive = getActiveTimetable(getDb());
assert.equal(finalActive.length, 4, 'Final active timetable MUST have exactly 4 active lectures');
assert.equal(
  finalActive.some((e) => e.subject === 'DBMS Lab' && e.start_hour === 11),
  false,
  'Old 11-12 DBMS Lab must NOT remain active'
);
assert.equal(
  finalActive.some(
    (e) => e.class_name === 'SY-A' && e.subject === 'DBMS Lab' && e.start_hour === 12 && e.room_name === 'Lab 1' && e.faculty_name === 'Kulkarni'
  ),
  true,
  'New 12-1 DBMS Lab in Lab 1 with Kulkarni MUST be active'
);
assert.equal(
  finalActive.some(
    (e) => e.class_name === 'SY-B' && e.subject === 'DSA' && e.start_hour === 11 && e.room_name === '302' && e.faculty_name === 'Deshmukh'
  ),
  true,
  'Deshmukh replacement MUST remain active'
);
const finalValidation = validateTimetable(finalActive, getCtx(), getUnavailability(getDb()));
assert.equal(finalValidation.passed, true);
console.log('   PASS: Final active timetable has exactly 4 zero-clash lectures.');

console.log('4) Testing infeasible disruption: "Lab 1 PCs are down today." (both labs now dead)');
const p3 = await parseDisruption('Lab 1 PCs are down today.', getCtx());
const plan3 = planDisruptionResolution(p3, getCtx());
assert.equal(plan3.feasible, false);
assert.match(plan3.message, /No feasible solution found/i);
console.log('   PASS: Correctly refused to place DBMS Lab in Room 303 and returned infeasible.');

console.log('5) Testing Reset + "Kulkarni is absent all day" (Deshmukh free 11-1 in Lab 2)');
resetDatabase();
const p4 = await parseDisruption('Kulkarni is absent all day', getCtx());
const plan4 = planDisruptionResolution(p4, getCtx());
assert.equal(plan4.feasible, true);
assert.equal(plan4.changes[0].proposed.faculty_name, 'Deshmukh');
assert.equal(plan4.changes[0].proposed.room_name, 'Lab 2');
console.log('   PASS:', plan4.changes[0].shortTitle);

console.log('6) Testing Reset + "Room 301 is unavailable 10-11" (should move to Room 303)');
resetDatabase();
const p5 = await parseDisruption('Room 301 is unavailable 10-11', getCtx());
const plan5 = planDisruptionResolution(p5, getCtx());
assert.equal(plan5.feasible, true);
assert.equal(plan5.changes[0].proposed.room_name, '303');
assert.equal(plan5.changes[0].proposed.faculty_name, 'Patil');
console.log('   PASS:', plan5.changes[0].shortTitle);

console.log('\nALL SCENARIO TESTS COMPLETED SUCCESSFULLY!');
