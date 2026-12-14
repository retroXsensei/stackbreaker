import React, { memo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Shield,
  Flame,
  Coins,
  Layers,
  ArrowUpDown,
  Crown,
  Heart,
  Gem,
  Swords,
} from 'lucide-react';
import { getRelicOperatorBadge, getEventPillText, SUIT_META } from '../utils/format';
import { soundSynth } from '../audio/synth';

const PILL_TONES = {
  chips: 'bg-[#083344] text-[#67e8f9] border-[#22d3ee]/65',
  xmult: 'bg-[#4c0519] text-[#fda4af] border-[#ff2e5b]/75',
  mult: 'bg-[#450a0a] text-[#fecdd3] border-[#fb7185]/65',
  gold: 'bg-[#422006] text-[#fde68a] border-[#f5b942]/70',
  emerald: 'bg-[#052e16] text-[#6ee7b7] border-[#10e58a]/65',
  violet: 'bg-[#2e1065] text-[#e9d5ff] border-[#a855f7]/65',
  neutral: 'bg-slate-900 text-slate-200 border-white/25',
};

const MEDALLION_FRAME = {
  chips: 'from-[#0e2638] to-[#081522] border-[#22d3ee]/55 border-b-[#073245]',
  xmult: 'from-[#360c1d] to-[#1c0710] border-[#ff2e5b]/65 border-b-[#6b0d25]',
  mult: 'from-[#2e1018] to-[#18080d] border-[#fb7185]/55 border-b-[#5c1324]',
  gold: 'from-[#332409] to-[#1a1205] border-[#f5b942]/60 border-b-[#61410a]',
  emerald: 'from-[#0b2a1e] to-[#061711] border-[#10e58a]/55 border-b-[#0a4a31]',
  violet: 'from-[#24123b] to-[#130921] border-[#a855f7]/60 border-b-[#4a1d7a]',
  neutral: 'from-[#1a2234] to-[#0e1320] border-white/25 border-b-[#05080f]',
};

function RelicGlyph({ relic }) {
  if (relic.effect === 'SUIT_CHIPS' && relic.suit && SUIT_META[relic.suit]) {
    const suit = SUIT_META[relic.suit];
    return (
      <span className={`text-2xl leading-none font-bold ${suit.accentClass}`}>
        {suit.glyph}
      </span>
    );
  }
  const cls = 'w-5 h-5';
  switch (relic.effect) {
    case 'X_MULT':
    case 'SMALL_HAND_X':
      return <Crown className={`${cls} text-[#ff2e5b]`} />;
    case 'ADD_MULT':
      return <Flame className={`${cls} text-[#fb7185]`} />;
    case 'GUARD_BONUS':
    case 'START_SHIELD':
      return <Shield className={`${cls} text-[#38bdf8]`} />;
    case 'SHIELD_BASH':
      return <Swords className={`${cls} text-[#ff2e5b]`} />;
    case 'VAMPIRIC_SURGE':
      return <Heart className={`${cls} text-[#ff2e5b] fill-[#ff2e5b]/35`} />;
    case 'HOLD_STACK_SYNERGY':
      return <Layers className={`${cls} text-[#c084fc]`} />;
    case 'SORTED_BONUS':
      return <ArrowUpDown className={`${cls} text-[#10e58a]`} />;
    case 'GOLD_POWER':
    case 'ADD_SCORE':
      return <Coins className={`${cls} text-[#f5b942]`} />;
    case 'HELD_CHIPS':
      return <Gem className={`${cls} text-[#10e58a]`} />;
    default:
      return <Sparkles className={`${cls} text-[#22d3ee]`} />;
  }
}

