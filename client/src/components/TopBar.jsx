import React from 'react';
import { Bell, Calendar, Menu, Search, RotateCcw } from 'lucide-react';
import Logo from './Logo.jsx';

export default function TopBar({
  onOpenMobile,
  searchQuery,
  onSearchChange,
  notificationCount,
  onOpenNotifications,
  coordinatorName = 'Dr. Meera Nair',
  department = 'Computer Engineering',
  onReset,
  isResetting = false,
}) {
  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const initials = coordinatorName
    .split(/\s+/)
    .filter((p) => !p.endsWith('.'))
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'MN';

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
      {/* Left: mobile menu + logo / date */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobile}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="lg:hidden">
          <Logo theme="light" />
        </div>
        <div className="hidden items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 sm:flex">
          <Calendar className="h-3.5 w-3.5 text-blue-600" />
          <span>{formattedDate}</span>
        </div>
      </div>

      {/* Center: Global search */}
      <div className="hidden max-w-md flex-1 md:block">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search subjects, faculty, classes, or rooms..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
          />
        </div>
      </div>

      {/* Right: Reset button, notifications, profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          onClick={onReset}
          disabled={isResetting}
          title="Restore original sample timetable"
          className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 sm:inline-flex"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${isResetting ? 'animate-spin' : ''}`} />
          Reset Data
        </button>

        <button
          onClick={onOpenNotifications}
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          aria-label="Open notifications"
        >
          <Bell className="h-[18px] w-[18px]" />
          {notificationCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
              {notificationCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2 sm:pl-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="hidden leading-tight xl:block">
            <div className="text-xs font-semibold text-slate-900">{coordinatorName}</div>
            <div className="text-[11px] text-slate-500">Coordinator • {department}</div>
          </div>
        </div>
      </div>
    </header>
  );
}

