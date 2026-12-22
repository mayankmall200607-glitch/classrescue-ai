import React from 'react';
import { Building2, FlaskConical, ShieldCheck, AlertTriangle } from 'lucide-react';
import { SLOTS, fmtSlot } from '../api.js';

export default function RoomsPage({ state }) {
  const { rooms } = state;

  const getCellState = (r, slot) => {
    const blocked = r.unavailability.find((u) => u.start < slot.end && slot.start < u.end);
    if (blocked) return { status: 'unavailable', label: 'Unavailable', sub: blocked.reason };

    const assigned = r.assignedEntries.find((e) => e.start_hour === slot.start && e.end_hour === slot.end);
    if (assigned) {
      return {
        status: 'occupied',
        label: `${assigned.class_name} ${assigned.subject}`,
        sub: assigned.faculty_name,
        rescheduled: assigned.status === 'rescheduled',
      };
    }

    const listedFree = r.freePeriods.some((fp) => fp.start <= slot.start && fp.end >= slot.end);
    if (listedFree) return { status: 'free', label: 'Free', sub: r.type === 'lab' ? 'Lab ready' : 'Classroom ready' };

    return { status: 'unlisted', label: 'Not Listed', sub: 'Not free to reassign' };
  };

  const classrooms = rooms.filter((r) => r.type === 'classroom');
  const labs = rooms.filter((r) => r.type === 'lab');

  const renderTable = (title, icon, items, accentText) => {
    const Icon = icon;
    return (
      <div className="cr-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Icon className={`h-4 w-4 ${accentText}`} />
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            {items.length} resource{items.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Resource</th>
                <th className="px-5 py-3">Listed Free Period</th>
                {SLOTS.map((slot) => (
                  <th key={slot.short} className="px-4 py-3 text-center">
                    {slot.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.name} className="hover:bg-slate-50/60">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          r.type === 'lab'
                            ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-200'
                            : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                        }`}
                      >
                        {r.type === 'lab' ? (
                          <FlaskConical className="h-4 w-4" />
                        ) : (
                          <Building2 className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{r.display_name}</div>
                        <div className="text-xs text-slate-500">
                          {r.building} • Cap. {r.capacity}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {r.freePeriods.length > 0 ? (
                      <span className="inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                        {r.freePeriods.map((p) => fmtSlot(p.start, p.end)).join(', ')}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">None listed</span>
                    )}
                  </td>
                  {SLOTS.map((slot) => {
                    const cell = getCellState(r, slot);
                    return (
                      <td key={slot.short} className="px-3 py-3">
                        <div
                          className={`rounded-xl px-3 py-2 text-center text-xs ${
                            cell.status === 'free'
                              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                              : cell.status === 'unavailable'
                              ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                              : cell.status === 'occupied'
                              ? cell.rescheduled
                                ? 'bg-emerald-100/80 text-emerald-900 ring-1 ring-emerald-300'
                                : 'bg-blue-50 text-blue-900 ring-1 ring-blue-200'
                              : 'bg-slate-50 text-slate-400 ring-1 ring-slate-200/60'
                          }`}
                        >
                          <div className="font-bold">{cell.label}</div>
                          <div className="text-[11px] opacity-80 truncate">{cell.sub}</div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fadeInUp">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Room & Lab Availability</h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time occupancy and explicitly listed free periods for all classrooms and computing laboratories.
        </p>
      </div>

      {/* Hard constraint callout */}
      <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-5 py-4 text-sm text-violet-950">
        <ShieldCheck className="h-5 w-5 shrink-0 text-violet-600 mt-0.5" />
        <div>
          <span className="font-bold">Strict Lab-to-Lab Allocation Policy:</span> Laboratory sessions (like
          DBMS Lab) are <strong>never</strong> reassigned to ordinary classrooms (such as Room 303), even if
          a classroom is free during the same period.
        </div>
      </div>

      {renderTable('Laboratories', FlaskConical, labs, 'text-violet-600')}
      {renderTable('Classrooms', Building2, classrooms, 'text-blue-600')}

      {rooms.some((r) => r.unavailability.length > 0) && (
        <div className="cr-card border-rose-200 bg-rose-50/50 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Active Resource Outages
          </div>
          <div className="mt-2 space-y-1.5 text-xs text-rose-800">
            {rooms
              .filter((r) => r.unavailability.length > 0)
              .map((r) => (
                <div key={r.name}>
                  <strong>{r.display_name}:</strong>{' '}
                  {r.unavailability.map((u) => `${fmtSlot(u.start, u.end)} — ${u.reason}`).join('; ')}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

