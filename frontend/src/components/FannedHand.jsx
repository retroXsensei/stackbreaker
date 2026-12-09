import React, { memo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ArrowUpDown, Flame, Trash2, Layers } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { soundSynth } from '../audio/synth';

function matchesBossDebuff(card, activeDebuff) {
  if (!activeDebuff) return false;
  if (activeDebuff.suit && card.suit === activeDebuff.suit) return true;
  if (activeDebuff.faces && card.rank >= 11 && card.rank <= 13) return true;
  return false;
}

export const FannedHand = memo(function FannedHand({
  hand = [],
  selectedIndices = [],
  activeDebuff = null,
  activeCardEvent = null,
  discardsLeft = 0,
  handsLeft = 0,
  isAnimating = false,
  onToggleCard,
  onSort,
  onPlayHand,
  onDiscardHand,
  onClearSelection,
}) {
  const selectedCount = selectedIndices.length;

  return (
    <div className="w-full flex flex-col items-center gap-3">
      {/* Fanned Cards Arc */}
      <div className="w-full flex items-end justify-center pt-7 pb-3 min-h-[172px] xl:min-h-[196px]">
        <AnimatePresence mode="popLayout">
          {hand.map((card, idx) => {
            const selPos = selectedIndices.indexOf(idx);
            const isSelected = selPos !== -1;
            return (
              <PlayingCard
                key={card.id}
                card={card}
                index={idx}
                total={hand.length}
                isSelected={isSelected}
                selectionOrder={selPos + 1}
                isDebuffedHint={matchesBossDebuff(card, activeDebuff)}
                activeEvent={activeCardEvent}
                disabled={isAnimating}
                onToggle={(i) => {
                  if (isAnimating) return;
                  if (!isSelected && selectedCount >= 5) return;
                  soundSynth.playCardClick(!isSelected);
                  onToggleCard(i);
                }}
              />
            );
          })}
        </AnimatePresence>
      </div>

      {/* Tactical Action Dock */}
      <div className="w-full max-w-[920px] panel-arcade rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: C++ Sorting Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isAnimating || hand.length < 2}
            onClick={() => {
              soundSynth.playSortWhoosh();
              onSort('rank', 'merge');
            }}
            className="btn-tactile h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.13] border border-white/12 text-xs font-semibold text-[#f4efe6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#22d3ee]" />
            Sort Rank <span className="font-mono-num text-[10px] text-[#22d3ee]">(Merge)</span>
          </button>

          <button
            type="button"
            disabled={isAnimating || hand.length < 2}
            onClick={() => {
              soundSynth.playSortWhoosh();
              onSort('suit', 'quick');
            }}
            className="btn-tactile h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.13] border border-white/12 text-xs font-semibold text-[#f4efe6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Layers className="w-3.5 h-3.5 text-[#f5b942]" />
            Sort Suit <span className="font-mono-num text-[10px] text-[#f5b942]">(Quick)</span>
          </button>

          {selectedCount > 0 ? (
            <button
              type="button"
              disabled={isAnimating}
              onClick={() => {
                soundSynth.playCardClick(false);
                onClearSelection();
              }}
              className="btn-tactile h-9 px-2.5 rounded-lg text-xs text-[#8a94a8] hover:text-[#f4efe6] cursor-pointer"
            >
              Clear ({selectedCount})
            </button>
          ) : null}
        </div>

        {/* Right: Play & Discard Primary Actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={isAnimating || selectedCount === 0 || discardsLeft <= 0}
            onClick={() => {
              soundSynth.playButtonClick();
              onDiscardHand();
            }}
            className="btn-tactile h-10 px-4 rounded-xl bg-[#ff2e5b]/16 hover:bg-[#ff2e5b]/26 border border-[#ff2e5b]/50 text-[#fda4af] font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" />
            Discard ({selectedCount}/5)
          </button>

          <button
            type="button"
            disabled={isAnimating || selectedCount === 0 || selectedCount > 5 || handsLeft <= 0}
            onClick={() => {
              soundSynth.playButtonClick();
              onPlayHand();
            }}
            className="btn-tactile h-10 px-6 rounded-xl bg-gradient-to-r from-[#22d3ee] via-[#06b6d4] to-[#10e58a] text-[#060911] font-display font-bold text-sm tracking-wide inline-flex items-center gap-2 shadow-[0_6px_22px_rgba(34,211,238,0.35)] hover:brightness-110 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Flame className="w-4 h-4 fill-current" />
            {isAnimating ? 'Resolving Stack...' : `Play Hand (${selectedCount}/5)`}
          </button>
        </div>
      </div>
    </div>
  );
});
