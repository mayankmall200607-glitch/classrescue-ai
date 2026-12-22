/**
 * Pure browser-compatible Smart Rescheduling Engine & Deterministic Clash Validator
 * for ClassRescue Demo Mode. Mirrors server/src/scheduler.js identically.
 */

import { ALL_SLOTS, formatSlotRange, formatSlotShort, rangeContains, rangesOverlap } from './timeUtils.js';
import { buildStudentNotice } from './notifier.js';

function isFacultyAvailableForSlot(faculty, start, end, activeEntries, allUnavailability, ignoreEntryId = null) {
  const isBlocked = allUnavailability.some(
    (u) =>
      u.resource_type === 'faculty' &&
      u.resource_name === faculty.name &&
      rangesOverlap(u.start_hour, u.end_hour, start, end)
  );
  if (isBlocked) return { ok: false, reason: `${faculty.name} is marked unavailable during this slot` };

  const clash = activeEntries.find(
    (e) =>
      e.id !== ignoreEntryId &&
      e.faculty_name === faculty.name &&
      rangesOverlap(e.start_hour, e.end_hour, start, end)
  );
  if (clash) {
    return {
      ok: false,
      reason: `${faculty.name} is already teaching ${clash.class_name} (${clash.subject}) at ${formatSlotShort(
        clash.start_hour,
        clash.end_hour
      )}`,
    };
  }

  const inListedFree = faculty.freePeriods.some((fp) => rangeContains(fp.start, fp.end, start, end));
  if (!inListedFree) {
    return {
      ok: false,
      reason: `${faculty.name} has no listed free period covering ${formatSlotShort(start, end)}`,
    };
  }

  return { ok: true, reason: `${faculty.name} is explicitly free during ${formatSlotRange(start, end)}` };
}

function isRoomAvailableForSlot(
  room,
  sessionType,
  start,
  end,
  activeEntries,
  allUnavailability,
  { ignoreEntryId = null, keepSameRoom = false } = {}
) {
  if (sessionType === 'lab' && room.type !== 'lab') {
    return {
      ok: false,
      reason: `Room ${room.name} is a classroom, not a laboratory. Labs can never be assigned to ordinary classrooms.`,
    };
  }

  const isBlocked = allUnavailability.some(
    (u) =>
      (u.resource_type === 'classroom' || u.resource_type === 'lab') &&
      u.resource_name === room.name &&
      rangesOverlap(u.start_hour, u.end_hour, start, end)
  );
  if (isBlocked) return { ok: false, reason: `${room.display_name} is marked unavailable during this slot` };

  const clash = activeEntries.find(
    (e) =>
      e.id !== ignoreEntryId &&
      e.room_name === room.name &&
      rangesOverlap(e.start_hour, e.end_hour, start, end)
  );
  if (clash) {
    return {
      ok: false,
      reason: `${room.display_name} is occupied by ${clash.class_name} (${clash.subject}) at ${formatSlotShort(
        clash.start_hour,
        clash.end_hour
      )}`,
    };
  }

  if (!keepSameRoom) {
    const inListedFree = room.freePeriods.some((fp) => rangeContains(fp.start, fp.end, start, end));
    if (!inListedFree) {
      return {
        ok: false,
        reason: `${room.display_name} has no listed free period covering ${formatSlotShort(start, end)}`,
      };
    }
  }

  return {
    ok: true,
    reason: keepSameRoom
      ? `${room.display_name} remains assigned to the affected class`
      : `${room.display_name} is explicitly free during ${formatSlotRange(start, end)}`,
  };
}

function isClassFreeForSlot(className, start, end, activeEntries, ignoreEntryId = null) {
  const clash = activeEntries.find(
    (e) =>
      e.id !== ignoreEntryId &&
      e.class_name === className &&
      rangesOverlap(e.start_hour, e.end_hour, start, end)
  );
  if (clash) {
    return {
      ok: false,
      reason: `${className} already attends ${clash.subject} (${clash.faculty_name}) at ${formatSlotShort(
        clash.start_hour,
        clash.end_hour
      )}`,
    };
  }
  return { ok: true, reason: `${className} has no other lecture during ${formatSlotRange(start, end)}` };
}

