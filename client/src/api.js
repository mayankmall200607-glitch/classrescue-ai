/**
 * Centralized API client for ClassRescue.
 *
 * - Configure a deployed backend URL via `VITE_API_URL` (e.g. https://classrescue-api.onrender.com).
 * - Optionally force browser-only demo mode via `VITE_DEMO_MODE=true`.
 * - When deployed as a static frontend on Vercel without a backend (404 / network error / HTML response),
 *   automatically falls back to the full client-side Demo Engine persisted in localStorage so every
 *   ClassRescue feature continues to work seamlessly.
 */

import {
  demoAnalyzeDisruption,
  demoApplyDisruption,
  demoGetState,
  demoReset,
  demoSaveSettings,
  demoUpdateNotificationStatus,
} from './demo/demoStore.js';

const CACHE_KEY = 'classrescue_state_cache_v1';

export const API_BASE_URL = String(import.meta.env?.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

const FORCE_DEMO = String(import.meta.env?.VITE_DEMO_MODE || '').toLowerCase() === 'true';

let usingDemoMode = FORCE_DEMO;

export function isUsingDemoMode() {
  return usingDemoMode;
}

export function getApiConfig() {
  return {
    apiBaseUrl: API_BASE_URL,
    forceDemo: FORCE_DEMO,
    usingDemoMode,
  };
}

function buildUrl(path) {
  return `${API_BASE_URL}${path}`;
}

function isBackendUnavailableError(err) {
  if (!err) return false;
  if (err.isHtmlOrMissingBackend) return true;
  if ([404, 405, 502, 503, 504].includes(err.status)) return true;
  if (err.name === 'TypeError') return true; // Network / CORS / offline fetch failure
  return false;
}

async function request(path, options = {}) {
  if (usingDemoMode) {
    const err = new Error('Demo mode active');
    err.isHtmlOrMissingBackend = true;
    throw err;
  }

  let res;
  try {
    res = await fetch(buildUrl(path), {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (networkErr) {
    const err = new Error(networkErr.message || 'Backend unreachable');
    err.name = 'TypeError';
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    // e.g. Vercel SPA rewrite returned index.html instead of API JSON
    const err = new Error(`Backend Unavailable (HTTP ${res.status})`);
    err.status = res.status;
    err.isHtmlOrMissingBackend = true;
    throw err;
  }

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
  if (FORCE_DEMO) {
    usingDemoMode = true;
    const state = demoGetState();
    saveCachedState(state);
    return state;
  }

  try {
    usingDemoMode = false;
    const state = await request('/api/state');
    const enriched = { ...state, demoMode: false };
    saveCachedState(enriched);
    return enriched;
  } catch (err) {
    if (isBackendUnavailableError(err)) {
      usingDemoMode = true;
      const demoState = demoGetState();
      saveCachedState(demoState);
      return demoState;
    }
    throw err;
  }
}

export async function analyzeDisruption(description) {
  if (usingDemoMode) return demoAnalyzeDisruption(description);
  try {
    return await request('/api/disruptions/analyze', {
      method: 'POST',
      body: JSON.stringify({ description }),
    });
  } catch (err) {
    if (isBackendUnavailableError(err)) {
      usingDemoMode = true;
      return demoAnalyzeDisruption(description);
    }
    throw err;
  }
}

export async function applyDisruption(description) {
  if (usingDemoMode) {
    const res = demoApplyDisruption(description);
    saveCachedState(res.state);
    return res;
  }
  try {
    const result = await request('/api/disruptions/apply', {
      method: 'POST',
      body: JSON.stringify({ description }),
    });
    if (result.state) {
      result.state = { ...result.state, demoMode: false };
      saveCachedState(result.state);
    }
    return result;
  } catch (err) {
    if (isBackendUnavailableError(err)) {
      usingDemoMode = true;
      const res = demoApplyDisruption(description);
      saveCachedState(res.state);
      return res;
    }
    throw err;
  }
}

export async function resetDemo() {
  if (usingDemoMode) {
    const res = demoReset();
    saveCachedState(res.state);
    return res;
  }
  try {
    const result = await request('/api/reset', { method: 'POST' });
    if (result.state) {
      result.state = { ...result.state, demoMode: false };
      saveCachedState(result.state);
    }
    return result;
  } catch (err) {
    if (isBackendUnavailableError(err)) {
      usingDemoMode = true;
      const res = demoReset();
      saveCachedState(res.state);
      return res;
    }
    throw err;
  }
}

export async function saveSettings(settings) {
  if (usingDemoMode) {
    const res = demoSaveSettings(settings);
    saveCachedState(res.state);
    return res;
  }
  try {
    const result = await request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    if (result.state) {
      result.state = { ...result.state, demoMode: false };
      saveCachedState(result.state);
    }
    return result;
  } catch (err) {
    if (isBackendUnavailableError(err)) {
      usingDemoMode = true;
      const res = demoSaveSettings(settings);
      saveCachedState(res.state);
      return res;
    }
    throw err;
  }
}

export async function updateNotificationStatus(id, status) {
  if (usingDemoMode) {
    const res = demoUpdateNotificationStatus(id, status);
    saveCachedState(res.state);
    return res;
  }
  try {
    const result = await request(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (result.state) {
      result.state = { ...result.state, demoMode: false };
      saveCachedState(result.state);
    }
    return result;
  } catch (err) {
    if (isBackendUnavailableError(err)) {
      usingDemoMode = true;
      const res = demoUpdateNotificationStatus(id, status);
      saveCachedState(res.state);
      return res;
    }
    throw err;
  }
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
