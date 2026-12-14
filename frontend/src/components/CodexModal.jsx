import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, X, ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';
import { soundSynth } from '../audio/synth';

const MODES = [
  { id: 'inorder', label: 'In-Order (Sorted Cost)' },
  { id: 'preorder', label: 'Pre-Order (Root First)' },
  { id: 'postorder', label: 'Post-Order (Leaves First)' },
];

export function CodexModal({ isOpen, codex, loading, onTraverse, onClose }) {
  const [mode, setMode] = useState('inorder');

  useEffect(() => {
    if (isOpen) {
      onTraverse(mode);
    }
  }, [isOpen, mode, onTraverse]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="codex-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="absolute inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Relic and Item Codex"
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[920px] max-h-[82vh] panel-arcade rounded-2xl flex flex-col overflow-hidden @container"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#22d3ee]/15 border border-[#22d3ee]/40 flex items-center justify-center text-[#22d3ee]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f4efe6]">
                    Relic & Item Codex (Binary Search Tree)
                  </h2>
                  <p className="text-xs text-[#8a94a8]">
                    Live C++ BST traversal by item cost · {codex?.size ?? 0} catalog nodes
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="btn-tactile w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="Close Codex"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Tabs + Min/Max Highlights */}
            <div className="px-5 py-3 bg-white/[0.02] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-[#070a12] p-1 rounded-xl border border-white/10">
                {MODES.map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playButtonClick();
                        setMode(m.id);
                      }}
                      className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        active ? 'text-[#080b12]' : 'text-[#9aa5b8] hover:text-[#f4efe6]'
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="codex-mode-pill"
                          className="absolute inset-0 rounded-lg bg-[#22d3ee]"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        />
                      ) : null}
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {codex?.minCost && codex?.maxCost ? (
                <div className="flex items-center gap-2 text-xs font-mono-num">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#10e58a]/12 text-[#10e58a] border border-[#10e58a]/35">
                    <ArrowDownWideNarrow className="w-3.5 h-3.5" />
                    MIN: {codex.minCost.name} ({codex.minCost.cost}g)
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ff2e5b]/15 text-[#fda4af] border border-[#ff2e5b]/40">
                    <ArrowUpWideNarrow className="w-3.5 h-3.5" />
                    MAX: {codex.maxCost.name} ({codex.maxCost.cost}g)
                  </span>
                </div>
              ) : null}
            </div>

            {/* Traversed Entries Grid */}
            <div className="p-5 overflow-y-auto slim-scroll grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-3 gap-3">
              {loading && !codex ? (
                <div className="col-span-full py-12 text-center text-sm text-slate-400">
                  Traversing C++ BST...
                </div>
              ) : (
                (codex?.entries || []).map((entry, idx) => {
                  const isMin = codex?.minCost && entry.id === codex.minCost.id;
                  const isMax = codex?.maxCost && entry.id === codex.maxCost.id;
                  return (
                    <div
                      key={`${mode}-${entry.id}`}
                      className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2 ${
                        isMin
                          ? 'bg-[#10e58a]/[0.08] border-[#10e58a]/45'
                          : isMax
                            ? 'bg-[#ff2e5b]/[0.09] border-[#ff2e5b]/45'
                            : 'bg-[#0a0e18]/90 border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[11px] font-mono-num text-[#8a94a8]">
                            #{idx + 1} · {entry.kind}
                          </span>
                          <span className="text-xs font-mono-num font-bold text-[#f5b942]">
                            {entry.cost}g
                          </span>
                        </div>
                        <div className="font-display font-bold text-sm text-[#f4efe6]">
                          {entry.name}
                        </div>
                        <p className="mt-1 text-xs text-[#9aa5b8] leading-snug">
                          {entry.description}
                        </p>
                      </div>

                      {isMin || isMax ? (
                        <div className="pt-1.5">
                          <span
                            className={`inline-block text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                              isMin
                                ? 'bg-[#10e58a]/20 text-[#10e58a]'
                                : 'bg-[#ff2e5b]/20 text-[#fda4af]'
                            }`}
                          >
                            {isMin ? 'BST MIN-COST NODE' : 'BST MAX-COST NODE'}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
