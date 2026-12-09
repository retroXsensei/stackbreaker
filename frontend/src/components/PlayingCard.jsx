import React, { memo, useCallback } from 'react';
import { motion, useMotionValue, useSpring, AnimatePresence } from 'framer-motion';
import { SUIT_META, getEventPillText } from '../utils/format';

export const PlayingCard = memo(function PlayingCard({
  card,
  index,
  total,
  isSelected,
  selectionOrder,
  isDebuffedHint,
  activeEvent,
  disabled,
  onToggle,
}) {
  const suit = SUIT_META[card.suit] || SUIT_META.SPADES;
  const mid = (total - 1) / 2;
  const offset = index - mid;

  // Fan geometry: gentle Balatro arc
  const fanRotate = offset * 2.9;
  const fanDropY = offset * offset * 2.1;

  // Spring-smoothed subtle 3D hover tilt
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 280, damping: 22 });
  const tiltY = useSpring(rawTiltY, { stiffness: 280, damping: 22 });

  const handlePointerMove = useCallback(
    (e) => {
      if (disabled) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      rawTiltY.set(px * 18);
      rawTiltX.set(-py * 16);
    },
    [disabled, rawTiltX, rawTiltY]
  );

  const handlePointerLeave = useCallback(() => {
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
    : isSelected
      ? fanDropY - 26
      : fanDropY;

  return (
    <motion.div
      layout="position"
      layoutId={`card-${card.id}`}
      initial={{ opacity: 0, y: 60, scale: 0.9 }}
      animate={{
        opacity: 1,
        y: targetY,
        rotate: isHit ? 0 : fanRotate,
        scale: isHit ? 1.13 : isSelected ? 1.04 : 1,
        x: isDebuffedHit ? [0, -7, 7, -5, 5, 0] : 0,
      }}
      exit={{ opacity: 0, y: -50, scale: 0.88 }}
      whileHover={
        disabled
          ? undefined
          : {
              y: isSelected ? fanDropY - 32 : fanDropY - 14,
              scale: 1.06,
              zIndex: 30,
            }
      }
      whileTap={disabled ? undefined : { scale: 0.98 }}
      transition={{
        layout: { type: 'spring', stiffness: 400, damping: 29 },
        y: { type: 'spring', stiffness: 420, damping: 26 },
        scale: { type: 'spring', stiffness: 420, damping: 24 },
        rotate: { type: 'spring', stiffness: 320, damping: 24 },
        x: { duration: 0.25 },
      }}
      style={{
        perspective: 700,
        zIndex: isHit ? 45 : isSelected ? 20 + index : 10 + index,
      }}
      className="relative -mx-2.5 sm:-mx-1.5 select-none"
    >
      {/* Floating Event Score Pill */}
      <AnimatePresence>
        {isHit ? (
          <motion.div
            key={`card-pop-${activeEvent.seq}`}
            initial={{ opacity: 0, y: 8, scale: 0.85 }}
            animate={{ opacity: 1, y: -32, scale: 1.08 }}
            exit={{ opacity: 0, y: -46, scale: 0.92 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-mono-num font-bold border shadow-lg ${
              isDebuffedHit
                ? 'bg-[#3b0c17] text-[#fda4af] border-[#ff2e5b]'
                : 'bg-[#22d3ee] text-[#070a12] border-white shadow-[0_0_18px_rgba(34,211,238,0.75)]'
            }`}
          >
            {getEventPillText(activeEvent)}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <motion.button
        type="button"
        disabled={disabled}
        onClick={() => onToggle(index)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX: tiltX,
          rotateY: tiltY,
          transformStyle: 'preserve-3d',
        }}
        className={`relative w-[92px] h-[132px] xl:w-[106px] xl:h-[152px] rounded-xl card-stock p-2.5 flex flex-col justify-between text-left transition-shadow cursor-pointer disabled:cursor-default ${
          isHit
            ? isDebuffedHit
              ? 'ring-3 ring-[#ff2e5b] shadow-[0_0_28px_rgba(255,46,91,0.65)]'
              : 'ring-3 ring-[#22d3ee] shadow-[0_0_28px_rgba(34,211,238,0.7)]'
            : isSelected
              ? 'ring-3 ring-[#f5b942] shadow-[0_14px_30px_rgba(245,185,66,0.35)]'
              : 'ring-1 ring-black/25 hover:ring-[#f4efe6]/70'
        }`}
      >
        {/* Selection Order Chip */}
        {isSelected && selectionOrder > 0 ? (
          <span className="absolute -top-2.5 -right-2 w-5 h-5 rounded-full bg-[#f5b942] text-[#070a12] font-mono-num text-[11px] font-bold flex items-center justify-center shadow">
            {selectionOrder}
          </span>
        ) : null}

        {/* Boss Debuff Visual Slash Indicator (display hint only) */}
        {isDebuffedHint ? (
          <div className="pointer-events-none absolute inset-0 rounded-xl bg-[#ff2e5b]/14 border-2 border-[#ff2e5b]/70 flex items-center justify-center">
            <span className="px-1.5 py-0.5 rounded bg-[#ff2e5b] text-white font-mono-num text-[9px] font-bold tracking-wider rotate-[-12deg] shadow">
              DEBUFFED
            </span>
          </div>
        ) : null}

        {/* Top-left Corner Pip */}
        <div className={`leading-none ${suit.textClass}`}>
          <div className="font-display font-bold text-lg xl:text-xl tracking-tight">
            {card.rankLabel}
          </div>
          <div className="text-base xl:text-lg leading-none -mt-0.5">{suit.glyph}</div>
        </div>

        {/* Center Watermark Pip */}
        <div
          className={`self-center text-4xl xl:text-[44px] leading-none opacity-90 ${suit.textClass}`}
        >
          {suit.glyph}
        </div>

        {/* Bottom-right Chip Value & Inverted Pip */}
        <div className="flex items-end justify-between">
          <span className="px-1.5 py-0.5 rounded bg-[#0c111d]/10 text-[#0f172a] font-mono-num text-[10px] font-bold">
            +{card.chips}
          </span>
          <div className={`leading-none text-right ${suit.textClass}`}>
            <span className="font-display font-bold text-sm">{card.rankLabel}</span>
            <span className="text-xs ml-0.5">{suit.glyph}</span>
          </div>
        </div>
      </motion.button>
    </motion.div>
  );
});