function formatFreePeriods(freePeriods) {
  if (!freePeriods || freePeriods.length === 0) return 'no listed free periods';
  return freePeriods.map((p) => formatSlotRange(p.start, p.end)).join(', ');
}

function countFacultyLoad(facultyName, activeEntries) {
  return activeEntries.filter((e) => e.faculty_name === facultyName).length;
}

function teachesSameClassAdjacent(facultyName, className, slotStart, slotEnd, activeEntries) {
  return activeEntries.some(
    (e) =>
      e.faculty_name === facultyName &&
      e.class_name === className &&
      (e.end_hour === slotStart || e.start_hour === slotEnd)
  );
}

function findCandidatesForEntry(entry, context, workingTimetable, combinedUnavailability) {
  const { faculty, rooms } = context;
  const origFaculty = faculty.find((f) => f.name === entry.faculty_name);
  const origRoom = rooms.find((r) => r.name === entry.room_name);
  const candidates = [];

  const facultyOkAtOrigSlot = origFaculty
    ? !combinedUnavailability.some(
        (u) =>
          u.resource_type === 'faculty' &&
          u.resource_name === origFaculty.name &&
          rangesOverlap(u.start_hour, u.end_hour, entry.start_hour, entry.end_hour)
      )
    : false;

  const roomOkAtOrigSlot = origRoom
    ? !combinedUnavailability.some(
        (u) =>
          (u.resource_type === 'classroom' || u.resource_type === 'lab') &&
          u.resource_name === origRoom.name &&
          rangesOverlap(u.start_hour, u.end_hour, entry.start_hour, entry.end_hour)
      )
    : false;

  if (isClassFreeForSlot(entry.class_name, entry.start_hour, entry.end_hour, workingTimetable, entry.id).ok) {
    if (roomOkAtOrigSlot && !facultyOkAtOrigSlot && origRoom) {
      for (const f of faculty) {
        if (f.name === entry.faculty_name) continue;
        const facCheck = isFacultyAvailableForSlot(
          f,
          entry.start_hour,
          entry.end_hour,
          workingTimetable,
          combinedUnavailability,
          entry.id
        );
        if (!facCheck.ok) continue;

        const load = countFacultyLoad(f.name, workingTimetable);
        const adjacentSameClass = teachesSameClassAdjacent(
          f.name,
          entry.class_name,
          entry.start_hour,
          entry.end_hour,
          workingTimetable
        );
        const roomLabel = origRoom.display_name;
        candidates.push({
          priority: 100 - load * 10 - (adjacentSameClass ? 5 : 0),
          changeType: 'faculty_swap',
          proposed: {
            start_hour: entry.start_hour,
            end_hour: entry.end_hour,
            class_name: entry.class_name,
            subject: entry.subject,
            session_type: entry.session_type,
            faculty_name: f.name,
            room_name: origRoom.name,
          },
          load,
          adjacentSameClass,
          reason: `${f.name} is available from ${formatFreePeriods(f.freePeriods)}${
            load === 0 ? ' and has 0 scheduled classes today' : ` (${load} scheduled class today)`
          }. ${roomLabel} remains assigned to the affected class.`,
          shortTitle: `Replace ${entry.faculty_name} with ${f.name}`,
        });
      }
    }

    if (facultyOkAtOrigSlot && !roomOkAtOrigSlot && origFaculty) {
      for (const r of rooms) {
        if (r.name === entry.room_name) continue;
        const roomCheck = isRoomAvailableForSlot(
          r,
          entry.session_type,
          entry.start_hour,
          entry.end_hour,
          workingTimetable,
          combinedUnavailability,
          { ignoreEntryId: entry.id, keepSameRoom: false }
        );
        if (!roomCheck.ok) continue;

        candidates.push({
          priority: 95,
          changeType: 'room_swap',
          proposed: {
            start_hour: entry.start_hour,
            end_hour: entry.end_hour,
            class_name: entry.class_name,
            subject: entry.subject,
            session_type: entry.session_type,
            faculty_name: origFaculty.name,
            room_name: r.name,
          },
          reason: `${r.display_name} is available from ${formatFreePeriods(r.freePeriods)}${
            entry.session_type === 'lab' ? ' and is a valid laboratory venue' : ''
          }. ${origFaculty.name} remains assigned to teach the session at ${formatSlotRange(
            entry.start_hour,
            entry.end_hour
          )}.`,
          shortTitle: `Move from ${entry.room_name} to ${r.display_name}`,
        });
      }
    }
  }

  for (const slot of ALL_SLOTS) {
    if (slot.start === entry.start_hour && slot.end === entry.end_hour) continue;

    const classCheck = isClassFreeForSlot(entry.class_name, slot.start, slot.end, workingTimetable, entry.id);
    if (!classCheck.ok) continue;

    for (const f of faculty) {
      const keepingSameFaculty = f.name === entry.faculty_name;
      const facCheck = isFacultyAvailableForSlot(
        f,
        slot.start,
        slot.end,
        workingTimetable,
        combinedUnavailability,
        entry.id
      );
      if (!facCheck.ok) continue;

      for (const r of rooms) {
        const roomCheck = isRoomAvailableForSlot(
          r,
          entry.session_type,
          slot.start,
          slot.end,
          workingTimetable,
          combinedUnavailability,
          { ignoreEntryId: entry.id, keepSameRoom: false }
        );
        if (!roomCheck.ok) continue;

        const load = countFacultyLoad(f.name, workingTimetable);
        candidates.push({
          priority: (keepingSameFaculty ? 80 : 60) - load * 2 + (r.name === entry.room_name ? 3 : 0),
          changeType: 'slot_and_room_move',
          proposed: {
            start_hour: slot.start,
            end_hour: slot.end,
            class_name: entry.class_name,
            subject: entry.subject,
            session_type: entry.session_type,
            faculty_name: f.name,
            room_name: r.name,
          },
          load,
          reason: `${entry.class_name} has no other lecture at ${formatSlotRange(slot.start, slot.end)}, ${
            f.name
          } is explicitly free (${formatFreePeriods(f.freePeriods)})${
            keepingSameFaculty ? ' (preserving the original instructor)' : ''
          }, and ${r.display_name} is free at ${formatSlotRange(slot.start, slot.end)}${
            entry.session_type === 'lab' ? ' (satisfies lab-only requirement)' : ''
          }.`,
          shortTitle: `Move ${entry.subject} to ${formatSlotShort(slot.start, slot.end)} in ${r.display_name}`,
        });
      }
    }
  }

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.proposed.faculty_name.localeCompare(b.proposed.faculty_name);
  });

  return candidates;
}

