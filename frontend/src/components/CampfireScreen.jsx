import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Heart, Scissors } from 'lucide-react';
import { DeckGrid, deckSummary } from './MiniCard';
import { soundSynth } from '../audio/synth';

const MIN_DECK = 15;

export function CampfireScreen({ campfire, hp, maxHp, masterDeck = [], onRest, onPrune, busy }) {
  const [mode, setMode] = useState('choose');
  const [selectedId, setSelectedId] = useState(null);
  if (!campfire) return null;
  const summary = deckSummary(masterDeck);
  const canPrune = masterDeck.length > MIN_DECK;

  return (
    <div className="relative h-full w-full flex items-center justify-center px-4 @md:px-8 py-4 overflow-hidden">
      {/* Cozy warm campfire radial glow over the table */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 48% at 50% 48%, rgba(251, 146, 60, 0.22) 0%, rgba(245, 185, 66, 0.06) 45%, transparent 75%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 w-full max-w-[820px] max-h-full flex flex-col items-center gap-5 min-h-0"
        data-testid="campfire-screen"
      >
        {/* Campfire Flame Emblem + Title */}
        <div className="flex flex-col items-center gap-2 shrink-0">
          <div className="w-14 h-14 rounded-2xl bg-[#381908]/95 border-2 border-[#fb923c] border-b-[4px] border-b-[#7c2d12] flex items-center justify-center text-[#fdba74] shadow-[0_0_32px_rgba(251,146,60,0.45)]">
            <Flame className="w-7 h-7" />
          </div>
          <h2
            className="font-display text-3xl font-bold text-[#f6f1e7] tracking-wider"
            style={{ textShadow: '0 4px 16px rgba(0,0,0,0.85)' }}
          >
            CAMPFIRE
          </h2>
          <span className="px-3 py-1 rounded-full bg-[#052e16]/90 border border-[#10e58a]/50 font-mono-num text-xs font-bold text-[#6ee7b7] inline-flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 fill-current/30" />
            {hp} / {maxHp} HP
          </span>
        </div>

        {mode === 'choose' ? (
          <div className="w-full max-w-[660px] grid grid-cols-1 @sm:grid-cols-2 gap-4">
            <motion.button
              type="button"
              disabled={busy}
              whileHover={busy ? undefined : { y: -4, scale: 1.02 }}
              whileTap={busy ? undefined : { scale: 0.98 }}
              onClick={() => {
                soundSynth.playButtonClick();
                onRest();
              }}
              className="text-left rounded-2xl p-6 bg-gradient-to-b from-[#0b2419] to-[#06140e] border-2 border-[#10e58a]/65 border-b-[5px] border-b-[#032417] hover:border-[#10e58a] flex flex-col gap-2.5 shadow-[0_14px_30px_rgba(0,0,0,0.65)] cursor-pointer disabled:opacity-40"
            >
              <div className="flex items-center justify-between">
                <Heart className="w-7 h-7 text-[#10e58a] fill-[#10e58a]/25" />
                <span className="font-mono-num text-lg font-bold text-[#6ee7b7]">
                  +{campfire.healAmount} HP
                </span>
              </div>
              <h3 className="font-display font-bold text-xl text-[#f6f1e7]">Rest</h3>
              <p className="text-xs text-[#9fb8aa]">Restore 30% max HP</p>
            </motion.button>

            <motion.button
              type="button"
              disabled={busy || !canPrune}
              whileHover={busy || !canPrune ? undefined : { y: -4, scale: 1.02 }}
              whileTap={busy || !canPrune ? undefined : { scale: 0.98 }}
              onClick={() => {
                soundSynth.playButtonClick();
                setMode('prune');
              }}
              className="text-left rounded-2xl p-6 bg-gradient-to-b from-[#281409] to-[#140a05] border-2 border-[#fb923c]/65 border-b-[5px] border-b-[#431407] hover:border-[#fb923c] flex flex-col gap-2.5 shadow-[0_14px_30px_rgba(0,0,0,0.65)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className="flex items-center justify-between">
                <Scissors className="w-7 h-7 text-[#fb923c]" />
                <span className="font-mono-num text-xs font-bold text-[#fdba74]">
                  {summary.total} cards
                </span>
              </div>
              <h3 className="font-display font-bold text-xl text-[#f6f1e7]">Prune</h3>
              <p className="text-xs text-[#c7a994]">
                {canPrune
                  ? summary.glitch > 0
                    ? `Remove 1 card (${summary.glitch} Glitch in deck)`
                    : 'Remove 1 card permanently'
                  : `Minimum ${MIN_DECK} cards reached`}
              </p>
            </motion.button>
          </div>
        ) : (
          <div className="w-full panel-arcade rounded-2xl p-4 flex flex-col gap-3 min-h-0 flex-1">
            <div className="flex-1 min-h-0 overflow-y-auto slim-scroll rounded-xl bg-[#060911]/80 border border-white/10 p-3">
              <DeckGrid cards={masterDeck} selectedId={selectedId} onSelect={setSelectedId} />
            </div>
            <div className="flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setMode('choose');
                }}
                className="btn-chunky btn-slate-chip h-10 px-4 rounded-xl text-xs font-display font-bold text-[#f6f1e7] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || selectedId === null}
                onClick={() => {
                  soundSynth.playButtonClick();
                  onPrune(selectedId);
                }}
                className="btn-chunky btn-strike h-10 px-5 rounded-xl text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Scissors className="w-4 h-4" />
                {selectedId === null ? 'Select a card' : 'Prune Card'}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
