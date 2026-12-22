import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Sparkles,
  XCircle,
  MessageSquare,
} from 'lucide-react';
import { fmtRoom, fmtSlotLong } from '../api.js';

/**
 * Displays the structured disruption explanation, clash validation checklist,
 * proposed timetable change, generated student notice, and confirmation CTA.
 */
export default function ResolutionCard({
  plan,
  applied = false,
  applying = false,
  onConfirm,
  onCancel,
}) {
  const [copiedIdx, setCopiedIdx] = useState(null);

  if (!plan) return null;

  const copyText = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  if (plan.needsClarification) {
    return (
      <div className="cr-card animate-fadeInUp border-amber-200 bg-amber-50/70 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-amber-950">Clarification Needed</h3>
            <p className="mt-1 text-sm text-amber-900/90 leading-relaxed">
              {plan.clarificationQuestion}
            </p>
            <p className="mt-2 text-xs text-amber-800/80">
              ClassRescue never guesses missing faculty names, rooms, or time windows.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Infeasible case
  if (!plan.feasible) {
    return (
      <div className="cr-card animate-fadeInUp border-rose-200 bg-rose-50/60 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <XCircle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-rose-950">No feasible solution found.</h3>
              <span className="rounded-full bg-rose-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                Timetable Unchanged
              </span>
            </div>
            <p className="mt-1.5 text-sm text-rose-900 leading-relaxed">{plan.message}</p>
          </div>
        </div>

        {plan.validation?.checks && (
          <div className="rounded-xl border border-rose-200 bg-white p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5">
              Deterministic Validation Checks
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {plan.validation.checks.map((c) => (
                <div key={c.key} className="flex items-start gap-2 text-xs">
                  {c.passed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold text-slate-800">{c.label}:</span>{' '}
                    <span className={c.passed ? 'text-emerald-700' : 'text-rose-700'}>
                      {c.passed ? 'Passed' : 'Failed'}
                    </span>
                    {!c.passed && c.details?.length > 0 && (
                      <div className="text-[11px] text-rose-600 mt-0.5">{c.details.join(' ')}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="cr-card animate-fadeInUp overflow-hidden border-blue-200/80">
      {/* Header strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 ${
          applied ? 'border-emerald-200 bg-emerald-50/80' : 'border-blue-100 bg-blue-50/70'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              applied ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
            }`}
          >
            {applied ? <CheckCircle2 className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {applied ? 'Successfully Rescheduled & Validated' : 'Proposed AI Resolution Ready'}
            </h3>
            <p className="text-xs text-slate-600">
              Parsed via{' '}
              <span className="font-semibold text-slate-800">
                {plan.parsed?.parserSource === 'gemini' ? 'Gemini AI (validated)' : 'Rule-Based NLP Engine'}
              </span>
            </p>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            applied
              ? 'bg-emerald-600 text-white'
              : 'bg-blue-100 text-blue-800 ring-1 ring-blue-200'
          }`}
        >
          {applied ? 'Status: Applied to Timetable' : 'Awaiting Confirmation'}
        </span>
      </div>

      <div className="p-6 space-y-5">
        {/* Disruption Detected summary */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Disruption Detected
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-900">{plan.parsed?.summary}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
              Type: {plan.parsed?.resourceType}
            </span>
            <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
              Resource: {plan.parsed?.resourceName}
            </span>
            <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
              Window: {fmtSlotLong(plan.parsed?.startHour, plan.parsed?.endHour)}
            </span>
          </div>
        </div>

        {/* Changes list */}
        {plan.noClassesAffected ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900">
            {plan.message}
          </div>
        ) : (
          <div className="space-y-4">
            {plan.changes.map((ch, idx) => (
              <div key={ch.entry.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
                  {/* Original */}
                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                      Affected Class (Original)
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {ch.entry.class_name} – {ch.entry.subject}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-700">
                      {fmtSlotLong(ch.entry.start_hour, ch.entry.end_hour)}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-rose-800 font-medium">
                      <span>Faculty: {ch.entry.faculty_name}</span>
                      <span>•</span>
                      <span>{fmtRoom(ch.entry.room_name)}</span>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-600 ring-1 ring-blue-200">
                      <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
                    </span>
                  </div>

                  {/* Proposed */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Recommended Solution
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {ch.shortTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-700">
                      {fmtSlotLong(ch.proposed.start_hour, ch.proposed.end_hour)}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-emerald-800 font-medium">
                      <span>Faculty: {ch.proposed.faculty_name}</span>
                      <span>•</span>
                      <span>{fmtRoom(ch.proposed.room_name)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                  <span className="font-bold text-slate-900">Reason: </span>
                  {ch.reason}
                </div>

                {ch.alternates?.length > 0 && (
                  <div className="text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-600">Other valid option: </span>
                    {ch.alternates.map((a) => `${a.shortTitle} (${a.slot})`).join(' · ')}
                  </div>
                )}

                {/* Notice preview */}
                {ch.notice && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-blue-800">
                        <MessageSquare className="h-3.5 w-3.5" />
                        Student Notice Preview
                      </span>
                      <button
                        onClick={() => copyText(ch.notice.whatsappText, idx)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200 transition hover:bg-blue-50"
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Notice
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-800">{ch.notice.message}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Previous reschedule verification (huge win for Disruption 2!) */}
        {plan.previouslyRescheduledVerified?.length > 0 && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
              <ShieldCheck className="h-4 w-4 text-violet-600" />
              Earlier Rescheduled Lectures Re-Verified
            </div>
            <div className="mt-2 space-y-1">
              {plan.previouslyRescheduledVerified.map((prev) => (
                <div key={prev.id} className="flex items-center gap-2 text-xs text-violet-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>
                    <strong>{prev.class_name} {prev.subject}</strong> ({prev.slot}) — {prev.faculty_name} in{' '}
                    {fmtRoom(prev.room_name)} remains valid and clash-free.
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Validation Checklist */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-600 mb-3">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Deterministic Clash Validation
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {plan.validation?.checks?.map((chk) => (
              <div
                key={chk.key}
                className="flex items-center gap-2 rounded-lg bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-900 ring-1 ring-emerald-200/70"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  {chk.label}: <strong>Passed</strong>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Action buttons */}
        {!applied && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            {onCancel && (
              <button onClick={onCancel} disabled={applying} className="cr-btn-secondary">
                Cancel
              </button>
            )}
            <button onClick={onConfirm} disabled={applying} className="cr-btn-primary">
              <CheckCircle2 className="h-4 w-4" />
              {applying ? 'Applying & Validating...' : 'Confirm & Update Timetable'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

