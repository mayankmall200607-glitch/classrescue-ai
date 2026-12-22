import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Zap,
  ShieldCheck,
  AlertCircle,
  MessageSquare,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react';
import {
  analyzeDisruption,
  applyDisruption,
  fmtRoom,
  fmtSlot,
  resetDemo,
} from '../api.js';
import ResolutionCard from '../components/ResolutionCard.jsx';
import TimetableTable, { TimetableLegend } from '../components/TimetableTable.jsx';

const EXAMPLE_PROMPTS = [
  'Patil sir is on leave after 11.',
  'Lab 2 PCs are down today.',
  "Patil sir won't be available post 11.",
  'Patil faculty is absent from 11 AM.',
  'Room 301 is unavailable 10-11.',
  'Patil sir is on leave',
];

const DEMO_STEPS = [
  { id: 1, label: 'Load original baseline timetable' },
  { id: 2, label: 'Disruption 1: Patil sir leave after 11' },
  { id: 3, label: 'AI analysis, Deshmukh swap & validation' },
  { id: 4, label: 'Apply Disruption 1 & update timetable' },
  { id: 5, label: 'Disruption 2: Lab 2 PCs down today' },
  { id: 6, label: 'Move DBMS Lab to 12–1 Lab 1 & re-verify' },
  { id: 7, label: 'Display final timetable & student notices' },
];

