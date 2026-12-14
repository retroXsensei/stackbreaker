import React, { memo, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords,
  Shield,
  Heart,
  AlertTriangle,
  ArrowUpDown,
} from 'lucide-react';
import { RelicShelf } from './RelicShelf';
import { EnemyAvatar } from './EnemyAvatar';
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
    const duration = 200;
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

export const CombatArena = memo(function CombatArena({
  state,
  telemetry,
  displayHand,
  displayRelics,
  displayCombat,
  selectedIndices,
  scoringCardIndices = null,
  preview,
  activeEvent,
  liveHandScore,
  liveHandLabel,
  isAnimating,
  busy = false,
  isCompactPane = false,
  onToggleCard,
  onClearSelection,
  onSort,
  onPlayHand,
  onDiscardHand,
  onHoldPush,
  onHoldPop,
  onSwapRelics,
  onOpenDeck,
  onOpenXrayStack,
}) {
  const combat = displayCombat || state?.combat;
  const rollingHandScore = useRollingNumber(liveHandScore);

  const priorityIntents = telemetry?.priorityIntents || [];
  const nextIntent = priorityIntents[0]?.intent || combat?.nextIntent;
  const activeDebuff = telemetry?.bossWheel?.current || combat?.activeDebuff || null;

  const activeRelicEvent =
    activeEvent && (activeEvent.type === 'RELIC' || activeEvent.type === 'RELIC_IDLE')
      ? activeEvent
      : null;
  const activeCardEvent =
    activeEvent && (activeEvent.type === 'CARD' || activeEvent.type === 'CARD_DEBUFFED')
      ? activeEvent
      : null;

  const isFloatingFeedbackEvent =
    activeEvent &&
    (activeEvent.type === 'SHIELD_GAIN' ||
      activeEvent.type === 'HEAL' ||
      activeEvent.type === 'GLITCH_BURN' ||
      activeEvent.type === 'BOSS_INTENT' ||
      activeEvent.type === 'DEBUFF_ROTATE' ||
      activeEvent.type === 'BLIND_CLEARED' ||
      activeEvent.type === 'BOSS_DEFEATED');

  const inputLocked = isAnimating || busy;
  const hasSelection = selectedIndices.length > 0;
  // Stale-while-fetching: keep displaying preview continuously whenever cards are selected
  const showPreview = hasSelection && !isAnimating && Boolean(preview?.valid);

  return (
    <div
      data-testid="combat-arena"
      className={`h-full w-full max-w-[1320px] mx-auto flex flex-col justify-between min-h-0 overflow-hidden ${
        isCompactPane ? 'px-2.5 py-1.5 gap-1' : 'px-5 @xl:px-8 py-2 gap-1.5'
      }`}
    >
      {/* 1. COMPACT SQUARE RELIC MEDALLIONS (centered along upper edge, no box chrome) */}
      <RelicShelf
        relics={displayRelics}
        relicLimit={state?.relicLimit ?? 6}
        activeRelicEvent={activeRelicEvent}
        onSwapRelics={onSwapRelics}
        disabled={inputLocked}
        compact={isCompactPane}
      />

      {/* 2. UPPER-CENTER ANIMATED ENEMY STAGE */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2.5">
        <EnemyAvatar
          combat={combat}
          nextIntent={nextIntent}
          activeDebuff={activeDebuff}
          activeEvent={activeEvent}
          compact={isCompactPane}
        />

        {/* 3. FLOATING HERO COMBO READOUT (zero full-width box, zero flicker!) */}
        <div className="relative min-h-[46px] flex items-center justify-center gap-2.5">
          {isAnimating ? (
            <div
              data-testid="live-hand-resolving"
              className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-[#090e1c]/90 border border-[#f5b942]/60 shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
            >
              <span className="font-display font-bold text-base tracking-wide text-[#f6f1e7]">
                {formatHandName(liveHandLabel || preview?.handName || 'Resolving')}
              </span>
              <span className="h-4 w-px bg-white/15" />
              <span className="font-mono-num font-bold text-xl text-[#f5b942] leading-none">
                {rollingHandScore.toLocaleString()}
              </span>
            </div>
          ) : showPreview ? (
            <div
              data-testid="live-hand-preview"
              className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 rounded-full bg-[#090e1c]/88 border border-[#f5b942]/55 shadow-[0_8px_26px_rgba(0,0,0,0.6)]"
            >
              <span
                data-testid="preview-hand-name"
                className="font-display font-bold text-lg tracking-wide text-[#f6f1e7] leading-none"
                style={{ textShadow: '0 2px 12px rgba(245,185,66,0.35)' }}
              >
                {formatHandName(preview.handName)}
              </span>

              <span className="h-4 w-px bg-white/15" />

              {/* Two chunky color-coded preview pips (Strike DMG & Pure Guard Shield) */}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#380b18] border border-[#ff2e5b]/70 font-mono-num text-xs font-bold text-[#fda4af]">
                <Swords className="w-3 h-3 text-[#ff2e5b]" />
                {preview.strikeDamage}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#082c42] border border-[#38bdf8]/70 font-mono-num text-xs font-bold text-[#7dd3fc]">
                <Shield className="w-3 h-3 text-[#38bdf8]" />
                +{preview.guardShield}
              </span>

              {/* Only show Heal when Vampiric / Blood Chalice triggers (> 0) */}
              {preview.bonusHeartHeal > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#052e16] border border-[#10e58a]/65 font-mono-num text-xs font-bold text-[#6ee7b7]">
                  <Heart className="w-3 h-3 fill-current" />+{preview.bonusHeartHeal}
                </span>
              ) : null}

              {preview.sortedBonusActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#083344] border border-[#22d3ee]/65 font-mono-num text-[11px] font-bold text-[#67e8f9]">
                  <ArrowUpDown className="w-3 h-3" />
                  SORT
                </span>
              ) : null}

              {preview.glitchCount > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2e0b42] border border-fuchsia-400/70 font-mono-num text-[11px] font-bold text-fuchsia-200">
                  <AlertTriangle className="w-3 h-3" />
                  {preview.glitchCount}
                </span>
              ) : null}

              {/* Tiny clickable f(x) pill opening X-Ray Tab 1 */}
              <button
                type="button"
                onClick={onOpenXrayStack}
                title="Inspect C++ Infix/Postfix Stack in X-Ray"
                aria-label="Open Expression Stack in X-Ray"
                className="btn-tactile ml-0.5 px-1.5 py-0.5 rounded-md bg-[#22d3ee]/14 hover:bg-[#22d3ee]/28 border border-[#22d3ee]/45 font-mono-num text-[10.5px] font-bold text-[#67e8f9] cursor-pointer"
              >
                f(x)
              </button>
            </div>
          ) : !hasSelection ? (
            <div
              data-testid="hand-idle-prompt"
              className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/32 border border-white/10 text-xs font-medium text-[#9aa8bf]"
            >
              <span>Pick up to 5</span>
              <button
                type="button"
                onClick={onOpenXrayStack}
                title="Inspect C++ Expression Stack in X-Ray"
                aria-label="Open Expression Stack in X-Ray"
                className="btn-tactile px-1.5 py-0.2 rounded bg-white/6 hover:bg-[#22d3ee]/22 border border-white/12 hover:border-[#22d3ee]/50 font-mono-num text-[10px] font-bold text-[#67e8f9] cursor-pointer"
              >
                f(x)
              </button>
            </div>
          ) : (
            /* First-ever selection in-flight (< 90ms): keep clean subtle badge rather than flashing idle prompt */
            <div
              data-testid="live-hand-preview"
              className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#090e1c]/82 border border-white/18 text-xs font-mono-num font-bold text-[#f5b942]"
            >
              <span>{selectedIndices.length} selected</span>
            </div>
          )}

          {/* Floating Combat Beat Pop (Shield gain, Heal, Enemy Attack, Glitch Burn) */}
          <AnimatePresence>
            {isFloatingFeedbackEvent ? (
              <motion.div
                key={`float-beat-${activeEvent.seq}`}
                initial={{ opacity: 0, y: 12, scale: 0.86 }}
                animate={{ opacity: 1, y: -26, scale: 1.06 }}
                exit={{ opacity: 0, y: -44, scale: 0.92 }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-40 whitespace-nowrap px-3 py-1 rounded-full border font-mono-num text-xs font-bold shadow-xl ${
                  activeEvent.type === 'HEAL' ||
                  activeEvent.type === 'BLIND_CLEARED' ||
                  activeEvent.type === 'BOSS_DEFEATED'
                    ? 'bg-[#052e16]/95 border-[#10e58a] text-[#6ee7b7]'
                    : activeEvent.type === 'SHIELD_GAIN'
                      ? 'bg-[#082c42]/95 border-[#38bdf8] text-[#bae6fd]'
                      : 'bg-[#380b18]/95 border-[#ff2e5b] text-[#ffe4e6]'
                }`}
              >
                {activeEvent.label ? `${activeEvent.label} · ` : ''}
                {getEventPillText(activeEvent)}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      {/* 4. FANNED CARD HAND + FLANKING PILES + CHUNKY 3D ACTION CONSOLE */}
      <FannedHand
        hand={displayHand}
        holdStack={state?.holdStack || []}
        holdLimit={state?.holdLimit ?? 3}
        selectedIndices={selectedIndices}
        scoringCardIndices={scoringCardIndices}
        activeDebuff={activeDebuff}
        activeCardEvent={activeCardEvent}
        discardsLeft={combat?.discardsLeft ?? 0}
        maxDiscards={3 + (state?.bonusDiscards ?? 0)}
        sortedThisTurn={Boolean(combat?.sortedThisTurn)}
        preview={showPreview ? preview : null}
        playerHp={state?.playerHp ?? 45}
        playerMaxHp={state?.playerMaxHp ?? 45}
        playerShield={state?.playerShield ?? 0}
        gold={state?.gold ?? 0}
        deckCount={state?.deckCount ?? 0}
        discardCount={state?.discardCount ?? 0}
        discardTop={state?.discardTop || []}
        isAnimating={isAnimating}
        busy={busy}
        compactPane={isCompactPane}
        onToggleCard={onToggleCard}
        onClearSelection={onClearSelection}
        onSort={onSort}
        onPlayHand={onPlayHand}
        onDiscardHand={onDiscardHand}
        onHoldPush={onHoldPush}
        onHoldPop={onHoldPop}
        onOpenDeck={onOpenDeck}
      />
    </div>
  );
});
