import React, { useState } from 'react';
import { CheckCircle2, Cpu, Database, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { API_BASE_URL, resetDemo, saveSettings } from '../api.js';

export default function SettingsPage({ state, onStateChange, onNotify }) {
  const [form, setForm] = useState({
    coordinator_name: state.settings?.coordinator_name || 'Dr. Meera Nair',
    department: state.settings?.department || 'Computer Engineering',
    college_name: state.settings?.college_name || 'AIgnite Institute of Technology',
    academic_term: state.settings?.academic_term || 'Even Semester 2026',
  });
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveSettings(form);
      if (res.state) onStateChange(res.state);
      onNotify?.('Settings saved to SQLite database.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await resetDemo();
      onStateChange(res.state);
      onNotify?.('Database reset to exact initial problem statement dataset.', 'info');
    } catch (err) {
      onNotify?.(err.message || 'Reset failed.', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeInUp max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage coordinator profile, AI engine configuration, and persistent SQLite state.
        </p>
      </div>

      {/* AI Engine & Persistence status */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="cr-card p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Cpu className="h-4 w-4 text-violet-600" />
            AI Parsing Engine
          </div>
          <div className="text-xs text-slate-600">
            Mode:{' '}
            <strong className="text-slate-900">
              {state.aiStatus?.geminiConfigured
                ? `Gemini AI (${state.aiStatus.model})`
                : 'Rule-Based NLP (Offline-Ready)'}
            </strong>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Deterministic fallback always active
          </div>
          <p className="text-[11px] text-slate-500 pt-1">
            To enable Gemini AI parsing, set <code className="rounded bg-slate-100 px-1 py-0.5">GEMINI_API_KEY</code> in{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5">.env</code> and restart the server.
          </p>
        </div>

        <div className="cr-card p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Database className="h-4 w-4 text-blue-600" />
            Backend & Storage
          </div>
          <div className="text-xs text-slate-600">
            Mode:{' '}
            <strong className="text-slate-900">
              {state.demoMode
                ? 'Interactive Demo Mode (localStorage)'
                : `Live Backend API (${API_BASE_URL || 'same-origin /api'})`}
            </strong>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            {state.demoMode
              ? 'All features work offline; changes persist in browser'
              : 'SQLite persistence active across refreshes'}
          </div>
          {state.demoMode && (
            <p className="text-[11px] text-slate-500 pt-0.5">
              To connect a deployed Express backend, set{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5">VITE_API_URL</code> in Vercel Environment Variables and redeploy.
            </p>
          )}
          <div className="pt-2">
            <button onClick={handleReset} disabled={resetting} className="cr-btn-danger text-xs">
              <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
              {resetting ? 'Resetting...' : 'Reset Sample Dataset'}
            </button>
          </div>
        </div>
      </div>

      {/* Profile form */}
      <form onSubmit={handleSave} className="cr-card p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Coordinator Profile</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Coordinator Name</label>
            <input
              type="text"
              value={form.coordinator_name}
              onChange={(e) => setForm((f) => ({ ...f, coordinator_name: e.target.value }))}
              className="cr-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Department</label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
              className="cr-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Institution Name</label>
            <input
              type="text"
              value={form.college_name}
              onChange={(e) => setForm((f) => ({ ...f, college_name: e.target.value }))}
              className="cr-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Academic Term</label>
            <input
              type="text"
              value={form.academic_term}
              onChange={(e) => setForm((f) => ({ ...f, academic_term: e.target.value }))}
              className="cr-input"
            />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="cr-btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}

