import React from 'react';

export default function Logo({ compact = false, theme = 'dark' }) {
  const textColor = theme === 'dark' ? 'text-white' : 'text-slate-900';
  const subColor = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 shadow-sm ring-1 ring-white/15">
        {/* Clean Calendar + AI Spark SVG */}
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
          <line x1="8" y1="2.5" x2="8" y2="6.5" />
          <line x1="16" y1="2.5" x2="16" y2="6.5" />
          <line x1="3" y1="9.5" x2="21" y2="9.5" />
          {/* 4-point AI spark inside calendar */}
          <path
            d="M12 11.7l.75 2.05L14.8 14.5l-2.05.75L12 17.3l-.75-2.05L9.2 14.5l2.05-.75L12 11.7z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`text-[15px] font-bold tracking-tight ${textColor}`}>
            Class<span className="text-blue-400">Rescue</span>
          </div>
          <div className={`text-[10px] font-medium uppercase tracking-wider ${subColor}`}>
            AI Timetable Suite
          </div>
        </div>
      )}
    </div>
  );
}

