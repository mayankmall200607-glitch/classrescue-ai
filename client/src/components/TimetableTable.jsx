import React from 'react';
import { ArrowRight, Clock, DoorOpen, User } from 'lucide-react';
import { SLOTS, fmtRoom, fmtSlot } from '../api.js';
import { EntryStatusBadge, SessionTypeBadge } from './StatusBadge.jsx';

/**
 * Reusable timetable display supporting both Table and Time-Grid views.
 * Highlights rescheduled lectures in emerald green and optionally displays
 * historical disrupted entries (marked clearly as inactive/historical).
 */
export default function TimetableTable({
  entries = [],
  supersededEntries = [],
  showHistorical = false,
  highlightEntryIds = [],
  viewMode = 'table',
  compact = false,
}) {
  const highlightSet = new Set(highlightEntryIds);

  const combined = showHistorical
    ? [...entries, ...supersededEntries].sort(
        (a, b) => a.start_hour - b.start_hour || a.class_name.localeCompare(b.class_name) || (b.is_active - a.is_active)
      )
    : [...entries].sort((a, b) => a.start_hour - b.start_hour || a.class_name.localeCompare(b.class_name));

  if (combined.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center text-sm text-slate-500">
        No classes match your current filters.
      </div>
    );
  }

  if (viewMode === 'grid') {
    const classes = Array.from(new Set(combined.map((e) => e.class_name))).sort();
    return (
      <div className="overflow-x-auto">
        <div className="min-w-[640px] rounded-xl border border-slate-200 overflow-hidden">
          <div
            className="grid bg-slate-50 border-b border-slate-200"
            style={{ gridTemplateColumns: `110px repeat(${classes.length || 1}, minmax(0, 1fr))` }}
          >
            <div className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Time Slot
            </div>
            {classes.map((cls) => (
              <div
                key={cls}
                className="border-l border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                {cls}
              </div>
            ))}
          </div>

          {SLOTS.map((slot) => (
            <div
              key={slot.short}
              className="grid border-b border-slate-100 last:border-b-0"
              style={{ gridTemplateColumns: `110px repeat(${classes.length || 1}, minmax(0, 1fr))` }}
            >
              <div className="flex flex-col justify-center bg-slate-50/60 px-4 py-4">
                <span className="text-sm font-bold text-slate-800">{slot.short}</span>
                <span className="text-[11px] text-slate-500">{slot.long.replace(':00', '').replace(':00', '')}</span>
              </div>
              {classes.map((cls) => {
                const cellItems = combined.filter(
                  (e) => e.class_name === cls && e.start_hour === slot.start && e.end_hour === slot.end
                );
                return (
                  <div key={cls} className="min-h-[96px] border-l border-slate-100 p-2.5 space-y-2">
                    {cellItems.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200/80 bg-slate-50/40 py-5 text-xs text-slate-400">
                        Free
                      </div>
                    ) : (
                      cellItems.map((entry) => {
                        const isDisrupted = entry.is_active === 0 || highlightSet.has(entry.id);
                        const isRescheduled = entry.is_active === 1 && entry.status === 'rescheduled';
                        return (
                          <div
                            key={entry.id}
                            className={`rounded-xl border p-3 transition-all ${
                              isDisrupted
                                ? 'border-rose-200 bg-rose-50/80 text-rose-900 opacity-80'
                                : isRescheduled
                                ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950 shadow-sm'
                                : 'border-slate-200 bg-white text-slate-900'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className={`text-sm font-bold ${
                                  entry.is_active === 0 ? 'line-through decoration-rose-400' : ''
                                }`}
                              >
                                {entry.subject}
                              </span>
                              <SessionTypeBadge type={entry.session_type} />
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3 text-slate-400" />
                                {entry.faculty_name}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <DoorOpen className="h-3 w-3 text-slate-400" />
                                {fmtRoom(entry.room_name)}
                              </span>
                            </div>
                            <div className="mt-2">
                              <EntryStatusBadge
                                status={
                                  entry.is_active === 0
                                    ? 'superseded'
                                    : highlightSet.has(entry.id)
                                    ? 'affected'
                                    : entry.status
                                }
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <th className="px-4 py-3">Time</th>
            <th className="px-4 py-3">Class</th>
            <th className="px-4 py-3">Subject</th>
            <th className="px-4 py-3">Faculty</th>
            <th className="px-4 py-3">Room / Lab</th>
            {!compact && <th className="px-4 py-3">Status</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {combined.map((entry) => {
            const isHistorical = entry.is_active === 0;
            const isAffected = highlightSet.has(entry.id) && !isHistorical;
            const isRescheduled = !isHistorical && entry.status === 'rescheduled';

            const rowClass = isHistorical
              ? 'bg-rose-50/50 text-slate-500'
              : isAffected
              ? 'bg-rose-50/70'
              : isRescheduled
              ? 'bg-emerald-50/70 hover:bg-emerald-50'
              : 'hover:bg-slate-50/80';

            return (
              <tr key={entry.id} className={`transition-colors ${rowClass}`}>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold ${
                        isHistorical
                          ? 'bg-rose-100 text-rose-700 line-through'
                          : isRescheduled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {fmtSlot(entry.start_hour, entry.end_hour)}
                    </span>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <span className="font-semibold text-slate-900">{entry.class_name}</span>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-semibold ${isHistorical ? 'line-through text-rose-700' : 'text-slate-900'}`}>
                      {entry.subject}
                    </span>
                    <SessionTypeBadge type={entry.session_type} />
                  </div>
                  {isHistorical && entry.change_note && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600">
                      <ArrowRight className="h-3 w-3 shrink-0" />
                      {entry.change_note}
                    </div>
                  )}
                  {isRescheduled && entry.original_start_hour != null && (
                    <div className="mt-0.5 text-[11px] text-emerald-700">
                      Previously {fmtSlot(entry.original_start_hour, entry.original_end_hour)} • {entry.original_faculty_name} • {fmtRoom(entry.original_room_name)}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-700">
                  {entry.faculty_name}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-semibold ${
                      entry.room_name.startsWith('Lab')
                        ? 'bg-violet-50 text-violet-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <DoorOpen className="h-3 w-3" />
                    {fmtRoom(entry.room_name)}
                  </span>
                </td>
                {!compact && (
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <EntryStatusBadge
                      status={isHistorical ? 'superseded' : isAffected ? 'affected' : entry.status}
                    />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TimetableLegend() {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
      <div className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        Normal Lecture
      </div>
      <div className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
        Affected / Historical Disrupted
      </div>
      <div className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
        Rescheduled (Active)
      </div>
    </div>
  );
}

