import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Store, Coins, Sparkles, ArrowRight, Compass, CheckCircle2 } from 'lucide-react';
import { soundSynth } from '../audio/synth';

const KIND_BADGE = {
  RELIC: 'bg-[#ff2e5b]/15 text-[#fda4af] border-[#ff2e5b]/40',
  EXTRA_HAND: 'bg-[#22d3ee]/15 text-[#67e8f9] border-[#22d3ee]/40',
  EXTRA_DISCARD: 'bg-[#10e58a]/15 text-[#6ee7b7] border-[#10e58a]/40',
};

export function ShopModal({
  shop,
  gold,
  relicCount,
  relicLimit,
  availableMoves = [],
  mapNodes = [],
  onBuySlot,
  onMoveNode,
  onOpenMap,
  busy,
}) {
  const items = shop?.items || [];
  const nextNodes = availableMoves
    .map((id) => mapNodes.find((n) => n.id === id))
    .filter(Boolean);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      className="w-full max-w-[1040px] mx-auto panel-arcade rounded-2xl p-5 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#f5b942]/15 border border-[#f5b942]/45 flex items-center justify-center text-[#f5b942]">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#f4efe6] tracking-wide">
              Circular Queue Market
            </h2>
            <p className="text-xs text-[#8a94a8]">
              4-slot C++ CircularQueue — buying removes the slot and immediately enqueues a fresh restock at rear.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-lg bg-[#f5b942]/12 border border-[#f5b942]/35 flex items-center gap-2 font-mono-num font-bold text-[#f5b942]">
            <Coins className="w-4 h-4" />
            {gold}g
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-mono-num text-[#a6b0c4]">
            Relics {relicCount}/{relicLimit}
          </div>
        </div>
      </div>

      {/* 4 Circular Queue Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <AnimatePresence mode="popLayout">
          {items.map((item, slotIndex) => {
            const canAfford = gold >= item.cost;
            const relicsFull = item.kind === 'RELIC' && relicCount >= relicLimit;
            const disabled = busy || !shop?.isOpen || !canAfford || relicsFull;

            return (
              <motion.div
                key={`${item.id}-${slotIndex}`}
                layout
                initial={{ opacity: 0, scale: 0.94, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -10 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="rounded-xl bg-[#0a0e18]/95 border border-white/12 p-4 flex flex-col justify-between gap-3 relative"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-white/[0.06] text-[#22d3ee] border border-[#22d3ee]/25">
                      Q[{slotIndex}] {slotIndex === 0 ? 'FRONT' : slotIndex === items.length - 1 ? 'REAR' : ''}
                    </span>
                    <span
                      className={`text-[10px] font-mono-num font-semibold px-2 py-0.5 rounded border ${
                        KIND_BADGE[item.kind] || 'bg-slate-800 text-slate-300 border-slate-600'
                      }`}
                    >
                      {item.kind.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#f5b942] shrink-0" />
                    <h3 className="font-display font-bold text-base text-[#f4efe6] leading-tight">
                      {item.name}
                    </h3>
                  </div>

                  <p className="mt-2 text-xs text-[#9aa5b8] leading-relaxed min-h-[48px]">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    soundSynth.playButtonClick();
                    onBuySlot(slotIndex);
                  }}
                  className={`btn-tactile w-full h-10 rounded-lg font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                    disabled
                      ? 'bg-white/[0.05] text-slate-500 border border-white/10 cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#f5b942] to-[#f97316] text-[#090c14] hover:brightness-110 shadow-[0_4px_18px_rgba(245,185,66,0.3)]'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  {relicsFull
                    ? 'Relic Limit Full'
                    : !canAfford
                      ? `Need ${item.cost}g`
                      : `Buy · ${item.cost}g`}
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Footer: Move to Next Room or Inspect Map */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => {
            soundSynth.playButtonClick();
            onOpenMap();
          }}
          className="btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/12 text-xs font-semibold text-[#f4efe6] cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#22d3ee]" />
          View Floor Map
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#8a94a8] mr-1">Leave shop & enter:</span>
          {nextNodes.map((node) => (
            <button
              key={node.id}
              type="button"
              disabled={busy}
              onClick={() => {
                soundSynth.playButtonClick();
                onMoveNode(node.id);
              }}
              className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-display font-bold border cursor-pointer disabled:opacity-45 ${
                node.type === 'BOSS'
                  ? 'bg-[#ff2e5b]/20 text-[#fda4af] border-[#ff2e5b]/50 hover:bg-[#ff2e5b]/30'
                  : 'bg-[#22d3ee]/15 text-[#67e8f9] border-[#22d3ee]/40 hover:bg-[#22d3ee]/25'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {node.label} ({node.type})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
