import React from 'react';
import { CheckCircle2, AlertTriangle, Clock, RefreshCw, FlaskConical, BookOpen } from 'lucide-react';

export function EntryStatusBadge({ status }) {
  if (status === 'rescheduled') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <RefreshCw className="h-3 w-3" />
        Rescheduled
      </span>
    );
  }
  if (status === 'superseded' || status === 'affected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
        <AlertTriangle className="h-3 w-3" />
        Disrupted (Historical)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/10">
      <Clock className="h-3 w-3" />
      Scheduled
    </span>
  );
}

export function SessionTypeBadge({ type }) {
  if (type === 'lab') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700 ring-1 ring-violet-200">
        <FlaskConical className="h-2.5 w-2.5" />
        Lab
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-blue-200">
      <BookOpen className="h-2.5 w-2.5" />
      Lecture
    </span>
  );
}

export function ValidationBadge({ passed }) {
  return passed ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Passed
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
      <AlertTriangle className="h-3.5 w-3.5" />
      Failed
    </span>
  );
}