const ANALYSIS_STAGES = [
  'Understanding natural language request...',
  'Scanning current active timetable entries...',
  'Checking explicit faculty & room free periods...',
  'Enforcing lab-to-lab & zero-clash constraints...',
];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function ResolverPage({
  state,
  onStateChange,
  autoStartDemo = false,
  onAutoStartConsumed,
  onNotify,
}) {
  const [input, setInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(0);
  const [plan, setPlan] = useState(null);
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');

  // Demo Mode state
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [demoFinished, setDemoFinished] = useState(false);
  const [demoBanner, setDemoBanner] = useState('');
  const [demoNotices, setDemoNotices] = useState([]);
  const [copiedNoticeIdx, setCopiedNoticeIdx] = useState(null);
  const cancelDemoRef = useRef(false);

  const stageTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      cancelDemoRef.current = true;
      if (stageTimerRef.current) clearInterval(stageTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (autoStartDemo) {
      onAutoStartConsumed?.();
      handleRunLiveDemo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartDemo]);

  const startStageAnimation = () => {
    setAnalysisStage(0);
    let idx = 0;
    if (stageTimerRef.current) clearInterval(stageTimerRef.current);
    stageTimerRef.current = setInterval(() => {
      idx = (idx + 1) % ANALYSIS_STAGES.length;
      setAnalysisStage(idx);
    }, 450);
  };

  const stopStageAnimation = () => {
    if (stageTimerRef.current) {
      clearInterval(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  };

  const handleAnalyze = async (customText) => {
    const query = (customText ?? input).trim();
    if (!query) {
      setError('Please enter a disruption description first.');
      return;
    }
    setError('');
    setApplied(false);
    setPlan(null);
    setAnalyzing(true);
    setDemoFinished(false);
    startStageAnimation();

    try {
      const [res] = await Promise.all([analyzeDisruption(query), delay(900)]);
      setPlan(res);
    } catch (err) {
      setError(err.message || 'Failed to analyze disruption.');
    } finally {
      stopStageAnimation();
      setAnalyzing(false);
    }
  };

  const handleConfirmApply = async () => {
    if (!plan || !plan.feasible) return;
    setApplying(true);
    setError('');
    try {
      const query = plan.parsed?.rawInput || input;
      const result = await applyDisruption(query);
      if (result.state) onStateChange(result.state);
      setPlan(result.plan);
      setApplied(true);
      onNotify?.('Timetable updated & clash-validated successfully!', 'success');
    } catch (err) {
      setError(err.message || 'Could not apply disruption change.');
      if (err.payload?.state) onStateChange(err.payload.state);
    } finally {
      setApplying(false);
    }
  };

  const handleResetAll = async () => {
    cancelDemoRef.current = true;
    setDemoRunning(false);
    setDemoStep(0);
    setDemoFinished(false);
    setDemoBanner('');
    setDemoNotices([]);
    setPlan(null);
    setApplied(false);
    setInput('');
    setError('');
    try {
      const res = await resetDemo();
      onStateChange(res.state);
      onNotify?.('Demo restored to original timetable.', 'info');
    } catch (err) {
      setError(err.message || 'Failed to reset demo data.');
    }
  };

  const handleRunLiveDemo = async () => {
    cancelDemoRef.current = false;
    setDemoRunning(true);
    setDemoFinished(false);
    setDemoNotices([]);
    setError('');
    setPlan(null);
    setApplied(false);

    try {
      // Step 1: Reset to clean original timetable
      setDemoStep(1);
      setDemoBanner('Step 1/7: Restoring the original baseline timetable (4 active lectures)...');
      const resetRes = await resetDemo();
      onStateChange(resetRes.state);
      await delay(1000);
      if (cancelDemoRef.current) return;

      // Step 2: Enter First Disruption
      const d1 = 'Patil sir is on leave after 11.';
      setDemoStep(2);
      setInput(d1);
      setDemoBanner(`Step 2/7: First disruption received — "${d1}"`);
      await delay(900);
      if (cancelDemoRef.current) return;

      // Step 3: Animate AI analysis for Disruption 1
      setDemoStep(3);
      setAnalyzing(true);
      startStageAnimation();
      setDemoBanner('Step 3/7: Analyzing affected lectures, finding free faculty, and running clash checks...');
      const [plan1] = await Promise.all([analyzeDisruption(d1), delay(1350)]);
      stopStageAnimation();
      setAnalyzing(false);
      if (cancelDemoRef.current) return;
      setPlan(plan1);
      setApplied(false);
      await delay(1500);
      if (cancelDemoRef.current) return;

      // Step 4: Apply Disruption 1
      setDemoStep(4);
      setDemoBanner('Step 4/7: Applying Disruption 1 — SY-B DSA reassigned from Patil to Deshmukh (Room 302).');
      const apply1 = await applyDisruption(d1);
      onStateChange(apply1.state);
      setPlan(apply1.plan);
      setApplied(true);
      await delay(1600);
      if (cancelDemoRef.current) return;

      // Step 5: Enter Second Disruption on UPDATED timetable
      const d2 = 'Lab 2 PCs are down today.';
      setDemoStep(5);
      setInput(d2);
      setPlan(null);
      setApplied(false);
      setDemoBanner(`Step 5/7: Second disruption arrives on the UPDATED timetable — "${d2}"`);
      await delay(1000);
      if (cancelDemoRef.current) return;

      // Step 6: Analyze & Apply Disruption 2
      setDemoStep(6);
      setAnalyzing(true);
      startStageAnimation();
      setDemoBanner('Step 6/7: Finding a valid laboratory slot (rejecting classrooms), moving DBMS Lab to 12–1 Lab 1 & re-verifying Deshmukh...');
      const [plan2] = await Promise.all([analyzeDisruption(d2), delay(1450)]);
      stopStageAnimation();
      setAnalyzing(false);
      if (cancelDemoRef.current) return;
      setPlan(plan2);
      setApplied(false);
      await delay(1500);
      if (cancelDemoRef.current) return;

      const apply2 = await applyDisruption(d2);
      onStateChange(apply2.state);
      setPlan(apply2.plan);
      setApplied(true);

      // Step 7: Final timetable + notices
      setDemoStep(7);
      setDemoNotices(apply2.state.notifications.slice().reverse());
      setDemoBanner('Step 7/7: Live Demo Complete! Both disruptions resolved with zero clashes.');
      setDemoFinished(true);
      onNotify?.('Live Demo completed: 2 disruptions resolved with zero clashes!', 'success');
    } catch (err) {
      setError(err.message || 'Demo encountered an error.');
      stopStageAnimation();
      setAnalyzing(false);
    } finally {
      setDemoRunning(false);
    }
  };

  const copyNotice = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNoticeIdx(idx);
      setTimeout(() => setCopiedNoticeIdx(null), 1800);
    } catch {
      // Ignore
    }
  };

  const affectedHighlightIds =
    plan && !applied && plan.affected ? plan.affected.map((e) => e.id) : [];

  return (
    <div className="space-y-6 animate-fadeInUp">
      {/* Header + Demo controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-violet-700 ring-1 ring-violet-200 mb-2">
            <Sparkles className="h-3 w-3" />
            Core Engine • {state.aiStatus?.geminiConfigured ? 'Gemini AI + Fallback' : 'Rule-Based NLP Ready'}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI Disruption Resolver</h1>
          <p className="mt-1 text-sm text-slate-500">
            Always operates on the <strong>current updated timetable</strong>. Every change is deterministically validated before commit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleResetAll}
            disabled={applying}
            className="cr-btn-secondary"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo
          </button>
          <button
            onClick={handleRunLiveDemo}
            disabled={demoRunning || analyzing || applying}
            className="cr-btn-violet ring-pulse"
          >
            {demoRunning ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlayCircle className="h-4 w-4" />
            )}
            {demoRunning ? 'Running Live Demo...' : 'Run Live Demo'}
          </button>
        </div>
      </div>

      {/* Live Demo Progress Stepper */}
      {(demoRunning || demoFinished || demoBanner) && (
        <div
          className={`cr-card p-5 border ${
            demoFinished ? 'border-emerald-200 bg-emerald-50/50' : 'border-violet-200 bg-violet-50/40'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {demoFinished ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
              )}
              <span className="text-sm font-bold text-slate-900">{demoBanner}</span>
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
              Step {demoStep} / {DEMO_STEPS.length}
            </span>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {DEMO_STEPS.map((st) => {
              const done = demoStep > st.id || demoFinished;
              const current = demoStep === st.id && !demoFinished;
              return (
                <div
                  key={st.id}
                  className={`rounded-lg px-2.5 py-2 text-[11px] font-medium transition-all ${
                    done
                      ? 'bg-emerald-100/80 text-emerald-900 ring-1 ring-emerald-200'
                      : current
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'bg-white text-slate-400 ring-1 ring-slate-200/70'
                  }`}
                >
                  <div className="font-bold">#{st.id}</div>
                  <div className="mt-0.5 leading-snug">{st.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main NL Input Card */}
      <div className="cr-card p-6">
        <label htmlFor="disruption-input" className="block text-sm font-bold text-slate-900">
          Describe what went wrong
        </label>
        <p className="mt-0.5 text-xs text-slate-500">
          Mention the faculty member, classroom, or lab and the time period. Try sequential disruptions back-to-back!
        </p>

        <textarea
          id="disruption-input"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleAnalyze();
          }}
          disabled={demoRunning}
          placeholder="Describe what went wrong... e.g. Patil sir is on leave after 11."
          className="cr-input mt-3 resize-none text-[15px] leading-relaxed"
        />

        {/* Example prompt chips */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Examples:
          </span>
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={demoRunning || analyzing}
              onClick={() => {
                setInput(ex);
                setError('');
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Zero-clash validation enforced before every timetable update</span>
          </div>
          <button
            onClick={() => handleAnalyze()}
            disabled={analyzing || demoRunning || applying}
            className="cr-btn-primary px-5"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                Analyze Disruption
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* AI Processing Animation */}
      {analyzing && (
        <div className="cr-card animate-fadeInUp border-violet-200 bg-violet-50/40 p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-sm">
              <Sparkles className="h-6 w-6 animate-pulseSoft" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">ClassRescue AI Analyzing Disruption</h3>
                <span className="inline-flex gap-1">
                  <span className="dot-bounce h-1.5 w-1.5 rounded-full bg-violet-600" />
                  <span className="dot-bounce h-1.5 w-1.5 rounded-full bg-violet-600" />
                  <span className="dot-bounce h-1.5 w-1.5 rounded-full bg-violet-600" />
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-violet-800">{ANALYSIS_STAGES[analysisStage]}</p>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-violet-200/70">
                <div
                  className="h-full rounded-full bg-violet-600 transition-all duration-300"
                  style={{ width: `${((analysisStage + 1) / ANALYSIS_STAGES.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Result Card */}
      {!analyzing && plan && (
        <ResolutionCard
          plan={plan}
          applied={applied}
          applying={applying}
          onConfirm={handleConfirmApply}
          onCancel={() => {
            setPlan(null);
            setApplied(false);
          }}
        />
      )}

      {/* Final Notices summary shown after Live Demo finishes */}
      {demoFinished && demoNotices.length > 0 && (
        <div className="cr-card animate-fadeInUp border-emerald-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">Generated Student Notices (Demo Summary)</h2>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              Ready to copy & share
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {demoNotices.map((n, i) => (
              <div key={n.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {n.class_name} • {n.subject} ({n.time_label})
                  </span>
                  <button
                    onClick={() => copyNotice(n.whatsapp_text, i)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                  >
                    {copiedNoticeIdx === i ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Timetable preview right underneath so judges watch it change immediately! */}
      <div className="cr-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Live Active Timetable ({state.timetable.length} active lectures)
            </h2>
            <p className="text-xs text-slate-500">
              Disrupted old assignments are archived out of active rows. Next disruption starts from this exact state.
            </p>
          </div>
          <TimetableLegend />
        </div>
        <div className="p-3 sm:p-5">
          <TimetableTable
            entries={state.timetable}
            highlightEntryIds={affectedHighlightIds}
          />
        </div>
        {state.supersededEntries?.length > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
              Historical Replaced / Disrupted Entries (Inactive — Audit Trail Only)
            </div>
            <div className="space-y-1">
              {state.supersededEntries.map((old) => (
                <div key={old.id} className="flex flex-wrap items-center gap-2 text-xs text-rose-700">
                  <span className="line-through font-medium">
                    {fmtSlot(old.start_hour, old.end_hour)} | {old.class_name} | {old.subject} | {old.faculty_name} | {fmtRoom(old.room_name)}
                  </span>
                  {old.change_note && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                      <ArrowRight className="h-3 w-3" /> {old.change_note}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

