import React, { useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  MessageSquare,
  AlertTriangle,
  ArrowRight,
  Info,
} from 'lucide-react';
import { fmtRoom, fmtSlot, updateNotificationStatus } from '../api.js';
import { ValidationBadge } from '../components/StatusBadge.jsx';

export default function NotificationsPage({ state, onStateChange }) {
  const { notifications, logs } = state;
  const [tab, setTab] = useState('notices'); // 'notices' | 'history'
  const [copiedId, setCopiedId] = useState(null);
  const [formatMode, setFormatMode] = useState('standard'); // 'standard' | 'whatsapp'

  const handleCopy = async (notice) => {
    const text = formatMode === 'whatsapp' ? notice.whatsapp_text : notice.message;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(notice.id);
      setTimeout(() => setCopiedId(null), 1800);
      const res = await updateNotificationStatus(notice.id, 'copied');
      if (res.state) onStateChange(res.state);
    } catch {
      // Ignore clipboard failures
    }
  };

  const formatTimestamp = (iso) => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6 animate-fadeInUp">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Notifications & Disruption History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Auto-generated student notices and complete audit log of every resolved disruption.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setTab('notices')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'notices' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            Student Notices ({notifications.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'history' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Disruption History ({logs.length})
          </button>
        </div>
      </div>

      {/* Transparency notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs text-blue-900">
        <Info className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
        <span>
          Notices are generated automatically as drafts ready to copy and distribute via WhatsApp or email.
          No external message is sent automatically without a configured messaging integration.
        </span>
      </div>

      {tab === 'notices' ? (
        <div className="space-y-4">
          {notifications.length > 0 && (
            <div className="flex items-center justify-end gap-2 text-xs">
              <span className="text-slate-500 font-medium">Copy Format:</span>
              <button
                onClick={() => setFormatMode('standard')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  formatMode === 'standard'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                Standard Notice
              </button>
              <button
                onClick={() => setFormatMode('whatsapp')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  formatMode === 'whatsapp'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                WhatsApp Format
              </button>
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="cr-card p-12 text-center">
              <MessageSquare className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-bold text-slate-800">No student notices yet</h3>
              <p className="mt-1 text-xs text-slate-500">
                Resolve a disruption in the AI Disruption Resolver to generate formatted notices automatically.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {notifications.map((n) => (
                <div key={n.id} className="cr-card flex flex-col justify-between p-5 space-y-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                          {n.class_name} • {n.subject}
                        </span>
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{formatTimestamp(n.created_at)}</span>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          n.status === 'copied'
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {n.status === 'copied' ? 'Copied Draft' : 'Draft Ready'}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                      {formatMode === 'whatsapp' ? (
                        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
                          {n.whatsapp_text}
                        </pre>
                      ) : (
                        <p className="text-sm leading-relaxed text-slate-800">{n.message}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200/60">
                        <div className="text-slate-400">Time</div>
                        <div className="font-semibold text-slate-800">{n.time_label}</div>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200/60">
                        <div className="text-slate-400">Faculty</div>
                        <div className="font-semibold text-slate-800">{n.faculty_name}</div>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200/60">
                        <div className="text-slate-400">Room</div>
                        <div className="font-semibold text-slate-800">{fmtRoom(n.room_name)}</div>
                      </div>
                    </div>
                  </div>

                  <button onClick={() => handleCopy(n)} className="cr-btn-secondary w-full">
                    {copiedId === n.id ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" />
                        Copied to Clipboard!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy {formatMode === 'whatsapp' ? 'WhatsApp' : 'Student'} Notice
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {logs.length === 0 ? (
            <div className="cr-card p-12 text-center">
              <History className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-bold text-slate-800">No disruption history yet</h3>
              <p className="mt-1 text-xs text-slate-500">
                Every analyzed and resolved disruption will appear here with full audit details.
              </p>
            </div>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="cr-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        log.status === 'resolved'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {log.status === 'resolved' ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <AlertTriangle className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">"{log.description}"</h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{formatTimestamp(log.created_at)}</span>
                        <span>•</span>
                        <span className="capitalize">{log.resource_type}: {log.resource_name}</span>
                        <span>•</span>
                        <span>Parser: {log.parser_source}</span>
                      </div>
                    </div>
                  </div>
                  <ValidationBadge passed={Boolean(log.validation?.passed)} />
                </div>

                {log.changes?.length > 0 && (
                  <div className="space-y-2">
                    {log.changes.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                          <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-800">
                            {c.entry.class_name} {c.entry.subject} ({fmtSlot(c.entry.start_hour, c.entry.end_hour)}) • {c.entry.faculty_name} • {fmtRoom(c.entry.room_name)}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                            {fmtSlot(c.proposed.start_hour, c.proposed.end_hour)} • {c.proposed.faculty_name} • {fmtRoom(c.proposed.room_name)}
                          </span>
                        </div>
                        <p className="text-slate-600">{c.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

                {log.changes?.length === 0 && (
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    {log.reason}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

