import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FlaskConical,
  PlayCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../components/StatCard.jsx';
import TimetableTable, { TimetableLegend } from '../components/TimetableTable.jsx';
import { SLOTS, fmtSlot } from '../api.js';

export default function DashboardPage({
  state,
  onNavigate,
  onLaunchDemo,
}) {
  const { stats, timetable, faculty, rooms, logs } = state;

  // Compute slot-by-slot active class counts for compact Recharts bar chart
  const slotChartData = SLOTS.map((slot) => ({
    slot: slot.short,
    Classes: timetable.filter((e) => e.start_hour === slot.start && e.end_hour === slot.end).length,
    FreeRooms: rooms.filter((r) => {
      const listedFree = r.freePeriods.some((fp) => fp.start <= slot.start && fp.end >= slot.end);
      const occupied = timetable.some((e) => e.room_name === r.name && e.start_hour === slot.start);
      const blocked = r.unavailability.some((u) => u.start < slot.end && slot.start < u.end);
      return listedFree && !occupied && !blocked;
    }).length,
  }));

  const formatTime = (iso) => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6 animate-fadeInUp">
      {/* Page greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Coordinator Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time timetable operations, clash validation, and AI-assisted disruption recovery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={onLaunchDemo} className="cr-btn-secondary">
            <PlayCircle className="h-4 w-4 text-blue-600" />
            Run Live Demo
          </button>
          <button onClick={() => onNavigate('resolver')} className="cr-btn-violet">
            <Sparkles className="h-4 w-4" />
            Resolve Disruption
          </button>
        </div>
      </div>

      {/* 5 required KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Classes Today"
          value={stats.totalClassesToday}
          subtitle="Active lectures & labs"
          icon={CalendarDays}
          tone="blue"
        />
        <StatCard
          label="Active Faculty"
          value={stats.activeFaculty}
          subtitle={`of ${faculty.length} registered`}
          icon={Users}
          tone="violet"
        />
        <StatCard
          label="Available Rooms"
          value={stats.availableRooms}
          subtitle="With listed free slots"
          icon={Building2}
          tone="emerald"
        />
        <StatCard
          label="Disruptions Resolved"
          value={stats.disruptionsResolved}
          subtitle="Zero-clash verified"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Pending Disruptions"
          value={stats.pendingDisruptions}
          subtitle={stats.pendingDisruptions === 0 ? 'All clear' : 'Needs attention'}
          icon={AlertCircle}
          tone={stats.pendingDisruptions > 0 ? 'rose' : 'slate'}
        />
      </div>

      {/* Prominent AI Assistant Card */}
      <div className="relative overflow-hidden rounded-2xl border border-navy-800 bg-navy-900 p-6 text-white shadow-card sm:p-7">
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-violet-400/30">
              <Sparkles className="h-3.5 w-3.5" />
              ClassRescue AI Engine
            </div>
            <h2 className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
              Unexpected timetable disruption? Let ClassRescue fix it.
            </h2>
            <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
              Describe a faculty leave, room outage, or lab equipment failure in plain English. ClassRescue
              identifies affected classes, finds clash-free replacements using verified availability, and
              generates student notices automatically.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <button
              onClick={() => onNavigate('resolver')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 active:scale-[0.98]"
            >
              Resolve Disruption
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        {/* Subtle decorative corner glow */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-blue-600/15 blur-3xl" />
      </div>

      {/* Main grid: Today's Schedule + Recent Activity */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* A. Today's Schedule */}
        <div className="cr-card xl:col-span-2 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Today's Schedule</h3>
              <p className="text-xs text-slate-500">Current active timetable (updates immediately on apply)</p>
            </div>
            <button
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Full View
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="p-2 sm:p-4">
            <TimetableTable entries={timetable} compact={false} />
          </div>
          <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3">
            <TimetableLegend />
          </div>
        </div>

        {/* B. Recent Activity */}
        <div className="cr-card flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent Activity</h3>
              <p className="text-xs text-slate-500">Disruption resolutions & timestamps</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {logs.length}
            </span>
          </div>

          <div className="flex-1 p-5">
            {logs.length === 0 ? (
              <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500/70" />
                <p className="mt-2.5 text-sm font-semibold text-slate-700">No disruptions yet</p>
                <p className="mt-1 text-xs text-slate-500 max-w-[210px]">
                  All scheduled lectures are running smoothly. Use the AI Resolver or Run Live Demo to test.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {logs.slice(0, 5).map((log) => (
                  <div key={log.id} className="relative flex gap-3 pb-4 last:pb-0 border-b border-slate-100 last:border-b-0">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        log.status === 'resolved'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {log.status === 'resolved' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertCircle className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-900">
                          {log.resource_name}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatTime(log.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">"{log.description}"</p>
                      {log.changes?.length > 0 && (
                        <div className="mt-1.5 text-[11px] font-medium text-emerald-700">
                          {log.changes[0].shortTitle}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* D. Resource Availability + Slot Utilization Chart */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Faculty & Rooms quick availability */}
        <div className="cr-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Resource Availability</h3>
              <p className="text-xs text-slate-500">Explicitly listed free periods for faculty, classrooms & labs</p>
            </div>
            <div className="flex gap-3 text-xs font-semibold">
              <button onClick={() => onNavigate('faculty')} className="text-blue-600 hover:text-blue-700">
                Faculty →
              </button>
              <button onClick={() => onNavigate('rooms')} className="text-violet-600 hover:text-violet-700">
                Rooms & Labs →
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Faculty */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
                <Users className="h-3.5 w-3.5 text-blue-600" />
                Faculty Free Periods
              </div>
              <div className="space-y-2.5">
                {faculty.map((f) => {
                  const hasBlock = f.unavailability.length > 0;
                  return (
                    <div
                      key={f.name}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">{f.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {f.assignedEntries.length} active class{f.assignedEntries.length === 1 ? '' : 'es'}
                        </div>
                      </div>
                      {hasBlock ? (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Leave: {f.unavailability.map((u) => fmtSlot(u.start, u.end)).join(', ')}
                        </span>
                      ) : f.freePeriods.length > 0 ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Free {f.freePeriods.map((p) => fmtSlot(p.start, p.end)).join(', ')}
                        </span>
                      ) : (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          No extra free slot
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rooms & Labs */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
                <Building2 className="h-3.5 w-3.5 text-violet-600" />
                Classrooms & Labs
              </div>
              <div className="space-y-2.5">
                {rooms.map((r) => {
                  const hasBlock = r.unavailability.length > 0;
                  return (
                    <div
                      key={r.name}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70"
                    >
                      <div className="flex items-center gap-2">
                        {r.type === 'lab' ? (
                          <FlaskConical className="h-3.5 w-3.5 text-violet-600" />
                        ) : (
                          <Building2 className="h-3.5 w-3.5 text-blue-600" />
                        )}
                        <div>
                          <div className="text-xs font-bold text-slate-900">{r.display_name}</div>
                          <div className="text-[11px] text-slate-500 capitalize">{r.type}</div>
                        </div>
                      </div>
                      {hasBlock ? (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Down: {r.unavailability.map((u) => fmtSlot(u.start, u.end)).join(', ')}
                        </span>
                      ) : r.freePeriods.length > 0 ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Free {r.freePeriods.map((p) => fmtSlot(p.start, p.end)).join(', ')}
                        </span>
                      ) : (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          Scheduled / Not listed
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Slot Load Chart */}
        <div className="cr-card p-5 flex flex-col">
          <div className="mb-3">
            <h3 className="text-base font-bold text-slate-900">Slot Load vs Free Rooms</h3>
            <p className="text-xs text-slate-500">Live distribution across today's periods</p>
          </div>
          <div className="h-56 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={slotChartData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="slot" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={28} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Classes" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="FreeRooms" name="Free Rooms/Labs" fill="#7c3aed" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

