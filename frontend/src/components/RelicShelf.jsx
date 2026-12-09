import React, { memo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, GripHorizontal, Sparkles } from 'lucide-react';
import { getRelicOperatorBadge, getEventPillText } from '../utils/format';
import { soundSynth } from '../audio/synth';

const BADGE_TONES = {
  chips: 'bg-[#22d3ee]/18 text-[#67e8f9] border-[#22d3ee]/45',
  xmult: 'bg-[#ff2e5b]/22 text-[#fda4af] border-[#ff2e5b]/60 shadow-[0_0_12px_rgba(255,46,91,0.3)]',
  mult: 'bg-[#fb7185]/18 text-[#fecdd3] border-[#fb7185]/45',
  gold: 'bg-[#f5b942]/18 text-[#fde68a] border-[#f5b942]/45',
  emerald: 'bg-[#10e58a]/18 text-[#6ee7b7] border-[#10e58a]/45',
  neutral: 'bg-white/10 text-slate-200 border-white/20',
};

export const RelicShelf = memo(function RelicShelf({
  relics = [],
  relicLimit = 6,
  activeRelicEvent = null,
  onSwapRelics,
  disabled = false,
}) {
  const slotRefs = useRef([]);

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

  return (
    <div className="w-full panel-arcade rounded-xl px-3.5 py-2.5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#f5b942]" />
          <span className="font-display font-bold text-xs tracking-wider text-[#f4efe6]">
            RELIC CHAIN (DOUBLY LINKED LIST)
          </span>
          <span className="text-[11px] font-mono-num text-[#8a94a8] hidden sm:inline">
            Evaluates Left → Right · Drag or use &lt; &gt; to reorder math
          </span>
        </div>
        <span className="text-[11px] font-mono-num text-[#f5b942]">
          {relics.length}/{relicLimit} SLOTS
        </span>
      </div>

      <div className="flex items-center gap-2 overflow-visible">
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

          return (
            <React.Fragment key={relic.id}>
              <div
                ref={(el) => {
                  slotRefs.current[idx] = el;
                }}
                className="relative flex-1 min-w-0 max-w-[210px]"
              >
                {/* Floating Event Delta Badge */}
                <AnimatePresence>
                  {isTriggered ? (
                    <motion.div
                      key={`relic-pop-${activeRelicEvent.seq}`}
                      initial={{ opacity: 0, y: 6, scale: 0.85 }}
                      animate={{ opacity: 1, y: -26, scale: 1.05 }}
                      exit={{ opacity: 0, y: -38, scale: 0.9 }}
                      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                      className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-mono-num font-bold border shadow-lg ${
                        isIdleBeat
                          ? 'bg-slate-900/95 text-slate-400 border-slate-600'
                          : isMultBeat
                            ? 'bg-[#ff2e5b] text-white border-[#fecdd3] shadow-[0_0_18px_rgba(255,46,91,0.75)]'
                            : 'bg-[#22d3ee] text-[#070a12] border-white/70 shadow-[0_0_16px_rgba(34,211,238,0.65)]'
                      }`}
                    >
                      {getEventPillText(activeRelicEvent)}
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                <motion.div
                  layout
                  drag={disabled || relics.length < 2 ? false : 'x'}
                  dragSnapToOrigin
                  dragElastic={0.18}
                  whileDrag={{
                    scale: 1.06,
                    zIndex: 40,
                    cursor: 'grabbing',
                    boxShadow: '0 14px 32px rgba(0,0,0,0.65)',
                  }}
                  onDragEnd={(_, info) => handleDragEnd(idx, info)}
                  animate={
                    isTriggered
                      ? isIdleBeat
                        ? { scale: 0.96, y: 0 }
                        : { scale: 1.09, y: -6 }
                      : { scale: 1, y: 0 }
                  }
                  transition={{
                    layout: { type: 'spring', stiffness: 420, damping: 30 },
                    scale: { type: 'spring', stiffness: 460, damping: 24 },
                    y: { type: 'spring', stiffness: 460, damping: 24 },
                  }}
                  title={relic.description}
                  className={`group rounded-lg px-2.5 py-2 border select-none flex flex-col justify-between gap-1.5 ${
                    disabled ? 'cursor-default' : 'cursor-grab'
                  } ${
                    isTriggered && !isIdleBeat
                      ? isMultBeat
                        ? 'bg-[#2d0c19] border-[#ff2e5b] shadow-[0_0_24px_rgba(255,46,91,0.5)]'
                        : 'bg-[#0c2330] border-[#22d3ee] shadow-[0_0_20px_rgba(34,211,238,0.45)]'
                      : 'bg-[#0b0f1a]/95 border-white/12 hover:border-[#f5b942]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-num text-[#8a94a8] flex items-center gap-1">
                      <GripHorizontal className="w-3 h-3 opacity-60" />
                      #{idx + 1}
                    </span>
                    <span
                      className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded border ${
                        BADGE_TONES[opBadge.tone] || BADGE_TONES.neutral
                      }`}
                    >
                      {opBadge.text}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <div className="font-display font-bold text-xs text-[#f4efe6] truncate">
                      {relic.name}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={disabled || idx === 0}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          soundSynth.playRelicSwap();
                          onSwapRelics(idx, idx - 1);
                        }}
                        className="btn-tactile w-5 h-5 rounded bg-white/[0.06] hover:bg-white/[0.16] disabled:opacity-25 flex items-center justify-center text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`Move ${relic.name} left`}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={disabled || idx === relics.length - 1}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          soundSynth.playRelicSwap();
                          onSwapRelics(idx, idx + 1);
                        }}
                        className="btn-tactile w-5 h-5 rounded bg-white/[0.06] hover:bg-white/[0.16] disabled:opacity-25 flex items-center justify-center text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`Move ${relic.name} right`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>

              {idx < relics.length - 1 ? (
                <span className="text-[11px] font-mono-num text-[#f5b942]/60 select-none shrink-0">
                  ⇄
                </span>
              ) : null}
            </React.Fragment>
          );
        })}

        {Array.from({ length: emptySlots }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="flex-1 min-w-[72px] max-w-[140px] h-[60px] rounded-lg border border-dashed border-white/10 bg-white/[0.015] flex items-center justify-center text-[10px] font-mono-num text-slate-600 select-none"
          >
            OPEN
          </div>
        ))}
      </div>
    </div>
  );
});
