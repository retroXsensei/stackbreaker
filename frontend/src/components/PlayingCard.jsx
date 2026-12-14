import React, { memo, useCallback, useState } from 'react';
import { motion, useMotionValue, useSpring, AnimatePresence, useIsPresent } from 'framer-motion';
import { SUIT_META, ENHANCEMENT_META, getEventPillText } from '../utils/format';
import { soundSynth } from '../audio/synth';

export const PlayingCard = memo(function PlayingCard({
  card,
  index,
  total,
  isSelected,
  selectionOrder,
  isDebuffedHint,
  isNonScoringKicker = false,
  activeEvent,
  disabled,
  onToggle,
  cardWidth = 96,
  cardHeight = 138,
  overlapPx = 10,
  compact = false,
}) {
  const isPresent = useIsPresent();
  const [hovered, setHovered] = useState(false);

  const isGlitch = Boolean(card.isGlitch || card.enhancement === 'GLITCH' || card.suit === 'CURSE');
  const suit = isGlitch ? SUIT_META.CURSE : SUIT_META[card.suit] || SUIT_META.SPADES;
  const enh = card.enhancement && card.enhancement !== 'NONE' ? ENHANCEMENT_META[card.enhancement] : null;
  const mid = (total - 1) / 2;
  const offset = index - mid;

  const fanRotate = offset * (compact ? 2.0 : 2.5);
  const fanDropY = offset * offset * (compact ? 1.3 : 1.75);

  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 320, damping: 24 });
  const tiltY = useSpring(rawTiltY, { stiffness: 320, damping: 24 });

  const handlePointerMove = useCallback(
    (e) => {
      if (disabled) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      rawTiltY.set(px * 16);
      rawTiltX.set(-py * 14);
    },
    [disabled, rawTiltX, rawTiltY]
  );

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
    if (!disabled && isPresent) {
      soundSynth.playCardHover();
    }
  }, [disabled, isPresent]);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    rawTiltX.set(0);
    rawTiltY.set(0);
  }, [rawTiltX, rawTiltY]);

  const isHit =
    activeEvent &&
    (activeEvent.type === 'CARD' || activeEvent.type === 'CARD_DEBUFFED') &&
    activeEvent.sourceIndex === index;
  const isDebuffedHit = isHit && activeEvent.type === 'CARD_DEBUFFED';

  const targetY = isHit
    ? fanDropY - 46
    : isNonScoringKicker
      ? fanDropY - 8
      : isSelected
        ? fanDropY - 28
        : fanDropY;

  // Clamp tooltip horizontally so edge cards never clip outside the pane
  const tooltipAlignClass =
    index <= 1
      ? 'left-0'
      : index >= total - 2
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const tooltipLine = isGlitch
    ? '0 Chips · Burns 3 HP if held at turn end'
    : isDebuffedHint
      ? `Debuffed (0 Chips) · ${card.rankLabel}${suit.glyph}`
      : enh
        ? `+${card.chips} Chips · ${enh.hint}`
        : `+${card.chips} Chips`;

  return (
    <motion.div
      layout="position"
      layoutId={`card-${card.id}`}
      initial={{ opacity: 0, y: 56, scale: 0.92 }}
      animate={{
        opacity: isNonScoringKicker ? 0.52 : 1,
        y: targetY,
        rotate: isHit ? 0 : fanRotate,
        scale: isHit ? 1.14 : isNonScoringKicker ? 0.95 : isSelected ? 1.05 : 1,
        x: isDebuffedHit ? [0, -7, 7, -5, 5, 0] : 0,
      }}
      exit={{ opacity: 0, y: -48, scale: 0.88 }}
      whileHover={
        disabled
          ? undefined
          : {
              y: isSelected ? fanDropY - 34 : fanDropY - 16,
              scale: 1.07,
              zIndex: 42,
            }
      }
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{
        layout: { type: 'spring', stiffness: 440, damping: 30 },
        y: { type: 'spring', stiffness: 440, damping: 26 },
        scale: { type: 'spring', stiffness: 440, damping: 24 },
        rotate: { type: 'spring', stiffness: 340, damping: 25 },
        x: { duration: 0.24 },
        opacity: { duration: 0.16 },
      }}
      style={{
        perspective: 720,
        zIndex: isHit ? 50 : hovered ? 42 : isSelected ? 22 + index : 10 + index,
        marginLeft: index === 0 ? 0 : -overlapPx,
      }}
      className={`relative shrink-0 select-none ${isPresent ? '' : 'pointer-events-none'}`}
    >
      {/* Smart Unclipped Hover Tooltip (strictly ABOVE the raised card, horizontally clamped) */}
      <AnimatePresence>
        {hovered && !isHit && isPresent ? (
          <motion.div
            key={`tip-${card.id}`}
            data-testid="card-hover-tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.97 }}
            transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
            className={`pointer-events-none absolute bottom-full mb-3 z-50 px-2.5 py-1 rounded-lg bg-[#090d18]/98 border border-white/22 shadow-[0_10px_24px_rgba(0,0,0,0.8)] whitespace-nowrap ${tooltipAlignClass}`}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#f6f1e7]">
              <span className={`font-display font-bold ${isGlitch ? 'text-fuchsia-300' : suit.accentClass}`}>
                {isGlitch ? 'GLITCH' : `${card.rankLabel}${suit.glyph}`}
              </span>
              <span className="text-white/30">·</span>
              <span className="text-[#c5d1e3] font-mono-num text-[10.5px]">{tooltipLine}</span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Active Scoring Pop Pill */}
      <AnimatePresence>
        {isHit ? (
          <motion.div
            key={`card-pop-${activeEvent.seq}`}
            initial={{ opacity: 0, y: 8, scale: 0.85 }}
            animate={{ opacity: 1, y: -32, scale: 1.1 }}
            exit={{ opacity: 0, y: -48, scale: 0.9 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-mono-num font-bold border shadow-lg ${
              isDebuffedHit
                ? 'bg-[#3b0c17] text-[#fda4af] border-[#ff2e5b]'
                : 'bg-[#22d3ee] text-[#070a12] border-white shadow-[0_0_18px_rgba(34,211,238,0.8)]'
            }`}
          >
            {getEventPillText(activeEvent)}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <motion.button
        type="button"
        disabled={disabled || !isPresent}
        data-testid={isPresent ? 'playing-card' : 'playing-card-exiting'}
        data-card-label={card.label}
        data-card-rank={card.rank}
        data-card-suit={card.suit}
        data-debuffed={isDebuffedHint && !isGlitch ? 'true' : 'false'}
        aria-label={
          isGlitch
            ? 'Glitch curse card'
            : `${card.rankLabel} of ${suit.label}${isDebuffedHint ? ' (debuffed)' : ''}`
        }
        onClick={() => {
          if (isPresent) onToggle(index);
        }}
        onPointerMove={handlePointerMove}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={{
          width: `${cardWidth}px`,
          height: `${cardHeight}px`,
          rotateX: tiltX,
          rotateY: tiltY,
          transformStyle: 'preserve-3d',
        }}
        className={`relative rounded-xl flex flex-col justify-between text-left transition-shadow cursor-pointer disabled:cursor-default overflow-visible ${
          isGlitch
            ? 'card-glitch-stock border-2 border-fuchsia-500/80'
            : 'card-stock border border-black/20'
        } ${compact ? 'p-1.5' : 'p-2.5'} ${
          isHit
            ? isDebuffedHit
              ? 'ring-3 ring-[#ff2e5b] shadow-[0_0_28px_rgba(255,46,91,0.75)]'
              : 'ring-3 ring-[#22d3ee] shadow-[0_0_28px_rgba(34,211,238,0.75)]'
            : isSelected
              ? 'ring-3 ring-[#f5b942] shadow-[0_14px_30px_rgba(245,185,66,0.45)]'
              : enh && !isGlitch
                ? enh.ringClass
                : 'hover:ring-2 hover:ring-[#f6f1e7]/80'
        }`}
      >
        {/* Subtle Foil / Enhanced holographic sheen */}
        {enh && !isGlitch ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-xl card-foil-rim z-0"
          />
        ) : null}

        {/* Selection order pip anchored on exposed left edge so adjacent fanned cards never cover it */}
        {isSelected && selectionOrder > 0 ? (
          <span className="absolute -top-2.5 left-1.5 z-40 w-5 h-5 rounded-full bg-[#f5b942] text-[#070a12] font-mono-num text-[11px] font-bold flex items-center justify-center shadow border border-[#fef3c7]">
            {selectionOrder}
          </span>
        ) : null}

        {/* Enhancement tag */}
        {enh ? (
          <span
            className={`absolute -top-2.5 right-1.5 z-40 px-1.5 py-0.2 rounded border font-mono-num text-[8.5px] font-bold tracking-wider shadow ${enh.badgeClass}`}
          >
            {enh.label}
          </span>
        ) : null}

        {/* Top-Left Rank + Suit (always sharp & legible even when tightly fanned) */}
        <div className={`relative z-10 leading-none ${isGlitch ? 'text-fuchsia-300' : suit.textClass}`}>
          <div
            className={`font-display font-bold tracking-tight ${
              compact ? 'text-[15px]' : 'text-lg xl:text-xl'
            }`}
          >
            {isGlitch ? 'ERR' : card.rankLabel}
          </div>
          <div className={`${compact ? 'text-sm' : 'text-base'} leading-none -mt-0.5`}>
            {suit.glyph}
          </div>
        </div>

        {/* Center Suit Pip (sits BELOW the z-30 DEBUFFED stamp; dimmed when debuffed) */}
        <div
          data-testid="card-center-pip"
          className={`relative z-10 self-center leading-none transition-opacity ${
            compact ? 'text-2xl' : 'text-4xl xl:text-[44px]'
          } ${isGlitch ? 'text-fuchsia-400' : suit.textClass} ${
            isDebuffedHint && !isGlitch ? 'opacity-30 saturate-[0.25]' : 'opacity-95'
          }`}
        >
          {suit.glyph}
        </div>

        {/* Bottom Row: +Chips Pill & Corner Index */}
        <div className="relative z-10 flex items-end justify-between">
          <span
            className={`rounded font-mono-num font-bold leading-tight ${
              isGlitch
                ? 'bg-fuchsia-950/90 text-fuchsia-200 border border-fuchsia-500/40'
                : 'bg-[#0b101d]/12 text-[#0f172a]'
            } ${compact ? 'px-1 py-0.2 text-[9px]' : 'px-1.5 py-0.5 text-[10.5px]'}`}
          >
            {isGlitch ? '-3HP' : `+${card.chips}`}
          </span>
          <div className={`leading-none text-right ${isGlitch ? 'text-fuchsia-300' : suit.textClass}`}>
            <span className={`font-display font-bold ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
              {isGlitch ? 'CURSE' : card.rankLabel}
            </span>
          </div>
        </div>

        {/* DEBUFFED OVERLAY: Rendered STRICTLY AFTER center suit pip in DOM order with z-30 */}
        {isDebuffedHint && !isGlitch ? (
          <div
            data-testid="card-debuffed-overlay"
            className="pointer-events-none absolute inset-0 z-30 rounded-xl debuff-hazard-stripes border-2 border-[#ff2e5b] bg-[#2a0712]/25 flex items-center justify-center overflow-hidden"
          >
            {/* Subtle crossed slash behind stamp */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 140"
              className="absolute inset-0 w-full h-full opacity-55"
              preserveAspectRatio="none"
            >
              <line x1="12" y1="12" x2="88" y2="128" stroke="#ff2e5b" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="88" y1="12" x2="12" y2="128" stroke="#ff2e5b" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
            <span
              data-testid="card-debuffed-badge"
              className="relative z-30 px-2 py-0.5 rounded bg-[#ff2e5b] border border-[#ffe4e6]/80 text-white font-display text-[10px] font-bold tracking-wider -rotate-12 shadow-[0_4px_12px_rgba(0,0,0,0.75)]"
            >
              DEBUFFED
            </span>
          </div>
        ) : null}
      </motion.button>
    </motion.div>
  );
});
