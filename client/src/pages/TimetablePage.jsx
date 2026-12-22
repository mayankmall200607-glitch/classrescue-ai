import React, { useMemo, useState } from 'react';
import { Filter, LayoutGrid, List, Search, History, Columns } from 'lucide-react';
import TimetableTable, { TimetableLegend } from '../components/TimetableTable.jsx';

export default function TimetablePage({ state, globalSearch = '' }) {
  const { timetable, originalTimetable, supersededEntries } = state;

  const [classFilter, setClassFilter] = useState('ALL');
  const [facultyFilter, setFacultyFilter] = useState('ALL');
  const [roomFilter, setRoomFilter] = useState('ALL');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [displayMode, setDisplayMode] = useState('updated'); // 'updated' | 'compare'
  const [showHistorical, setShowHistorical] = useState(false);

  const classes = useMemo(
    () => Array.from(new Set([...timetable, ...originalTimetable].map((e) => e.class_name))).sort(),
    [timetable, originalTimetable]
  );
  const facultyOptions = useMemo(
    () => Array.from(new Set([...timetable, ...originalTimetable].map((e) => e.faculty_name))).sort(),
    [timetable, originalTimetable]
  );
  const roomOptions = useMemo(
    () => Array.from(new Set([...timetable, ...originalTimetable].map((e) => e.room_name))).sort(),
    [timetable, originalTimetable]
  );

  const effectiveQuery = (subjectSearch || globalSearch).trim().toLowerCase();

  const filterList = (list) =>
    list.filter((e) => {
      if (classFilter !== 'ALL' && e.class_name !== classFilter) return false;
      if (facultyFilter !== 'ALL' && e.faculty_name !== facultyFilter) return false;
      if (roomFilter !== 'ALL' && e.room_name !== roomFilter) return false;
      if (effectiveQuery) {
        const hay = `${e.subject} ${e.class_name} ${e.faculty_name} ${e.room_name}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });

  const filteredActive = filterList(timetable);
  const filteredSuperseded = filterList(supersededEntries);
  const filteredOriginal = filterList(
    originalTimetable.map((e) => ({ ...e, is_active: 1, status: 'normal' }))
  );

  const hasFilters = classFilter !== 'ALL' || facultyFilter !== 'ALL' || roomFilter !== 'ALL' || subjectSearch !== '';

  return (
    <div className="space-y-6 animate-fadeInUp">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Today's Timetable</h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {filteredActive.length} active lecture{filteredActive.length === 1 ? '' : 's'}
            {supersededEntries.length > 0 && (
              <span className="ml-1 text-emerald-700 font-medium">
                • {timetable.filter((e) => e.status === 'rescheduled').length} rescheduled
              </span>
            )}
          </p>
        </div>

        {/* View toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              onClick={() => setDisplayMode('updated')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                displayMode === 'updated' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Updated Active
            </button>
            <button
              onClick={() => setDisplayMode('compare')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                displayMode === 'compare' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns className="h-3.5 w-3.5" />
              Original vs Updated
            </button>
          </div>

          {displayMode === 'updated' && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'grid' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Time Grid
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filters bar */}
      <div className="cr-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={subjectSearch}
              onChange={(e) => setSubjectSearch(e.target.value)}
              placeholder="Search subjects (e.g. DSA, DBMS Lab, Maths)..."
              className="cr-input pl-9"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="cr-input"
            aria-label="Filter by class"
          >
            <option value="ALL">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value)}
            className="cr-input"
            aria-label="Filter by faculty"
          >
            <option value="ALL">All Faculty</option>
            {facultyOptions.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="cr-input"
            aria-label="Filter by room"
          >
            <option value="ALL">All Rooms & Labs</option>
            {roomOptions.map((r) => (
              <option key={r} value={r}>{r.startsWith('Lab') ? r : `Room ${r}`}</option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <TimetableLegend />
          <div className="flex items-center gap-3">
            {supersededEntries.length > 0 && displayMode === 'updated' && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showHistorical}
                  onChange={(e) => setShowHistorical(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <History className="h-3.5 w-3.5 text-rose-500" />
                Show historical disrupted slots ({supersededEntries.length})
              </label>
            )}
            {hasFilters && (
              <button
                onClick={() => {
                  setClassFilter('ALL');
                  setFacultyFilter('ALL');
                  setRoomFilter('ALL');
                  setSubjectSearch('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <Filter className="h-3 w-3" />
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Timetable content */}
      {displayMode === 'compare' ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="cr-card overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">Original Baseline Timetable</h2>
              <p className="text-xs text-slate-500">Initial schedule before any disruptions</p>
            </div>
            <div className="p-3">
              <TimetableTable entries={filteredOriginal} compact />
            </div>
          </div>

          <div className="cr-card overflow-hidden border-emerald-200/80">
            <div className="border-b border-emerald-100 bg-emerald-50/60 px-5 py-3.5">
              <h2 className="text-sm font-bold text-emerald-950">Current Updated Active Timetable</h2>
              <p className="text-xs text-emerald-800/80">
                Active zero-clash schedule — disrupted old slots moved to history
              </p>
            </div>
            <div className="p-3">
              <TimetableTable entries={filteredActive} compact />
            </div>
          </div>
        </div>
      ) : (
        <div className="cr-card p-3 sm:p-5">
          <TimetableTable
            entries={filteredActive}
            supersededEntries={filteredSuperseded}
            showHistorical={showHistorical}
            viewMode={viewMode}
          />
        </div>
      )}

      {supersededEntries.length > 0 && !showHistorical && displayMode === 'updated' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-600">
          <strong>Note:</strong> {supersededEntries.length} superseded assignment
          {supersededEntries.length === 1 ? '' : 's'} (e.g. replaced lectures) are archived out of the active
          timetable so no disrupted slot appears as active. Toggle{' '}
          <button onClick={() => setShowHistorical(true)} className="font-semibold text-blue-600 underline">
            Show historical disrupted slots
          </button>{' '}
          to inspect them.
        </div>
      )}
    </div>
  );
}

