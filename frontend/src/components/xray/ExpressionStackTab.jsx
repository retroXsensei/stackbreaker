import React, { memo, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, SkipBack, SkipForward, CheckCircle2, Layers } from 'lucide-react';

const TRACE_MODES = [
  { id: 'evaluation', label: 'Evaluate Postfix', key: 'evaluationSteps' },
  { id: 'postfix', label: 'Infix → Postfix', key: 'postfixSteps' },
  { id: 'prefix', label: 'Infix → Prefix', key: 'prefixSteps' },
];

function parseStackString(stackStr) {
  if (!stackStr || typeof stackStr !== 'string') return [];
  const trimmed = stackStr.trim();
  const inner =
    trimmed.startsWith('[') && trimmed.endsWith(']')
      ? trimmed.slice(1, -1).trim()
      : trimmed;
  if (!inner) return [];
  return inner
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function classifyAction(action = '') {
  const upper = action.toUpperCase();
  if (upper.includes('POP') && upper.includes('PUSH')) return { tag: 'POP + PUSH', cls: 'bg-[#f5b942]/20 text-[#fde68a] border-[#f5b942]/50' };
  if (upper.includes('POP')) return { tag: 'POP', cls: 'bg-[#ff2e5b]/20 text-[#fda4af] border-[#ff2e5b]/50' };
  if (upper.includes('EMIT') || upper.includes('OUT') || upper.includes('APPEND')) return { tag: 'EMIT', cls: 'bg-[#10e58a]/20 text-[#6ee7b7] border-[#10e58a]/50' };
  if (upper.includes('PUSH')) return { tag: 'PUSH', cls: 'bg-[#22d3ee]/20 text-[#67e8f9] border-[#22d3ee]/50' };
  return { tag: upper || 'STEP', cls: 'bg-white/10 text-slate-200 border-white/20' };
}

export const ExpressionStackTab = memo(function ExpressionStackTab({ expressionTrace }) {
  const [traceMode, setTraceMode] = useState('evaluation');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const steps = useMemo(() => {
    if (!expressionTrace?.available) return [];
    const cfg = TRACE_MODES.find((m) => m.id === traceMode) || TRACE_MODES[0];
    return expressionTrace[cfg.key] || [];
  }, [expressionTrace, traceMode]);

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [traceMode, expressionTrace?.infix]);

  useEffect(() => {
    if (!playing || steps.length === 0) return undefined;
    if (stepIdx >= steps.length - 1) {
      setPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setStepIdx((prev) => Math.min(steps.length - 1, prev + 1));
    }, 520);
    return () => clearTimeout(timer);
  }, [playing, stepIdx, steps.length]);

  const clampedIdx = steps.length > 0 ? Math.min(stepIdx, steps.length - 1) : 0;
  const activeStep = steps[clampedIdx] || null;
  const stackItems = useMemo(
    () => parseStackString(activeStep?.stack),
    [activeStep?.stack]
  );

  // Build progressive output display up to current step for conversion modes
  const progressiveOutput = useMemo(() => {
    if (!steps.length) return '';
    const emitted = [];
    for (let i = 0; i <= clampedIdx; i++) {
      const s = steps[i];
      const act = (s.action || '').toLowerCase();
      if (act.includes('emit') || act.includes('output') || act.includes('append')) {
        emitted.push(s.token);
      }
    }
    if (emitted.length > 0) return emitted.join(' ');
    if (traceMode === 'evaluation') {
      const top = stackItems[stackItems.length - 1];
      return top ? `Stack Top = ${top}` : '—';
    }
    return traceMode === 'postfix'
      ? expressionTrace?.postfix || ''
      : expressionTrace?.prefix || '';
  }, [steps, clampedIdx, traceMode, stackItems, expressionTrace?.postfix, expressionTrace?.prefix]);

  if (!expressionTrace?.available) {
    return (
      <div className="rounded-xl p-6 bg-white/[0.03] border border-white/10 text-center space-y-2">
        <Layers className="w-7 h-7 text-[#22d3ee] mx-auto opacity-80" />
        <div className="font-display font-bold text-sm text-[#f4efe6]">
          No Expression Evaluated Yet
        </div>
        <p className="text-xs text-[#94a3b8] max-w-sm mx-auto">
          Play any hand in combat to capture the C++ ArrayStack Infix, Postfix, and Prefix evaluation trace.
        </p>
      </div>
    );
  }

  const actionMeta = classifyAction(activeStep?.action);

  return (
    <div className="space-y-3.5">
      {/* Expression Readouts + Evaluated Score */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              ArrayStack Score Evaluator
            </span>
            {expressionTrace.matchesIncremental ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#10e58a]/15 border border-[#10e58a]/40 text-[10px] font-mono-num font-bold text-[#10e58a]">
                <CheckCircle2 className="w-3 h-3" />
                EXACT MATCH
              </span>
            ) : null}
          </div>
          <div className="font-mono-num text-sm font-bold text-[#f5b942]">
            = {Math.round(expressionTrace.result).toLocaleString()}
          </div>
        </div>

        <div className="space-y-1.5 font-mono-num text-[11px]">
          <div className="flex gap-2">
            <span className="w-14 shrink-0 text-[#22d3ee] font-bold">INFIX</span>
            <code className="text-[#f4efe6] break-all leading-snug">{expressionTrace.infix}</code>
          </div>
          <div className="flex gap-2">
            <span className="w-14 shrink-0 text-[#10e58a] font-bold">POSTFIX</span>
            <code className="text-[#cbd5e1] break-all leading-snug">{expressionTrace.postfix}</code>
          </div>
          <div className="flex gap-2">
            <span className="w-14 shrink-0 text-[#f5b942] font-bold">PREFIX</span>
            <code className="text-[#cbd5e1] break-all leading-snug">{expressionTrace.prefix}</code>
          </div>
        </div>
      </div>

      {/* Trace Mode Switcher */}
      <div className="flex items-center gap-1.5 bg-[#070a12] p-1 rounded-xl border border-white/10">
        {TRACE_MODES.map((m) => {
          const active = traceMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setTraceMode(m.id)}
              className={`relative flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-[#060911]' : 'text-[#94a3b8] hover:text-[#f4efe6]'
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="xray-trace-pill"
                  className="absolute inset-0 rounded-lg bg-[#22d3ee]"
                  transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                />
              ) : null}
              <span className="relative z-10">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive Step-Through Scrubber */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={clampedIdx <= 0}
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.max(0, i - 1));
              }}
              className="btn-tactile h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-xs text-[#f4efe6] inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
              aria-label="Previous step"
            >
              <SkipBack className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={steps.length <= 1}
              onClick={() => {
                if (clampedIdx >= steps.length - 1) setStepIdx(0);
                setPlaying((p) => !p);
              }}
              className="btn-tactile h-8 px-3 rounded-lg bg-[#22d3ee] text-[#060911] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-35"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              disabled={clampedIdx >= steps.length - 1}
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.min(steps.length - 1, i + 1));
              }}
              className="btn-tactile h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-xs text-[#f4efe6] inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
              aria-label="Next step"
            >
              Next
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="font-mono-num text-xs text-[#94a3b8]">
            Step <strong className="text-[#f4efe6]">{clampedIdx + 1}</strong> / {steps.length}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, steps.length - 1)}
          value={clampedIdx}
          onChange={(e) => {
            setPlaying(false);
            setStepIdx(Number(e.target.value));
          }}
          aria-label="Expression step scrubber"
          className="w-full accent-[#22d3ee] cursor-pointer"
        />

        {/* Token Tape with Active Token Highlight */}
        <div className="flex flex-wrap gap-1 max-h-[76px] overflow-y-auto slim-scroll p-2 rounded-lg bg-[#050810] border border-white/[0.07]">
          {steps.map((s, idx) => {
            const isActive = idx === clampedIdx;
            const isPast = idx < clampedIdx;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(idx);
                }}
                className={`px-1.5 py-0.5 rounded font-mono-num text-[11px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#f5b942] text-[#060911] font-bold shadow-[0_0_12px_rgba(245,185,66,0.6)]'
                    : isPast
                      ? 'bg-[#22d3ee]/14 text-[#67e8f9]'
                      : 'bg-white/[0.04] text-[#94a3b8] hover:text-white'
                }`}
              >
                {s.token}
              </button>
            );
          })}
        </div>

        {/* Active Step Detail + Live Vertical Stack */}
        <div className="grid grid-cols-1 @[420px]:grid-cols-12 gap-3 items-stretch">
          <div className="@[420px]:col-span-7 rounded-lg p-3 bg-[#050810] border border-white/10 flex flex-col justify-between gap-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-num text-[#94a3b8]">ACTIVE TOKEN</span>
                <span className="px-2 py-0.5 rounded bg-[#f5b942]/20 border border-[#f5b942]/50 font-mono-num text-xs font-bold text-[#fde68a]">
                  {activeStep?.token ?? '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-num text-[#94a3b8]">OPERATION</span>
                <span
                  className={`px-2 py-0.5 rounded border font-mono-num text-[11px] font-bold ${actionMeta.cls}`}
                >
                  {actionMeta.tag}
                </span>
              </div>

              <div className="pt-1 border-t border-white/[0.08]">
                <div className="text-[10px] font-mono-num text-[#94a3b8] mb-1">RAW ACTION</div>
                <div className="font-mono-num text-xs text-[#f4efe6]">{activeStep?.action ?? '—'}</div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.08]">
              <div className="text-[10px] font-mono-num text-[#10e58a] mb-1">CURRENT OUTPUT</div>
              <div className="font-mono-num text-[11px] text-[#cbd5e1] break-all leading-snug max-h-[56px] overflow-y-auto slim-scroll">
                {progressiveOutput || '—'}
              </div>
            </div>
          </div>

          {/* Live Vertical Stack */}
          <div className="@[420px]:col-span-5 rounded-lg p-2.5 bg-[#050810] border border-[#22d3ee]/30 flex flex-col justify-between min-h-[188px]">
            <div className="flex items-center justify-between text-[10px] font-mono-num text-[#22d3ee] pb-1.5 border-b border-white/10">
              <span>LIVE STACK</span>
              <span>DEPTH: {stackItems.length}</span>
            </div>

            <div className="flex-1 flex flex-col-reverse justify-start gap-1.5 py-2 overflow-y-auto slim-scroll max-h-[150px]">
              <AnimatePresence initial={false}>
                {stackItems.length === 0 ? (
                  <div className="text-center text-[11px] font-mono-num text-[#94a3b8] my-auto">
                    [ EMPTY ]
                  </div>
                ) : (
                  stackItems.map((val, i) => {
                    const isTop = i === stackItems.length - 1;
                    return (
                      <motion.div
                        key={`${i}-${val}`}
                        initial={{ opacity: 0, y: -14, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -12, scale: 0.92 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        className={`px-2.5 py-1.5 rounded-md border font-mono-num text-xs font-bold flex items-center justify-between ${
                          isTop
                            ? 'bg-[#22d3ee]/22 border-[#22d3ee] text-[#f4efe6] shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                            : 'bg-white/[0.05] border-white/12 text-[#cbd5e1]'
                        }`}
                      >
                        <span className="truncate">{val}</span>
                        {isTop ? (
                          <span className="text-[9px] text-[#22d3ee] ml-1 shrink-0">TOP</span>
                        ) : (
                          <span className="text-[9px] text-[#94a3b8] ml-1 shrink-0">[{i}]</span>
                        )}
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
