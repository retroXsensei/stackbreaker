import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Skull,
  Swords,
  Sparkles,
  Coins,
  Layers,
  ShieldAlert,
  Flame,
  CheckCircle2,
  FunctionSquare,
} from 'lucide-react';
import { RelicShelf } from './RelicShelf';
import { FannedHand } from './FannedHand';
import { formatHandName, getEventPillText } from '../utils/format';

function useRollingNumber(target) {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const start = currentRef.current;
    const end = Number(target) || 0;
    if (start === end) {
      setDisplay(end);
      return;
    }

    const startTime = performance.now();
    const duration = 220;
    let rafId = 0;

    const tick = (now) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (end - start) * eased);
      currentRef.current = val;
      setDisplay(val);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return display;
}

export function CombatArena({
  state,
  telemetry,
  displayHand,
  displayRelics,
  displayCombat,
  selectedIndices,
  activeEvent,
  liveHandScore,
  liveHandLabel,
  liveRoundScore,
  isAnimating,
  onToggleCard,
  onClearSelection,
  onSort,
  onPlayHand,
  onDiscardHand,
  onSwapRelics,
}) {
  const combat = displayCombat || state?.combat;
  const roomNode = telemetry?.mapGraph?.nodes?.find((n) => n.id === combat?.nodeId);
  const roomName = roomNode?.label || (combat?.isBoss ? 'The Stack Tyrant' : 'Combat Room');

  const rollingRoundScore = useRollingNumber(liveRoundScore);
  const rollingHandScore = useRollingNumber(liveHandScore);

  const targetScore = Math.max(1, combat?.targetScore || 300);
  const progressPct = Math.min(100, Math.round((rollingRoundScore / targetScore) * 100));

  const bossWheel = telemetry?.bossWheel;
  const priorityIntents = telemetry?.priorityIntents || [];
  const expression = telemetry?.expressionTrace;
  const showBossBar = Boolean(combat?.isBoss || bossWheel?.active);

  return (
    <div className="h-full w-full max-w-[1360px] mx-auto px-4 xl:px-6 py-2.5 flex flex-col justify-between gap-2.5 min-h-0">
      {/* 1. TOP COMBAT HUD */}
      <div className="panel-arcade rounded-xl px-4 py-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Room Title & Badge */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                combat?.isBoss
                  ? 'bg-[#ff2e5b]/20 border-[#ff2e5b]/55 text-[#ff2e5b]'
                  : combat?.nodeType === 'ELITE'
                    ? 'bg-purple-500/20 border-purple-400/50 text-purple-300'
                    : 'bg-[#22d3ee]/15 border-[#22d3ee]/40 text-[#22d3ee]'
              }`}
            >
              {combat?.isBoss ? (
                <Skull className="w-5 h-5" />
              ) : combat?.nodeType === 'ELITE' ? (
                <Sparkles className="w-5 h-5" />
              ) : (
                <Swords className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-lg text-[#f4efe6] truncate leading-tight">
                  {roomName}
                </h2>
                <span
                  className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded border ${
                    combat?.isBoss
                      ? 'bg-[#ff2e5b]/20 text-[#fda4af] border-[#ff2e5b]/50'
                      : combat?.nodeType === 'ELITE'
                        ? 'bg-purple-500/20 text-purple-200 border-purple-400/45'
                        : 'bg-white/10 text-slate-200 border-white/20'
                  }`}
                >
                  {combat?.nodeType || 'COMBAT'}
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-[#8a94a8]">
                Round {combat?.round ?? 1} · Deck {state?.deckCount ?? 0} · Discard {state?.discardCount ?? 0}
              </div>
            </div>
          </div>

          {/* Animated Target Score Progress Bar */}
          <div className="flex-1 min-w-[240px] max-w-[460px]">
            <div className="flex items-baseline justify-between text-xs mb-1">
              <span className="text-[#a6b0c4] font-medium">Blind Target</span>
              <span className="font-mono-num font-bold text-sm">
                <span className={rollingRoundScore >= targetScore ? 'text-[#10e58a]' : 'text-[#f4efe6]'}>
                  {rollingRoundScore.toLocaleString()}
                </span>
                <span className="text-[#8a94a8]"> / {targetScore.toLocaleString()}</span>
              </span>
            </div>
            <div className="h-3 rounded-full bg-[#060911] border border-white/12 overflow-hidden p-0.5">
              <motion.div
                className="h-full rounded-full"
                animate={{ width: `${progressPct}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                style={{
                  background:
                    rollingRoundScore >= targetScore
                      ? 'linear-gradient(90deg, #10e58a, #22d3ee)'
                      : combat?.isBoss
                        ? 'linear-gradient(90deg, #ff2e5b, #f5b942)'
                        : 'linear-gradient(90deg, #22d3ee, #3b82f6, #10e58a)',
                  boxShadow:
                    rollingRoundScore >= targetScore
                      ? '0 0 14px rgba(16, 229, 138, 0.7)'
                      : '0 0 12px rgba(34, 211, 238, 0.45)',
                }}
              />
            </div>
          </div>

          {/* Hands Left, Discards Left, Gold Counters */}
          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-[#22d3ee]/12 border border-[#22d3ee]/35 text-center min-w-[74px]">
              <div className="text-[10px] font-mono-num text-[#67e8f9]">HANDS</div>
              <div className="font-display font-bold text-lg leading-tight text-[#f4efe6] tabular-nums">
                {combat?.handsLeft ?? 0}
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#ff2e5b]/12 border border-[#ff2e5b]/35 text-center min-w-[74px]">
              <div className="text-[10px] font-mono-num text-[#fda4af]">DISCARDS</div>
              <div className="font-display font-bold text-lg leading-tight text-[#f4efe6] tabular-nums">
                {combat?.discardsLeft ?? 0}
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#f5b942]/12 border border-[#f5b942]/35 text-center min-w-[74px]">
              <div className="text-[10px] font-mono-num text-[#fde68a] flex items-center justify-center gap-1">
                <Coins className="w-3 h-3" /> GOLD
              </div>
              <div className="font-display font-bold text-lg leading-tight text-[#f5b942] tabular-nums">
                {state?.gold ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Boss Debuff Wheel (CircularLinkedList) + Boss Intents (PriorityQueue) */}
        {showBossBar ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 pt-2 border-t border-white/10">
            {/* Boss Debuff Wheel */}
            <div className="lg:col-span-7 flex items-center gap-2 overflow-x-auto slim-scroll">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num font-bold text-[#ff2e5b] shrink-0">
                <ShieldAlert className="w-3.5 h-3.5" />
                DEBUFF WHEEL:
              </div>
              {(bossWheel?.wheel?.length > 0
                ? bossWheel.wheel
                : combat?.activeDebuff
                  ? [combat.activeDebuff]
                  : []
              ).map((debuff, idx) => {
                const isActive =
                  idx === 0 || (bossWheel?.current && debuff.id === bossWheel.current.id);
                return (
                  <div
                    key={debuff.id}
                    title={debuff.description}
                    className={`px-2.5 py-1 rounded-md border text-xs shrink-0 flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-[#ff2e5b]/22 border-[#ff2e5b] text-[#ffe4e6] font-semibold shadow-[0_0_14px_rgba(255,46,91,0.35)]'
                        : 'bg-white/[0.03] border-white/10 text-[#8a94a8]'
                    }`}
                  >
                    {isActive ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#ff2e5b] animate-pulse" />
                    ) : null}
                    <span>{debuff.name}</span>
                  </div>
                );
              })}
            </div>

            {/* Upcoming Boss Intents */}
            <div className="lg:col-span-5 flex items-center lg:justify-end gap-1.5 overflow-x-auto slim-scroll">
              <span className="text-[11px] font-mono-num font-bold text-[#f5b942] shrink-0 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                INTENTS:
              </span>
              {(priorityIntents.length > 0
                ? priorityIntents.slice(0, 4)
                : combat?.nextIntent
                  ? [{ priority: 1, intent: combat.nextIntent }]
                  : []
              ).map((entry, idx) => (
                <div
                  key={`${entry.intent.id}-${idx}`}
                  title={entry.intent.description}
                  className={`px-2 py-1 rounded-md border text-[11px] font-mono-num shrink-0 ${
                    idx === 0
                      ? 'bg-[#f5b942]/18 border-[#f5b942]/60 text-[#fde68a] font-bold'
                      : 'bg-white/[0.03] border-white/10 text-[#8a94a8]'
                  }`}
                >
                  {idx === 0 ? 'NEXT: ' : ''}
                  {entry.intent.name} (P{entry.priority})
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* 2. RELIC SHELF (DOUBLY LINKED LIST) */}
      <RelicShelf
        relics={displayRelics}
        relicLimit={state?.relicLimit ?? 6}
        activeRelicEvent={activeEvent}
        onSwapRelics={onSwapRelics}
        disabled={isAnimating}
      />

      {/* 3. LIVE FORMULA RIBBON + ANIMATED SCORE CALLOUT STAGE */}
      <div className="flex flex-col items-center justify-center gap-2 py-0.5">
        {/* Live Infix Formula Ribbon */}
        <div className="w-full max-w-[980px] rounded-xl px-4 py-2 bg-[#080c16]/90 border border-[#22d3ee]/30 shadow-[0_0_24px_rgba(34,211,238,0.12)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FunctionSquare className="w-4 h-4 text-[#22d3ee] shrink-0" />
            <span className="text-[11px] font-mono-num text-[#67e8f9] shrink-0">INFIX:</span>
            <code className="font-mono-num text-xs xl:text-sm text-[#f4efe6] truncate">
              {expression?.available && expression?.infix
                ? expression.infix
                : 'Play a hand to trace the C++ Infix → Postfix → Stack expression'}
            </code>
          </div>

          {expression?.available ? (
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono-num text-xs font-bold text-[#10e58a]">
                = {Math.round(expression.result).toLocaleString()}
              </span>
              {expression.matchesIncremental ? (
                <span
                  title="Stack evaluator matches step-by-step event score"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#10e58a]/15 text-[#10e58a] border border-[#10e58a]/35 text-[10px] font-mono-num font-bold"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  STACK SYNC
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Center Live Scoring Counter & Beat Callout */}
        <div className="h-[68px] flex items-center justify-center gap-4">
          <div className="panel-arcade rounded-xl px-5 py-2 flex items-center gap-4 border border-white/15">
            <div className="text-left">
              <div className="text-[10px] font-mono-num text-[#8a94a8] uppercase tracking-wider">
                {liveHandLabel ? 'Evaluating Hand' : state?.lastHand ? 'Last Hand' : 'Ready'}
              </div>
              <div className="font-display font-bold text-base xl:text-lg text-[#f4efe6] leading-tight">
                {liveHandLabel
                  ? formatHandName(liveHandLabel)
                  : state?.lastHand
                    ? formatHandName(state.lastHand.handName)
                    : 'Select 1–5 Cards'}
              </div>
            </div>

            <div className="h-8 w-px bg-white/12" />

            <div className="text-right min-w-[110px]">
              <div className="text-[10px] font-mono-num text-[#22d3ee] uppercase tracking-wider">
                Hand Score
              </div>
              <motion.div
                key={liveHandScore}
                initial={{ scale: 1.18 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="font-mono-num font-bold text-2xl xl:text-3xl leading-none text-[#f5b942] drop-shadow-[0_0_16px_rgba(245,185,66,0.45)]"
              >
                {rollingHandScore.toLocaleString()}
              </motion.div>
            </div>
          </div>

          {/* Live Beat Callout Pill */}
          <AnimatePresence mode="wait">
            {activeEvent ? (
              <motion.div
                key={`beat-${activeEvent.seq}-${activeEvent.type}`}
                initial={{ opacity: 0, scale: 0.88, x: -8 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.92, x: 8 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className={`px-3.5 py-2 rounded-xl border font-mono-num text-xs font-bold flex items-center gap-2 shadow-lg ${
                  activeEvent.type === 'BLIND_CLEARED' || activeEvent.type === 'BOSS_DEFEATED'
                    ? 'bg-[#10e58a]/20 border-[#10e58a] text-[#6ee7b7]'
                    : activeEvent.type === 'BOSS_INTENT' ||
                        activeEvent.type === 'GAME_OVER' ||
                        activeEvent.op === 'X_MULT'
                      ? 'bg-[#ff2e5b]/22 border-[#ff2e5b] text-[#ffe4e6]'
                      : 'bg-[#22d3ee]/16 border-[#22d3ee]/60 text-[#bae6fd]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{activeEvent.label || activeEvent.type}</span>
                <span className="px-1.5 py-0.5 rounded bg-black/35">
                  {getEventPillText(activeEvent)}
                </span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      {/* 4. FANNED CARD HAND + ACTION DOCK */}
      <FannedHand
        hand={displayHand}
        selectedIndices={selectedIndices}
        activeDebuff={combat?.activeDebuff}
        activeCardEvent={activeEvent}
        discardsLeft={combat?.discardsLeft ?? 0}
        handsLeft={combat?.handsLeft ?? 0}
        isAnimating={isAnimating}
        onToggleCard={onToggleCard}
        onClearSelection={onClearSelection}
        onSort={onSort}
        onPlayHand={onPlayHand}
        onDiscardHand={onDiscardHand}
      />
    </div>
  );
}
