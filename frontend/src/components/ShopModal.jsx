import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Store, Coins, Sparkles, ArrowRight, Compass, Scissors } from 'lucide-react';
import { soundSynth } from '../audio/synth';
import { MiniCard, DeckGrid } from './MiniCard';

const KIND_ACCENT = {
  RELIC: 'border-[#ff2e5b]/50 hover:border-[#ff2e5b]',
  EXTRA_HAND: 'border-[#22d3ee]/45 hover:border-[#22d3ee]',
  EXTRA_DISCARD: 'border-[#10e58a]/45 hover:border-[#10e58a]',
  CARD: 'border-[#a855f7]/45 hover:border-[#c084fc]',
  HEAL_POTION: 'border-[#10e58a]/45 hover:border-[#10e58a]',
};

const KIND_TAG = {
  RELIC: 'bg-[#380b18] text-[#fda4af] border-[#ff2e5b]/50',
  EXTRA_HAND: 'bg-[#082c42] text-[#7dd3fc] border-[#22d3ee]/50',
  EXTRA_DISCARD: 'bg-[#052e16] text-[#6ee7b7] border-[#10e58a]/50',
  CARD: 'bg-[#241038] text-[#e9d5ff] border-[#a855f7]/50',
  HEAL_POTION: 'bg-[#052e16] text-[#6ee7b7] border-[#10e58a]/50',
};

const MIN_DECK = 15;

