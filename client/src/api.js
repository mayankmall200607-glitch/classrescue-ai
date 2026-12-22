/**
 * Centralized API client for ClassRescue backend.
 * Also caches last fetched snapshot in localStorage as a quick UI hydration layer
 * while SQLite remains the single source of truth.
 */

const CACHE_KEY = 'classrescue_state_cache_v1';

async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export function loadCachedState() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCachedState(state) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchState() {
  const state = await request('/api/state');
  saveCachedState(state);
  return state;
}

export async function analyzeDisruption(description) {
  return request('/api/disruptions/analyze', {
    method: 'POST',
    body: JSON.stringify({ description }),
  });
}

export async function applyDisruption(description) {
  const result = await request('/api/disruptions/apply', {
    method: 'POST',
    body: JSON.stringify({ description }),
  });
  if (result.state) saveCachedState(result.state);
  return result;
}

export async function resetDemo() {
  const result = await request('/api/reset', { method: 'POST' });
  if (result.state) saveCachedState(result.state);
  return result;
}

export async function saveSettings(settings) {
  const result = await request('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  if (result.state) saveCachedState(result.state);
  return result;
}

export async function updateNotificationStatus(id, status) {
  const result = await request(`/api/notifications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (result.state) saveCachedState(result.state);
  return result;
}

// Formatting helpers for consistent display across UI
export const SLOTS = [
  { start: 10, end: 11, short: '10–11', long: '10:00 AM – 11:00 AM' },
  { start: 11, end: 12, short: '11–12', long: '11:00 AM – 12:00 PM' },
  { start: 12, end: 13, short: '12–1', long: '12:00 PM – 1:00 PM' },
];

export function fmtHour(h) {
  const n = Number(h);
  return n > 12 ? String(n - 12) : String(n);
}

export function fmtHour12(h) {
  const n = Number(h);
  if (n === 12) return '12 PM';
  if (n > 12) return `${n - 12} PM`;
  return `${n} AM`;
}

export function fmtSlot(start, end) {
  return `${fmtHour(start)}–${fmtHour(end)}`;
}

export function fmtSlotLong(start, end) {
  return `${fmtHour12(start)} – ${fmtHour12(end)}`;
}

export function fmtRoom(roomName) {
  if (!roomName) return '';
  return roomName.startsWith('Lab') ? roomName : `Room ${roomName}`;
}

