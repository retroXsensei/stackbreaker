import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowDownWideNarrow,
  Swords,
  Shield,
  Trash2,
  Layers,
  ArrowDownToLine,
  ArrowUpFromLine,
  Heart,
  Coins,
  X,
} from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { SUIT_META } from '../utils/format';
import { soundSynth } from '../audio/synth';

function matchesActiveDebuff(card, activeDebuff) {
  if (!activeDebuff || card.isGlitch || card.enhancement === 'GLITCH') return false;
  if (activeDebuff.suit && card.suit === activeDebuff.suit) return true;
  if (activeDebuff.faces && card.rank >= 11 && card.rank <= 13) return true;
  if (activeDebuff.oddRanks && card.rank >= 3 && card.rank <= 9 && card.rank % 2 === 1) return true;
  return false;
}

export const FannedHand = memo(function FannedHand({
  hand = [],
  holdStack = [],
  holdLimit = 3,
  selectedIndices = [],
  scoringCardIndices = null,
  activeDebuff = null,
  activeCardEvent = null,
  discardsLeft = 0,
  maxDiscards = 3,
  sortedThisTurn = false,
  preview = null,
  playerHp = 45,
  playerMaxHp = 45,
  playerShield = 0,
  gold = 0,
  deckCount = 0,
  discardCount = 0,
  discardTop = [],
  isAnimating = false,
  busy = false,
  compactPane = false,
  onToggleCard,
  onSort,
  onPlayHand,
  onDiscardHand,
  onHoldPush,
  onHoldPop,
  onClearSelection,
  onOpenDeck,
}) {
  const locked = isAnimating || busy;
  const selectedCount = selectedIndices.length;
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(1080);
  const [shortViewport, setShortViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 760 : false
  );

  // Refs for stable card toggle callback (preserves React.memo on PlayingCard)
  const toggleStateRef = useRef({ locked, selectedIndices, onToggleCard });
  toggleStateRef.current = { locked, selectedIndices, onToggleCard };

  const handleCardToggle = useCallback((idx) => {
    const { locked: isLocked, selectedIndices: sel, onToggleCard: toggle } = toggleStateRef.current;
    if (isLocked) return;
    const currentlySelected = sel.includes(idx);
    if (!currentlySelected && sel.length >= 5) return;
    soundSynth.playCardClick(!currentlySelected);
    toggle(idx);
  }, []);

  useEffect(() => {
    const onResize = () => setShortViewport(window.innerHeight <= 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w > 0) setContainerWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const showSidePiles = containerWidth >= 760;

  const cardMetrics = useMemo(() => {
    const count = Math.max(1, hand.length);
    const flankReserve = showSidePiles ? 228 : 28;
    const usableWidth = Math.max(220, containerWidth - flankReserve);
    let cardWidth =
      containerWidth >= 1100
        ? shortViewport
          ? 88
          : 102
        : containerWidth >= 860
          ? shortViewport
            ? 80
            : 90
          : containerWidth >= 640
            ? 74
            : 64;
    const defaultOverlap = cardWidth >= 96 ? 12 : 10;
    const maxOverlapRatio = containerWidth < 560 ? 0.54 : 0.46;

    if (count > 1) {
      const fitWidth = Math.floor(
        usableWidth / (1 + (count - 1) * (1 - maxOverlapRatio))
      );
      if (fitWidth < cardWidth) {
        cardWidth = Math.max(48, fitWidth);
      }
    }

    const cardHeight = Math.round(cardWidth * 1.42);
    let overlapPx = defaultOverlap;
    if (count > 1) {
      const needed = Math.ceil((count * cardWidth - usableWidth) / (count - 1));
      const maxOverlap = Math.round(cardWidth * maxOverlapRatio);
      overlapPx = Math.max(defaultOverlap, Math.min(maxOverlap, needed));
    }

    const compact = cardWidth < 82;
    const maxOffset = (count - 1) / 2;
    const edgeDrop = maxOffset * maxOffset * (compact ? 1.3 : 1.75);
    const edgeTilt = (maxOffset * (compact ? 2.0 : 2.5) * Math.PI) / 180;
    const cornerDrop = (cardWidth / 2) * Math.sin(edgeTilt);
    const fanPadBottom = Math.ceil(edgeDrop + cornerDrop + 8);

    return {
      cardWidth,
      cardHeight,
      overlapPx,
      fanPadBottom,
      compact,
      dockCompact: containerWidth < 820,
    };
  }, [containerWidth, hand.length, shortViewport, showSidePiles]);

  const canPushHold = !locked && selectedCount === 1 && holdStack.length < holdLimit;
  const canPopHold = !locked && holdStack.length > 0;
  const canPlay = !locked && selectedCount >= 1 && selectedCount <= 5;
  const playerHpPct = Math.min(100, Math.round((Math.max(0, playerHp) / Math.max(1, playerMaxHp)) * 100));
  const totalDiscardPips = Math.max(3, maxDiscards, discardsLeft);
  const topDiscard = discardTop?.[0] || null;
  const topDiscardSuit = topDiscard ? SUIT_META[topDiscard.suit] || SUIT_META.SPADES : null;

  return (
    <div ref={containerRef} className="w-full flex flex-col items-center gap-2 min-w-0 shrink-0">
      {/* MAIN HAND ROW: Vertical Hold Sleeve (Left) + Fanned Cards (Center) + Deck/Discard Piles (Right) */}
      <div className="w-full flex items-end justify-between gap-2 min-w-0">
        {/* LEFT FLANK: Vertical 3-Slot LIFO Hold Stack Sleeve */}
        {showSidePiles ? (
          <div
            data-testid="lifo-hold-stack"
            className="w-[100px] shrink-0 flex flex-col items-center gap-1.5 pb-2 select-none"
          >
            <div className="flex items-center justify-between w-full px-1 text-[10px] font-mono-num font-bold">
              <span className="text-[#c084fc] tracking-wider">HOLD</span>
              <span className="text-[#a6b5cc]">
                {holdStack.length}/{holdLimit}
              </span>
            </div>

            {/* Stacked Card Sleeve Visual */}
            <button
              type="button"
              disabled={canPushHold ? false : !canPopHold}
              onClick={() => {
                if (canPushHold) {
                  soundSynth.playHoldPush();
                  onHoldPush(selectedIndices[0]);
                } else if (canPopHold) {
                  soundSynth.playHoldPop();
                  onHoldPop();
                }
              }}
              title={
                canPushHold
                  ? 'Push selected card onto Hold Stack (saved for later)'
                  : canPopHold
                    ? 'Pop top card from Hold Stack into hand'
                    : 'Select 1 card to Hold (max 3)'
              }
              className={`relative w-[78px] h-[94px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-[border-color,background-color,transform] duration-150 ${
                canPushHold
                  ? 'border-[#c084fc] bg-[#241038]/70 hover:bg-[#32154f]/80 cursor-pointer active:scale-95 shadow-[0_0_18px_rgba(168,85,247,0.3)]'
                  : canPopHold
                    ? 'border-[#c084fc]/60 bg-[#170c26]/65 hover:border-[#22d3ee] cursor-pointer active:scale-95'
                    : 'border-white/14 bg-black/28 cursor-default'
              }`}
            >
              {holdStack.length === 0 ? (
                <div className="flex flex-col items-center gap-1 text-[#7b879e]">
                  <ArrowDownToLine className="w-4 h-4 opacity-70" />
                  <span className="font-mono-num text-[9.5px] font-bold">
                    {canPushHold ? 'HOLD' : '3 SLOTS'}
                  </span>
                </div>
              ) : (
                <div className="relative w-[56px] h-[72px]">
                  {[...holdStack].reverse().map((c, revIdx) => {
                    const isTop = revIdx === holdStack.length - 1;
                    const s = SUIT_META[c.suit] || SUIT_META.SPADES;
                    const offsetY = (holdStack.length - 1 - revIdx) * 5;
                    return (
                      <div
                        key={`${c.id}-${revIdx}`}
                        style={{ transform: `translateY(${offsetY}px)` }}
                        className={`absolute inset-0 rounded-lg border flex flex-col items-center justify-center shadow-md ${
                          isTop
                            ? 'card-stock border-[#c084fc] z-20'
                            : 'bg-[#d9ceb8] border-black/30 opacity-80 z-10'
                        }`}
                      >
                        {isTop ? (
                          <>
                            <span className={`font-display font-bold text-base leading-none ${s.textClass}`}>
                              {c.rankLabel}
                            </span>
                            <span className={`text-lg leading-none mt-0.5 ${s.textClass}`}>
                              {s.glyph}
                            </span>
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </button>

            {/* Direct single-click HOLD / POP micro-pills */}
            <div className="flex items-center gap-1 w-full justify-center">
              <button
                type="button"
                disabled={!canPushHold}
                onClick={() => {
                  soundSynth.playHoldPush();
                  onHoldPush(selectedIndices[0]);
                }}
                className="btn-tactile flex-1 h-6 rounded-md bg-[#2e1065]/90 hover:bg-[#4c1d95] border border-[#c084fc]/60 text-[#e9d5ff] font-mono-num text-[9.5px] font-bold inline-flex items-center justify-center gap-0.5 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ArrowDownToLine className="w-2.5 h-2.5" />
                HOLD
              </button>
              <button
                type="button"
                disabled={!canPopHold}
                onClick={() => {
                  soundSynth.playHoldPop();
                  onHoldPop();
                }}
                className="btn-tactile flex-1 h-6 rounded-md bg-[#083344]/90 hover:bg-[#0e4f68] border border-[#22d3ee]/60 text-[#a5f3fc] font-mono-num text-[9.5px] font-bold inline-flex items-center justify-center gap-0.5 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ArrowUpFromLine className="w-2.5 h-2.5" />
                POP
              </button>
            </div>
          </div>
        ) : null}

        {/* CENTER: Fanned Playing Cards Arc */}
        <LayoutGroup id="fanned-hand">
          <div
            data-testid="fanned-hand-arc"
            style={{
              minHeight: `${cardMetrics.cardHeight + 28 + cardMetrics.fanPadBottom}px`,
              paddingBottom: `${cardMetrics.fanPadBottom}px`,
            }}
            className="flex-1 min-w-0 flex items-end justify-center pt-5 overflow-visible"
          >
            <AnimatePresence mode="popLayout">
              {hand.map((card, idx) => {
                const selPos = selectedIndices.indexOf(idx);
                const isSelected = selPos !== -1;
                const eventForCard =
                  activeCardEvent && activeCardEvent.sourceIndex === idx ? activeCardEvent : null;
                const isGlitch = Boolean(
                  card.isGlitch || card.enhancement === 'GLITCH' || card.suit === 'CURSE'
                );
                const isNonScoringKicker = Boolean(
                  isAnimating &&
                    isSelected &&
                    scoringCardIndices &&
                    !scoringCardIndices.has(idx) &&
                    !isGlitch
                );

                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    index={idx}
                    total={hand.length}
                    isSelected={isSelected}
                    selectionOrder={selPos + 1}
                    isDebuffedHint={matchesActiveDebuff(card, activeDebuff)}
                    isNonScoringKicker={isNonScoringKicker}
                    activeEvent={eventForCard}
                    disabled={locked}
                    cardWidth={cardMetrics.cardWidth}
                    cardHeight={cardMetrics.cardHeight}
                    overlapPx={cardMetrics.overlapPx}
                    compact={cardMetrics.compact}
                    onToggle={handleCardToggle}
                  />
                );
              })}
            </AnimatePresence>
          </div>
        </LayoutGroup>

        {/* RIGHT FLANK: Tactile Draw Deck & Discard Miniature Stacks */}
        {showSidePiles ? (
          <div className="w-[100px] shrink-0 flex flex-col items-center gap-2 pb-2 select-none">
            {/* Clickable Draw Deck Stack */}
            <button
              type="button"
              onClick={() => {
                soundSynth.playButtonClick();
                if (onOpenDeck) onOpenDeck();
              }}
              title={`Draw Pile (${deckCount} left) — Click to view full deck`}
              aria-label={`Draw Pile: ${deckCount} cards`}
              className="btn-tactile group relative w-[68px] h-[54px] cursor-pointer flex items-center justify-center"
            >
              {/* Layered card-back edges */}
              <span className="absolute inset-0 translate-x-[4px] translate-y-[4px] rounded-lg bg-[#0a1324] border border-[#22d3ee]/30" />
              <span className="absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-lg bg-[#0d1930] border border-[#22d3ee]/45" />
              <span className="relative w-full h-full rounded-lg bg-gradient-to-br from-[#132645] to-[#0a1426] border-2 border-[#22d3ee]/70 group-hover:border-[#67e8f9] flex flex-col items-center justify-center shadow-lg">
                <span className="font-mono-num font-bold text-base text-[#f6f1e7] leading-none">
                  {deckCount}
                </span>
                <span className="text-[9px] font-mono-num font-bold text-[#67e8f9] mt-0.5">
                  DRAW
                </span>
              </span>
            </button>

            {/* Discard Pile Mini Stack */}
            <div
              title={`Discard Pile (${discardCount} cards)`}
              className="relative w-[68px] h-[44px] rounded-lg bg-[#0d1220]/85 border border-white/15 flex items-center justify-between px-2 shadow-inner"
            >
              <div className="flex flex-col leading-none">
                <span className="font-mono-num font-bold text-sm text-[#cbd5e1]">
                  {discardCount}
                </span>
                <span className="text-[8.5px] font-mono-num text-[#7f8ca3] mt-0.5">BIN</span>
              </div>
              {topDiscard && topDiscardSuit ? (
                <span
                  className={`px-1 py-0.5 rounded bg-white/8 font-mono-num text-[10px] font-bold ${topDiscardSuit.accentClass}`}
                >
                  {topDiscard.rankLabel}
                  {topDiscardSuit.glyph}
                </span>
              ) : (
                <Layers className="w-3.5 h-3.5 text-[#64748b]" />
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* BOTTOM TACTILE ACTION CONSOLE (Player Vitals + Sort + Chunky 3D STRIKE / GUARD / DISCARD) */}
      <div
        data-testid="combat-action-dock"
        className="w-full max-w-[1100px] flex flex-wrap items-center justify-between gap-2.5 pt-0.5 pb-1"
      >
        {/* Left: Compact Player Vitals + Sort Pills (+ Compact Hold buttons if side piles hidden) */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Player Vitals Cluster */}
          <div
            data-testid="player-vitals"
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#0b101d]/90 border border-white/15 border-b-[3px] border-b-black shadow-[0_6px_16px_rgba(0,0,0,0.5)]"
          >
            {/* Ruby / Emerald HP Bar */}
            <div className="flex items-center gap-1.5">
              <Heart
                className={`w-4 h-4 shrink-0 ${
                  playerHpPct <= 30
                    ? 'text-[#ff2e5b] fill-[#ff2e5b]/40'
                    : 'text-[#10e58a] fill-[#10e58a]/30'
                }`}
              />
              <div className="flex flex-col gap-0.5">
                <div className="relative w-[84px] h-3.5 rounded-full bg-[#060911] border border-white/15 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    animate={{ width: `${playerHpPct}%` }}
                    transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                    style={{
                      background:
                        playerHpPct <= 30
                          ? 'linear-gradient(90deg, #e11d48, #fb7185)'
                          : 'linear-gradient(90deg, #059669, #10e58a)',
                    }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[10px] font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                    {playerHp}/{playerMaxHp}
                  </span>
                </div>
              </div>
            </div>

            {/* Cobalt Shield Badge (prominent when > 0) */}
            {playerShield > 0 ? (
              <span
                data-testid="player-shield"
                className="px-2 py-0.5 rounded-lg bg-[#083344] border border-[#38bdf8] text-[#7dd3fc] font-mono-num text-xs font-bold inline-flex items-center gap-1 shadow-[0_0_12px_rgba(56,189,248,0.3)]"
              >
                <Shield className="w-3.5 h-3.5" />
                {playerShield}
              </span>
            ) : (
              <span data-testid="player-shield" className="hidden">
                0
              </span>
            )}

            {/* Gold */}
            <span className="font-mono-num text-xs font-bold text-[#f5b942] inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              {gold}g
            </span>
          </div>

          {/* Sort Pill Toggles (Descending A -> 2) */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={locked || hand.length < 2}
              onClick={() => {
                soundSynth.playSortWhoosh();
                onSort('rank', 'quick');
              }}
              title="Sort descending A → 2 (QuickSort)"
              className={`btn-chunky h-9 px-2.5 rounded-xl font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-35 ${
                sortedThisTurn
                  ? 'bg-[#082c20] border border-[#10e58a]/65 border-b-[3px] border-b-[#041811] text-[#6ee7b7]'
                  : 'btn-slate-chip text-[#f6f1e7]'
              }`}
            >
              <ArrowDownWideNarrow className="w-3.5 h-3.5 text-[#22d3ee]" />
              <span>Rank ↓</span>
            </button>

            <button
              type="button"
              disabled={locked || hand.length < 2}
              onClick={() => {
                soundSynth.playSortWhoosh();
                onSort('suit', 'merge');
              }}
              title="Sort by Suit (MergeSort)"
              className={`btn-chunky h-9 px-2.5 rounded-xl font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-35 ${
                sortedThisTurn
                  ? 'bg-[#082c20] border border-[#10e58a]/65 border-b-[3px] border-b-[#041811] text-[#6ee7b7]'
                  : 'btn-slate-chip text-[#f6f1e7]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-[#f5b942]" />
              <span>Suit</span>
            </button>
          </div>

          {/* Compact Hold controls when squeezed below 760px */}
          {!showSidePiles ? (
            <div data-testid="lifo-hold-stack" className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canPushHold}
                onClick={() => {
                  soundSynth.playHoldPush();
                  onHoldPush(selectedIndices[0]);
                }}
                className="btn-chunky h-9 px-2 rounded-xl bg-[#2e1065]/90 border border-[#c084fc]/60 border-b-[3px] border-b-[#1a073d] text-[#e9d5ff] font-mono-num text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
              >
                <ArrowDownToLine className="w-3 h-3" />
                Hold {holdStack.length}/{holdLimit}
              </button>
              {holdStack.length > 0 ? (
                <button
                  type="button"
                  disabled={!canPopHold}
                  onClick={() => {
                    soundSynth.playHoldPop();
                    onHoldPop();
                  }}
                  className="btn-chunky h-9 px-2 rounded-xl bg-[#083344]/90 border border-[#22d3ee]/60 border-b-[3px] border-b-[#041d29] text-[#a5f3fc] font-mono-num text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                >
                  <ArrowUpFromLine className="w-3 h-3" />
                  Pop
                </button>
              ) : null}
            </div>
          ) : null}

          {selectedCount > 0 ? (
            <button
              type="button"
              disabled={locked}
              onClick={() => {
                soundSynth.playCardClick(false);
                onClearSelection();
              }}
              title="Clear selected cards"
              className="btn-tactile h-8 px-2 rounded-lg text-xs text-[#9aa8bf] hover:text-[#f6f1e7] hover:bg-white/8 inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-35"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          ) : null}
        </div>

        {/* Right: Chunky 3D DISCARD, GUARD, STRIKE Buttons */}
        <div className="flex items-center gap-2">
          {/* Compact Dark-Amber DISCARD with glowing per-combat pip dots */}
          <button
            type="button"
            data-testid="btn-discard"
            disabled={locked || selectedCount === 0 || discardsLeft <= 0}
            onClick={() => {
              soundSynth.playCardDiscard();
              onDiscardHand();
            }}
            title={`Discard selected cards (${discardsLeft} left for this entire combat)`}
            className="btn-chunky btn-discard h-12 px-3.5 rounded-xl text-[#fde68a] font-display font-bold text-xs flex flex-col items-center justify-center gap-1 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <span className="inline-flex items-center gap-1 leading-none">
              <Trash2 className="w-3.5 h-3.5 text-[#f5b942]" />
              <span>DISCARD</span>
            </span>
            <span className="flex items-center gap-1" aria-label={`${discardsLeft} discards remaining`}>
              {Array.from({ length: totalDiscardPips }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    i < discardsLeft
                      ? 'bg-[#f5b942] shadow-[0_0_6px_rgba(245,185,66,0.9)]'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </span>
          </button>

          {/* Vivid Cobalt GUARD Button (Pure Shield — zero counter-damage) */}
          <button
            type="button"
            data-testid="btn-guard"
            disabled={!canPlay}
            onClick={() => {
              soundSynth.playButtonClick();
              onPlayHand('GUARD');
            }}
            title="Convert hand power into pure Shield for this turn"
            className={`btn-chunky btn-guard h-12 rounded-xl text-white font-display font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              compactPane ? 'px-3.5 min-w-[116px]' : 'px-5 min-w-[146px]'
            }`}
          >
            <Shield className="w-4 h-4 fill-white/25 shrink-0" />
            <span className="text-sm leading-none">GUARD</span>
            {preview?.valid && selectedCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded-md bg-black/30 font-mono-num text-sm font-bold leading-none text-[#e0f2fe]">
                +{preview.guardShield}
              </span>
            ) : null}
          </button>

          {/* Vivid Crimson STRIKE Button with bold live damage baked in */}
          <button
            type="button"
            data-testid="btn-strike"
            disabled={!canPlay}
            onClick={() => {
              soundSynth.playButtonClick();
              onPlayHand('STRIKE');
            }}
            title="Strike enemy for full evaluated hand power"
            className={`btn-chunky btn-strike h-12 rounded-xl text-white font-display font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              compactPane ? 'px-4 min-w-[126px]' : 'px-6 min-w-[158px]'
            }`}
          >
            <Swords className="w-4 h-4 shrink-0" />
            <span className="text-sm leading-none">STRIKE</span>
            {preview?.valid && selectedCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded-md bg-black/30 font-mono-num text-sm font-bold leading-none text-[#ffe4e6]">
                {preview.strikeDamage}
              </span>
            ) : null}
          </button>
        </div>
      </div>
    </div>
  );
});