export function ShopModal({
  shop,
  gold,
  relicCount,
  relicLimit,
  handLimit = 8,
  maxHandLimit = 10,
  availableMoves = [],
  mapNodes = [],
  onBuySlot,
  onMoveNode,
  onOpenMap,
  masterDeck = [],
  onPrune,
  busy,
}) {
  const [pruneOpen, setPruneOpen] = useState(false);
  const [pruneId, setPruneId] = useState(null);
  const pruneCost = shop?.pruneCost ?? 5;
  const canPrune = masterDeck.length > MIN_DECK && gold >= pruneCost;
  const items = shop?.items || [];

  useEffect(() => {
    if (!canPrune && pruneOpen) {
      setPruneOpen(false);
      setPruneId(null);
    }
  }, [canPrune, pruneOpen]);

  const nextNodes = availableMoves
    .map((id) => mapNodes.find((n) => n.id === id))
    .filter(Boolean);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      className="w-full max-w-[1040px] mx-auto flex flex-col gap-4"
    >
      {/* Open Market Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#332208]/95 border-2 border-[#f5b942] border-b-[4px] border-b-[#78350f] flex items-center justify-center text-[#fde68a]">
            <Store className="w-5 h-5" />
          </div>
          <h2
            className="font-display text-2xl font-bold text-[#f6f1e7] tracking-wide"
            style={{ textShadow: '0 3px 14px rgba(0,0,0,0.75)' }}
          >
            MARKET
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-[#2a1c06]/95 border border-[#f5b942]/60 font-mono-num font-bold text-sm text-[#fde68a] inline-flex items-center gap-1.5 shadow">
            <Coins className="w-4 h-4 text-[#f5b942]" />
            {gold}g
          </span>
          <span className="px-2.5 py-1.5 rounded-xl bg-[#0d1220]/90 border border-white/14 font-mono-num text-xs font-bold text-[#cbd5e1]">
            Hand {handLimit}/{maxHandLimit}
          </span>
          <button
            type="button"
            disabled={busy || !canPrune}
            onClick={() => {
              soundSynth.playButtonClick();
              setPruneOpen((v) => !v);
              setPruneId(null);
            }}
            title={`Remove 1 card from deck (min ${MIN_DECK})`}
            className="btn-chunky h-9 px-3 rounded-xl bg-[#2c1509] hover:bg-[#3f1d0c] border border-[#fb923c]/60 border-b-[3px] border-b-[#1a0b04] text-xs font-display font-bold text-[#fdba74] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Scissors className="w-3.5 h-3.5" />
            {pruneOpen ? 'Close Prune' : `Prune · ${pruneCost}g`}
          </button>
        </div>
      </div>

      {/* Expandable Card Removal Drawer */}
      <AnimatePresence>
        {pruneOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="panel-arcade rounded-2xl p-3.5 flex flex-col gap-3"
          >
            <div className="max-h-[168px] overflow-y-auto slim-scroll">
              <DeckGrid cards={masterDeck} size="sm" selectedId={pruneId} onSelect={setPruneId} />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy || pruneId === null || !canPrune}
                onClick={async () => {
                  soundSynth.playButtonClick();
                  const res = await onPrune(pruneId);
                  if (res) {
                    setPruneOpen(false);
                    setPruneId(null);
                  }
                }}
                className="btn-chunky btn-strike h-9 px-4 rounded-xl text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Scissors className="w-3.5 h-3.5" />
                {pruneId === null ? 'Pick a card' : `Remove · ${pruneCost}g`}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* 4 Collectible Shop Stalls */}
      <div className="grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-4 gap-3.5">
        <AnimatePresence mode="popLayout">
          {items.map((item, slotIndex) => {
            const canAfford = gold >= item.cost;
            const relicsFull = item.kind === 'RELIC' && relicCount >= relicLimit;
            const handCapped = item.kind === 'EXTRA_HAND' && handLimit >= maxHandLimit;
            const disabled = busy || !shop?.isOpen || !canAfford || relicsFull || handCapped;

            return (
              <motion.div
                key={`${item.id}-${slotIndex}`}
                layout
                initial={{ opacity: 0, scale: 0.94, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -10 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className={`rounded-2xl bg-[#0b101e]/95 border-2 border-b-[4px] border-b-black p-4 flex flex-col justify-between gap-3.5 shadow-[0_12px_28px_rgba(0,0,0,0.6)] transition-colors ${
                  KIND_ACCENT[item.kind] || 'border-white/15'
                }`}
              >
                <div className="flex flex-col gap-2.5">
                  <span
                    className={`self-start text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-md border ${
                      KIND_TAG[item.kind] || 'bg-slate-800 text-slate-300 border-slate-600'
                    }`}
                  >
                    {item.kind.replace('_', ' ')}
                  </span>

                  <div className="flex items-center gap-2.5">
                    {item.kind === 'CARD' && item.card ? (
                      <MiniCard card={item.card} size="sm" />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#f5b942]/12 border border-[#f5b942]/45 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5 text-[#f5b942]" />
                      </div>
                    )}
                    <h3 className="font-display font-bold text-base text-[#f6f1e7] leading-tight">
                      {item.name}
                    </h3>
                  </div>

                  <p className="text-xs text-[#a6b5cc] leading-snug min-h-[42px]">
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
                  className={`btn-chunky w-full h-11 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                    disabled
                      ? 'bg-white/[0.04] text-slate-500 border border-white/10 border-b-[3px] border-b-black cursor-not-allowed'
                      : 'btn-gold text-[#0a0804]'
                  }`}
                >
                  <Coins className="w-4 h-4" />
                  {relicsFull
                    ? 'Relics Full'
                    : handCapped
                      ? 'Hand Size Maxed'
                      : !canAfford
                        ? `${item.cost}g`
                        : `BUY · ${item.cost}g`}
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            soundSynth.playButtonClick();
            onOpenMap();
          }}
          className="btn-chunky btn-slate-chip h-10 px-4 rounded-xl text-xs font-display font-bold text-[#f6f1e7] inline-flex items-center gap-2 cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#22d3ee]" />
          Floor Map
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {nextNodes.map((node) => (
            <button
              key={node.id}
              type="button"
              disabled={busy}
              onClick={() => {
                soundSynth.playMapEnter(node.type);
                onMoveNode(node.id);
              }}
              className={`btn-chunky h-10 px-4 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                node.type === 'BOSS'
                  ? 'btn-strike text-white'
                  : 'btn-guard text-white'
              }`}
            >
              <span>{node.label}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