function diagnoseFailure(entry, context, workingTimetable, combinedUnavailability) {
  const reasons = [];
  if (entry.session_type === 'lab') {
    const labs = context.rooms.filter((r) => r.type === 'lab');
    const usableLabSlotExists = ALL_SLOTS.some((slot) =>
      labs.some(
        (lab) =>
          isRoomAvailableForSlot(lab, 'lab', slot.start, slot.end, workingTimetable, combinedUnavailability, {
            ignoreEntryId: entry.id,
            keepSameRoom: false,
          }).ok
      )
    );
    if (!usableLabSlotExists) {
      reasons.push(
        `No laboratory is free and operational in any slot (labs cannot be moved to ordinary classrooms like Room 303).`
      );
    }
  }

  const slotChecks = ALL_SLOTS.map((slot) => {
    const classOk = isClassFreeForSlot(entry.class_name, slot.start, slot.end, workingTimetable, entry.id);
    if (!classOk.ok) return `${formatSlotShort(slot.start, slot.end)}: ${classOk.reason}`;
    const freeFac = context.faculty.filter(
      (f) => isFacultyAvailableForSlot(f, slot.start, slot.end, workingTimetable, combinedUnavailability, entry.id).ok
    );
    const sameFacOk =
      slot.start === entry.start_hour &&
      !combinedUnavailability.some(
        (u) =>
          u.resource_type === 'faculty' &&
          u.resource_name === entry.faculty_name &&
          rangesOverlap(u.start_hour, u.end_hour, slot.start, slot.end)
      );
    const freeRooms = context.rooms.filter(
      (r) =>
        isRoomAvailableForSlot(r, entry.session_type, slot.start, slot.end, workingTimetable, combinedUnavailability, {
          ignoreEntryId: entry.id,
          keepSameRoom: slot.start === entry.start_hour && r.name === entry.room_name,
        }).ok
    );
    if (!freeFac.length && !sameFacOk) {
      return `${formatSlotShort(slot.start, slot.end)}: no available faculty`;
    }
    if (!freeRooms.length) {
      return `${formatSlotShort(slot.start, slot.end)}: no available ${
        entry.session_type === 'lab' ? 'laboratory' : 'classroom'
      }`;
    }
    return `${formatSlotShort(slot.start, slot.end)}: no valid faculty+room combination`;
  });

  if (reasons.length === 0) {
    reasons.push(`No valid replacement satisfied all clash and availability rules (${slotChecks.join('; ')}).`);
  }
  return reasons.join(' ');
}

