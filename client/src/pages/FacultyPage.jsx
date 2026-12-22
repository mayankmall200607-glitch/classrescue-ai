import React from 'react';
import { CheckCircle2, Mail, ShieldAlert, Users, XCircle } from 'lucide-react';
import { SLOTS, fmtRoom, fmtSlot } from '../api.js';

export default function FacultyPage({ state }) {
  const { faculty } = state;

  const getCellState = (f, slot) => {
    const blocked = f.unavailability.find((u) => u.start < slot.end && slot.start < u.end);
    if (blocked) return { status: 'unavailable', label: 'On Leave', sub: blocked.reason };

    const assigned = f.assignedEntries.find((e) => e.start_hour === slot.start && e.end_hour === slot.end);
    if (assigned) {
      return {
        status: 'busy',
        label: `${assigned.class_name} ${assigned.subject}`,
        sub: fmtRoom(assigned.room_name),
        rescheduled: assigned.status === 'rescheduled',
      };
    }

    const listedFree = f.freePeriods.some((fp) => fp.start <= slot.start && fp.end >= slot.end);
    if (listedFree) return { status: 'free', label: 'Free', sub: 'Eligible to assign' };

    return { status: 'unlisted', label: 'Not Listed', sub: 'Do not assume free' };
  };

  return (
    <div className="space-y-6 animate-fadeInUp">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Faculty Availability</h1>
        <p className="mt-1 text-sm text-slate-500">
          Verified faculty free periods and live teaching assignments. ClassRescue never assigns a faculty
          member outside their explicitly listed free periods.
        </p>
      </div>

      {/* Explicit Availability Matrix */}
      <div className="cr-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Slot-by-Slot Availability Matrix</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Explicitly Free
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Teaching
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> On Leave / Disrupted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Not Listed
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Faculty Member</th>
                <th className="px-5 py-3">Listed Free Period</th>
                {SLOTS.map((slot) => (
                  <th key={slot.short} className="px-4 py-3 text-center">
                    {slot.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {faculty.map((f) => (
                <tr key={f.name} className="hover:bg-slate-50/60">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-white">
                        {f.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{f.title}</div>
                        <div className="text-xs text-slate-500">{f.department}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {f.freePeriods.length > 0 ? (
                      <span className="inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                        {f.freePeriods.map((p) => fmtSlot(p.start, p.end)).join(', ')}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">None listed</span>
                    )}
                  </td>
                  {SLOTS.map((slot) => {
                    const cell = getCellState(f, slot);
                    return (
                      <td key={slot.short} className="px-3 py-3">
                        <div
                          className={`rounded-xl px-3 py-2 text-center text-xs ${
                            cell.status === 'free'
                              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                              : cell.status === 'unavailable'
                              ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                              : cell.status === 'busy'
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

      {/* Faculty detail cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {faculty.map((f) => (
          <div key={f.name} className="cr-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                <p className="text-xs text-slate-500">{f.department}</p>
              </div>
              {f.unavailability.length > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                  <XCircle className="h-3.5 w-3.5" /> Disrupted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Active
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {f.subjects.map((sub) => (
                <span key={sub} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  {sub}
                </span>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {f.email}
              </span>
              <span className="font-semibold text-slate-700">
                Load: {f.assignedEntries.length} lecture{f.assignedEntries.length === 1 ? '' : 's'}
              </span>
            </div>

            {f.unavailability.length > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{f.unavailability.map((u) => `${fmtSlot(u.start, u.end)}: ${u.reason}`).join(' | ')}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

