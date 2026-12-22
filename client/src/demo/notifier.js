/**
 * Deterministic Student Notice Generator for ClassRescue Demo Mode.
 * Mirrors server/src/notifier.js identically.
 */

import { formatSlotRange, formatSlotRangeDash } from './timeUtils.js';

export function buildStudentNotice(change) {
  const { entry, proposed, changeType } = change;
  const origRange = formatSlotRange(entry.start_hour, entry.end_hour);
  const newRangeDash = formatSlotRangeDash(proposed.start_hour, proposed.end_hour);
  const facultyHonorific = `${proposed.faculty_name} sir`;
  const roomDisplay = proposed.room_name.startsWith('Lab')
    ? proposed.room_name
    : `Room ${proposed.room_name}`;
  const sessionLabel = entry.session_type === 'lab' ? entry.subject : `${entry.subject} lecture`;

  let message;
  if (
    changeType === 'faculty_swap' &&
    proposed.start_hour === entry.start_hour &&
    proposed.room_name === entry.room_name
  ) {
    message = `NOTICE: ${entry.class_name} students are informed that the ${sessionLabel} scheduled from ${origRange} will now be conducted by ${facultyHonorific} in ${roomDisplay}.`;
  } else if (changeType === 'slot_and_room_move' || proposed.start_hour !== entry.start_hour) {
    message = `NOTICE: ${entry.class_name} students are informed that the ${sessionLabel} scheduled from ${origRange} has been rescheduled to ${newRangeDash} in ${roomDisplay}. ${facultyHonorific} will conduct the session.`;
  } else if (changeType === 'room_swap') {
    message = `NOTICE: ${entry.class_name} students are informed that the ${sessionLabel} scheduled from ${origRange} has been shifted to ${roomDisplay}. ${facultyHonorific} will conduct the session as scheduled.`;
  } else {
    message = `NOTICE: ${entry.class_name} students are informed that the ${sessionLabel} scheduled from ${origRange} has been updated to ${newRangeDash} in ${roomDisplay}, conducted by ${facultyHonorific}.`;
  }

  const whatsappText = [
    `📢 *ClassRescue Timetable Update*`,
    ``,
    `*Class:* ${entry.class_name}`,
    `*Subject:* ${entry.subject}`,
    `*Original Slot:* ${origRange}`,
    `*Updated Slot:* ${newRangeDash}`,
    `*Faculty:* ${facultyHonorific}`,
    `*Venue:* ${roomDisplay}`,
    ``,
    `${message}`,
    ``,
    `_Draft notice — copy and share with students._`,
  ].join('\n');

  return {
    className: entry.class_name,
    subject: entry.subject,
    timeLabel: newRangeDash,
    facultyName: proposed.faculty_name,
    roomName: proposed.room_name,
    message,
    whatsappText,
  };
}

