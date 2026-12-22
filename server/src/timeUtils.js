/**
 * Shared time-slot utilities for ClassRescue.
 * Internally all timetable slots use 24-hour integers:
 *   10 -> 10:00 AM, 11 -> 11:00 AM, 12 -> 12:00 PM, 13 -> 1:00 PM
 */

export const ALL_SLOTS = [
  { start: 10, end: 11, label: '10–11', longLabel: '10:00 AM – 11:00 AM', shortLong: '10 AM to 11 AM' },
  { start: 11, end: 12, label: '11–12', longLabel: '11:00 AM – 12:00 PM', shortLong: '11 AM to 12 PM' },
  { start: 12, end: 13, label: '12–1', longLabel: '12:00 PM – 1:00 PM', shortLong: '12 PM to 1 PM' },
];

export const DAY_START = 10;
export const DAY_END = 13;

export function formatHour12(hour) {
  const h = Number(hour);
  if (h === 12) return '12 PM';
  if (h === 0) return '12 AM';
  if (h > 12) return `${h - 12} PM`;
  return `${h} AM`;
}

export function formatHourCompact(hour) {
  const h = Number(hour);
  return h > 12 ? String(h - 12) : String(h);
}

export function formatSlotShort(start, end) {
  return `${formatHourCompact(start)}–${formatHourCompact(end)}`;
}

export function formatSlotRange(start, end) {
  return `${formatHour12(start)} to ${formatHour12(end)}`;
}

export function formatSlotRangeDash(start, end) {
  return `${formatHour12(start)}–${formatHour12(end)}`;
}

/**
 * Normalize a 1-12 hour token in college morning/early-afternoon context:
 *   1, 2, 3, 4, 5 -> 13, 14, 15, 16, 17 (unless explicitly AM)
 *   8..12 -> 8..12
 */
export function normalizeCollegeHour(rawHour, meridiem = null) {
  let h = Number(rawHour);
  if (Number.isNaN(h)) return null;
  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === 'pm' && h < 12) h += 12;
    if (m === 'am' && h === 12) h = 0;
    return h;
  }
  if (h >= 1 && h <= 6) return h + 12;
  return h;
}

export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

export function rangeContains(outerStart, outerEnd, innerStart, innerEnd) {
  return outerStart <= innerStart && outerEnd >= innerEnd;
}