export const RelicShelf = memo(function RelicShelf({
  relics = [],
  relicLimit = 6,
  activeRelicEvent = null,
  onSwapRelics,
  disabled = false,
  compact = false,
}) {
  const slotRefs = useRef([]);
  const [hoveredId, setHoveredId] = useState(null);

  const handleDragEnd = (fromIndex, info) => {
    if (disabled || relics.length < 2) return;
    const dropX = info.point.x;
    let closestIdx = fromIndex;
    let closestDist = Infinity;

    for (let i = 0; i < relics.length; i++) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(dropX - centerX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }

    if (closestIdx !== fromIndex) {
      soundSynth.playRelicSwap();
      onSwapRelics(fromIndex, closestIdx);
    }
  };

  const emptySlots = Math.max(0, relicLimit - relics.length);
  const tileSize = compact ? 'w-[54px] h-[54px]' : 'w-[62px] h-[62px]';

  return (
    <div
      data-testid="relic-shelf"
      className="w-full flex items-center justify-center gap-1.5 py-0.5 shrink-0 overflow-visible"
    >
      {relics.map((relic, idx) => {
        const opBadge = getRelicOperatorBadge(relic);
        const isTriggered =
          activeRelicEvent &&
          (activeRelicEvent.type === 'RELIC' || activeRelicEvent.type === 'RELIC_IDLE') &&
          activeRelicEvent.sourceIndex === idx;
        const isIdleBeat = isTriggered && activeRelicEvent.type === 'RELIC_IDLE';
        const isMultBeat =
          isTriggered &&
          (activeRelicEvent.op === 'X_MULT' || activeRelicEvent.op === 'ADD_MULT');
        const isHovered = hoveredId === relic.id;

        return (
          <React.Fragment key={relic.id}>
            <div
              ref={(el) => {
                slotRefs.current[idx] = el;
              }}
              onMouseEnter={() => setHoveredId(relic.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="group relative shrink-0"
            >
              {/* Floating Event Delta Pop */}
              <AnimatePresence>
                {isTriggered ? (
                  <motion.div
                    key={`relic-pop-${activeRelicEvent.seq}`}
                    initial={{ opacity: 0, y: 6, scale: 0.82 }}
                    animate={{ opacity: 1, y: -26, scale: 1.08 }}
                    exit={{ opacity: 0, y: -38, scale: 0.9 }}
                    transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                    className={`pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-mono-num font-bold border shadow-lg ${
                      isIdleBeat
                        ? 'bg-slate-900/95 text-slate-400 border-slate-600'
                        : isMultBeat
                          ? 'bg-[#ff2e5b] text-white border-[#fecdd3] shadow-[0_0_16px_rgba(255,46,91,0.8)]'
                          : 'bg-[#22d3ee] text-[#070a12] border-white/80 shadow-[0_0_16px_rgba(34,211,238,0.75)]'
                    }`}
                  >
                    {getEventPillText(activeRelicEvent)}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Square Foil Talisman Badge */}
              <motion.div
                layout
                drag={disabled || relics.length < 2 ? false : 'x'}
                dragSnapToOrigin
                dragElastic={0.2}
                whileDrag={{
                  scale: 1.1,
                  zIndex: 50,
                  cursor: 'grabbing',
                  boxShadow: '0 14px 28px rgba(0,0,0,0.75)',
                }}
                onDragStart={() => {
                  if (!disabled && relics.length >= 2) {
                    soundSynth.playRelicGrab();
                  }
                }}
                onDragEnd={(_, info) => handleDragEnd(idx, info)}
                animate={
                  isTriggered
                    ? isIdleBeat
                      ? { scale: 0.94, y: 0 }
                      : { scale: 1.16, y: -5 }
                    : { scale: 1, y: 0 }
                }
                transition={{
                  layout: { type: 'spring', stiffness: 420, damping: 30 },
                  scale: { type: 'spring', stiffness: 460, damping: 22 },
                  y: { type: 'spring', stiffness: 460, damping: 22 },
                }}
                aria-label={`${relic.name}: ${relic.description}`}
                className={`relative ${tileSize} rounded-xl bg-gradient-to-b border-2 border-b-[4px] flex items-center justify-center select-none shadow-[0_8px_18px_rgba(0,0,0,0.55)] ${
                  disabled || relics.length < 2 ? 'cursor-default' : 'cursor-grab'
                } ${MEDALLION_FRAME[opBadge.tone] || MEDALLION_FRAME.neutral} ${
                  isTriggered && !isIdleBeat
                    ? isMultBeat
                      ? 'ring-2 ring-[#ff2e5b] shadow-[0_0_24px_rgba(255,46,91,0.7)]'
                      : 'ring-2 ring-[#22d3ee] shadow-[0_0_24px_rgba(34,211,238,0.65)]'
                    : ''
                }`}
              >
                {/* Inner sheen highlight */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1 top-0.5 h-1/3 rounded-t-lg bg-gradient-to-b from-white/14 to-transparent"
                />

                <RelicGlyph relic={relic} />

                {/* Single Bold Corner Operator Pill */}
                <span
                  className={`absolute -bottom-2 -right-1.5 px-1.5 py-0.2 rounded-md border font-mono-num text-[9.5px] font-bold leading-tight shadow ${
                    PILL_TONES[opBadge.tone] || PILL_TONES.neutral
                  }`}
                >
                  {opBadge.shortText}
                </span>

                {/* Compact < / > Reorder Arrows (Hover / Focus-Within ONLY) */}
                {!disabled && relics.length > 1 ? (
                  <>
                    {idx > 0 ? (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          soundSynth.playRelicSwap();
                          onSwapRelics(idx, idx - 1);
                        }}
                        aria-label={`Move ${relic.name} left`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-120 absolute -left-2.5 top-1/2 -translate-y-1/2 z-30 w-5 h-5 rounded-full bg-[#0b101d] hover:bg-[#f5b942] border border-white/30 text-[#f6f1e7] hover:text-[#070a12] flex items-center justify-center shadow cursor-pointer"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                    ) : null}
                    {idx < relics.length - 1 ? (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          soundSynth.playRelicSwap();
                          onSwapRelics(idx, idx + 1);
                        }}
                        aria-label={`Move ${relic.name} right`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-120 absolute -right-2.5 top-1/2 -translate-y-1/2 z-30 w-5 h-5 rounded-full bg-[#0b101d] hover:bg-[#f5b942] border border-white/30 text-[#f6f1e7] hover:text-[#070a12] flex items-center justify-center shadow cursor-pointer"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    ) : null}
                  </>
                ) : null}
              </motion.div>

              {/* Sleek Hover Popover Below Medallion (never clips off top) */}
              <AnimatePresence>
                {isHovered ? (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -2, scale: 0.97 }}
                    transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
                    className={`pointer-events-none absolute top-full mt-3 z-50 w-52 px-3 py-2 rounded-xl bg-[#090d18]/98 border border-white/20 shadow-[0_12px_28px_rgba(0,0,0,0.75)] ${
                      idx === 0
                        ? 'left-0'
                        : idx === relics.length - 1 && emptySlots === 0
                          ? 'right-0'
                          : 'left-1/2 -translate-x-1/2'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-xs text-[#f6f1e7] truncate">
                        {relic.name}
                      </span>
                      <span
                        className={`text-[9.5px] font-mono-num font-bold px-1.5 py-0.2 rounded border shrink-0 ${
                          PILL_TONES[opBadge.tone] || PILL_TONES.neutral
                        }`}
                      >
                        {opBadge.text}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#a6b5cc] leading-snug">
                      {relic.description}
                    </p>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Subtle glowing chevron connector implying left-to-right chain order */}
            {idx < relics.length - 1 ? (
              <span
                aria-hidden="true"
                className="text-sm font-display font-bold text-[#f5b942]/65 select-none leading-none"
              >
                ›
              </span>
            ) : null}
          </React.Fragment>
        );
      })}

      {/* Whisper-subtle dotted recessed empty sockets (no loud OPEN text) */}
      {Array.from({ length: emptySlots }).map((_, i) => (
        <div
          key={`empty-socket-${i}`}
          aria-hidden="true"
          className={`${tileSize} rounded-xl border border-dashed border-white/12 bg-black/22 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)] shrink-0`}
        />
      ))}
    </div>
  );
});
