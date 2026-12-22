import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Sparkles,
  Users,
  Building2,
  Bell,
  Settings,
  X,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import Logo from './Logo.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: "Today's Timetable", icon: CalendarDays },
  { id: 'resolver', label: 'AI Disruption Resolver', icon: Sparkles, accent: true },
  { id: 'faculty', label: 'Faculty Availability', icon: Users },
  { id: 'rooms', label: 'Room & Lab Availability', icon: Building2 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  notificationCount = 0,
  resolvedCount = 0,
  onLaunchDemo,
  geminiConfigured = false,
}) {
  const handleSelect = (id) => {
    onSelectTab(id);
    onCloseMobile?.();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <button
          onClick={() => handleSelect('dashboard')}
          className="text-left focus:outline-none"
          aria-label="Go to Dashboard"
        >
          <Logo theme="dark" />
        </button>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                active
                  ? item.accent
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    active
                      ? 'text-white'
                      : item.accent
                      ? 'text-violet-400 group-hover:text-violet-300'
                      : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'notifications' && notificationCount > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-blue-500/20 text-blue-300'
                  }`}
                >
                  {notificationCount}
                </span>
              )}
              {item.id === 'resolver' && !active && (
                <span className="rounded-md bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                  AI
                </span>
              )}
            </button>
          );
        })}

        {/* Quick Live Demo CTA in sidebar */}
        <div className="pt-5">
          <div className="rounded-2xl border border-white/10 bg-navy-800/80 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <PlayCircle className="h-4 w-4 text-blue-400" />
              AIgnite 2026 Live Demo
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Watch both disruptions resolve sequentially with zero clashes.
            </p>
            <button
              onClick={() => {
                onLaunchDemo?.();
                onCloseMobile?.();
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-600"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Run Live Demo
            </button>
          </div>
        </div>
      </nav>

      {/* Engine status footer */}
      <div className="border-t border-white/10 px-4 py-3.5">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-200">
              {geminiConfigured ? 'Gemini AI Active' : 'Rule-Based NLP Ready'}
            </div>
            <div className="truncate text-[11px] text-slate-400">
              {resolvedCount} resolved • Zero-clash engine
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