export function validateTimetable(entries, context, allUnavailability) {
  const facultyClashes = [];
  const classClashes = [];
  const roomClashes = [];
  const labRuleViolations = [];
  const availabilityViolations = [];

  const roomMap = new Map(context.rooms.map((r) => [r.name, r]));
  const facultyMap = new Map(context.faculty.map((f) => [f.name, f]));

  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    const fObj = facultyMap.get(a.faculty_name);
    const rObj = roomMap.get(a.room_name);
    if (!fObj) availabilityViolations.push(`Unknown faculty "${a.faculty_name}"`);
    if (!rObj) availabilityViolations.push(`Unknown room "${a.room_name}"`);

    if (a.session_type === 'lab' && rObj && rObj.type !== 'lab') {
      labRuleViolations.push(
        `${a.class_name} ${a.subject} is a lab session assigned to non-lab ${rObj.display_name}`
      );
    }

    const facUnavail = allUnavailability.find(
      (u) =>
        u.resource_type === 'faculty' &&
        u.resource_name === a.faculty_name &&
        rangesOverlap(u.start_hour, u.end_hour, a.start_hour, a.end_hour)
    );
    if (facUnavail) {
      availabilityViolations.push(
        `${a.faculty_name} is unavailable at ${formatSlotShort(a.start_hour, a.end_hour)} (${a.class_name} ${a.subject})`
      );
    }

    const roomUnavail = allUnavailability.find(
      (u) =>
        (u.resource_type === 'classroom' || u.resource_type === 'lab') &&
        u.resource_name === a.room_name &&
        rangesOverlap(u.start_hour, u.end_hour, a.start_hour, a.end_hour)
    );
    if (roomUnavail) {
      availabilityViolations.push(
        `${a.room_name} is unavailable at ${formatSlotShort(a.start_hour, a.end_hour)} (${a.class_name} ${a.subject})`
      );
    }

    if (a._isNewAssignment) {
      if (fObj && !fObj.freePeriods.some((fp) => rangeContains(fp.start, fp.end, a.start_hour, a.end_hour))) {
        if (!a._keptSameFacultyAndSlot) {
          availabilityViolations.push(
            `${a.faculty_name} is not listed as free during ${formatSlotShort(a.start_hour, a.end_hour)}`
          );
        }
      }
      if (rObj && !rObj.freePeriods.some((fp) => rangeContains(fp.start, fp.end, a.start_hour, a.end_hour))) {
        if (!a._keptSameRoomAndSlot) {
          availabilityViolations.push(
            `${rObj.display_name} is not listed as free during ${formatSlotShort(a.start_hour, a.end_hour)}`
          );
        }
      }
    }

    for (let j = i + 1; j < entries.length; j++) {
      const b = entries[j];
      if (!rangesOverlap(a.start_hour, a.end_hour, b.start_hour, b.end_hour)) continue;

      if (a.faculty_name === b.faculty_name) {
        facultyClashes.push(
          `${a.faculty_name} double-booked: ${a.class_name} ${a.subject} & ${b.class_name} ${b.subject} (${formatSlotShort(
            a.start_hour,
            a.end_hour
          )})`
        );
      }
      if (a.class_name === b.class_name) {
        classClashes.push(
          `${a.class_name} double-booked: ${a.subject} & ${b.subject} (${formatSlotShort(
            a.start_hour,
            a.end_hour
          )})`
        );
      }
      if (a.room_name === b.room_name) {
        roomClashes.push(
          `${a.room_name} double-booked: ${a.class_name} ${a.subject} & ${b.class_name} ${b.subject} (${formatSlotShort(
            a.start_hour,
            a.end_hour
          )})`
        );
      }
    }
  }

  const allPassed =
    facultyClashes.length === 0 &&
    classClashes.length === 0 &&
    roomClashes.length === 0 &&
    labRuleViolations.length === 0 &&
    availabilityViolations.length === 0;

  return {
    passed: allPassed,
    checks: [
      { key: 'facultyClash', label: 'Faculty clash', passed: facultyClashes.length === 0, details: facultyClashes },
      { key: 'classClash', label: 'Class clash', passed: classClashes.length === 0, details: classClashes },
      { key: 'roomClash', label: 'Room clash', passed: roomClashes.length === 0, details: roomClashes },
      {
        key: 'resourceAvailability',
        label: 'Resource availability',
        passed: availabilityViolations.length === 0,
        details: availabilityViolations,
      },
      {
        key: 'labRule',
        label: 'Lab-to-lab allocation',
        passed: labRuleViolations.length === 0,
        details: labRuleViolations,
      },
    ],
  };
}

