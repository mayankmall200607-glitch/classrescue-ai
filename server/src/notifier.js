/**
 * Deterministic Student Notice Generator for ClassRescue.
 * Produces clear, concise notices plus WhatsApp-ready formatted messages.
 * Note: Does NOT claim messages were actually sent unless an external messaging integration exists.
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
  if (changeType === 'faculty_swap' && proposed.start_hour === entry.start_hour && proposed.room_name === entry.room_name) {
    // Matches required prompt wording:
    // "NOTICE: SY-B students are informed that the DSA lecture scheduled from 11 AM to 12 PM will now be conducted by Deshmukh sir in Room 302."
    message = `NOTICE: ${entry.class_name} students are informed that the ${sessionLabel} scheduled from ${origRange} will now be conducted by ${facultyHonorific} in ${roomDisplay}.`;
  } else if (changeType === 'slot_and_room_move' || proposed.start_hour !== entry.start_hour) {
    // Matches required prompt wording:
    // "NOTICE: SY-A students are informed that the DBMS Lab scheduled from 11 AM to 12 PM has been rescheduled to 12 PM–1 PM in Lab 1. Kulkarni sir will conduct the session."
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

