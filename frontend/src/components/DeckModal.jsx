import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, X } from 'lucide-react';
import { DeckGrid, deckSummary } from './MiniCard';

export function DeckModal({ isOpen, masterDeck = [], onClose }) {
  const summary = deckSummary(masterDeck);
  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="absolute inset-0 z-40 bg-[#05070d]/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Persistent deck"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[880px] max-h-full panel-arcade rounded-2xl p-5 flex flex-col gap-3 min-h-0"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-3">
                <Layers className="w-5 h-5 text-[#22d3ee]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f6f1e7]">Deck</h2>
                  <p className="text-xs text-[#9aa8bf] font-mono-num">
                    {summary.total} cards · {summary.enhanced} enhanced · {summary.glitch} glitch
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close deck view"
                className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto slim-scroll">
              <DeckGrid cards={masterDeck} />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