export function planDisruptionResolution(parsed, context) {
  const { activeTimetable, unavailability: existingUnavail } = context;

  const newUnavail = {
    resource_type: parsed.resourceType,
    resource_name: parsed.resourceName,
    start_hour: parsed.startHour,
    end_hour: parsed.endHour,
    reason: parsed.summary || parsed.rawInput,
  };
  const combinedUnavailability = [...existingUnavail, newUnavail];

  const affected = activeTimetable.filter((entry) => {
    if (!rangesOverlap(entry.start_hour, entry.end_hour, parsed.startHour, parsed.endHour)) {
      return false;
    }
    if (parsed.resourceType === 'faculty') {
      return entry.faculty_name === parsed.resourceName;
    }
    return entry.room_name === parsed.resourceName;
  });

  if (affected.length === 0) {
    const validation = validateTimetable(activeTimetable, context, combinedUnavailability);
    return {
      feasible: true,
      noClassesAffected: true,
      parsed,
      affected: [],
      changes: [],
      notices: [],
      validation,
      proposedTimetable: activeTimetable,
      previouslyRescheduledVerified: activeTimetable
        .filter((e) => e.status === 'rescheduled')
        .map((e) => ({
          id: e.id,
          class_name: e.class_name,
          subject: e.subject,
          slot: formatSlotShort(e.start_hour, e.end_hour),
          faculty_name: e.faculty_name,
          room_name: e.room_name,
          stillValid: true,
        })),
      message: `No active classes are affected by this disruption (${parsed.summary}). The availability block can still be recorded to prevent future assignments.`,
    };
  }

  let workingTimetable = activeTimetable.map((e) => ({ ...e }));
  const plannedChanges = [];
  const failures = [];

  for (const entry of affected) {
    const candidates = findCandidatesForEntry(entry, context, workingTimetable, combinedUnavailability);

    if (candidates.length === 0) {
      failures.push({
        entry,
        reason: diagnoseFailure(entry, context, workingTimetable, combinedUnavailability),
      });
      continue;
    }

    const best = candidates[0];
    const alternates = candidates.slice(1, 3).map((c) => ({
      shortTitle: c.shortTitle,
      faculty_name: c.proposed.faculty_name,
      room_name: c.proposed.room_name,
      slot: formatSlotShort(c.proposed.start_hour, c.proposed.end_hour),
      reason: c.reason,
    }));

    workingTimetable = workingTimetable.map((e) =>
      e.id === entry.id
        ? {
            ...e,
            start_hour: best.proposed.start_hour,
            end_hour: best.proposed.end_hour,
            faculty_name: best.proposed.faculty_name,
            room_name: best.proposed.room_name,
            status: 'rescheduled',
            _isNewAssignment: true,
            _keptSameFacultyAndSlot:
              best.proposed.faculty_name === entry.faculty_name && best.proposed.start_hour === entry.start_hour,
            _keptSameRoomAndSlot:
              best.proposed.room_name === entry.room_name && best.proposed.start_hour === entry.start_hour,
          }
        : e
    );

    const changeObj = {
      entry,
      proposed: best.proposed,
      changeType: best.changeType,
      shortTitle: best.shortTitle,
      reason: best.reason,
      alternates,
    };
    changeObj.notice = buildStudentNotice(changeObj);
    plannedChanges.push(changeObj);
  }

  const validation = validateTimetable(workingTimetable, context, combinedUnavailability);

  const previouslyRescheduledVerified = activeTimetable
    .filter((e) => e.status === 'rescheduled' && !affected.some((a) => a.id === e.id))
    .map((e) => ({
      id: e.id,
      class_name: e.class_name,
      subject: e.subject,
      slot: formatSlotShort(e.start_hour, e.end_hour),
      faculty_name: e.faculty_name,
      room_name: e.room_name,
      stillValid: validation.passed,
    }));

  const cleanedProposedTimetable = workingTimetable
    .map(({ _isNewAssignment, _keptSameFacultyAndSlot, _keptSameRoomAndSlot, ...rest }) => rest)
    .sort((a, b) => a.start_hour - b.start_hour || a.class_name.localeCompare(b.class_name));

  if (failures.length > 0 || !validation.passed) {
    return {
      feasible: false,
      noClassesAffected: false,
      parsed,
      affected,
      changes: plannedChanges,
      failures,
      notices: [],
      validation,
      proposedTimetable: activeTimetable,
      previouslyRescheduledVerified,
      message:
        failures.length > 0
          ? `No feasible solution found. ${failures
              .map(
                (f) =>
                  `${f.entry.class_name} ${f.entry.subject} (${formatSlotShort(f.entry.start_hour, f.entry.end_hour)}): ${f.reason}`
              )
              .join(' ')}`
          : 'No feasible solution found because deterministic clash validation failed.',
    };
  }

  return {
    feasible: true,
    noClassesAffected: false,
    parsed,
    affected,
    changes: plannedChanges,
    failures: [],
    notices: plannedChanges.map((c) => c.notice),
    validation,
    proposedTimetable: cleanedProposedTimetable,
    previouslyRescheduledVerified,
    message: `Successfully found a clash-free solution for ${plannedChanges.length} affected class${
      plannedChanges.length === 1 ? '' : 'es'
    }.`,
  };
}

