import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, X, Layers } from 'lucide-react';

export function XRayDrawer({ isOpen, onClose, telemetry }) {
  const channels = [
    { key: 'expressionTrace', title: 'Expression Stacks (Infix/Postfix/Prefix)', ready: Boolean(telemetry?.expressionTrace?.available) },
    { key: 'relicList', title: 'Relic Doubly Linked List', meta: `${telemetry?.relicList?.size ?? 0} nodes` },
    { key: 'mapGraph', title: 'Dungeon Graph (BFS / DFS)', meta: `${telemetry?.mapGraph?.nodes?.length ?? 0} rooms` },
    { key: 'bossWheel', title: 'Boss Circular Linked List Wheel', meta: telemetry?.bossWheel?.active ? 'ACTIVE' : 'IDLE' },
    { key: 'priorityIntents', title: 'Boss Priority Queue Intents', meta: `${telemetry?.priorityIntents?.length ?? 0} queued` },
    { key: 'avlTree', title: 'Leaderboard AVL Tree', meta: `${telemetry?.avlTree?.size ?? 0} nodes · h=${telemetry?.avlTree?.height ?? 0}` },
    { key: 'hashTable', title: 'Poker Hand Hash Table (11 buckets)', meta: `${telemetry?.hashTable?.collisionCount ?? 0} collisions` },
    { key: 'heaps', title: 'Best / Worst Hand Max & Min Heaps', meta: `${telemetry?.maxHeap?.size ?? 0} recorded` },
    { key: 'sort', title: 'Hand Sort Telemetry (Merge / Quick)', meta: telemetry?.sort ? `${telemetry.sort.algo} (${telemetry.sort.comparisons} cmp)` : 'awaiting sort' },
    { key: 'codex', title: 'Codex Binary Search Tree', meta: telemetry?.codex ? `${telemetry.codex.mode} (${telemetry.codex.size})` : 'open codex' },
    { key: 'benchmark', title: '5-Sort Benchmark Suite', meta: telemetry?.benchmark ? `n=${telemetry.benchmark.size}` : 'Phase 4' },
  ];

  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.div
            key="xray-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]"
          />
          <motion.aside
            key="xray-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-[440px] panel-arcade border-l border-[#22d3ee]/30 flex flex-col"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#22d3ee]/15 border border-[#22d3ee]/45 flex items-center justify-center text-[#22d3ee]">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-[#f4efe6] tracking-wide">
                    DSA X-RAY DRAWER
                  </h2>
                  <p className="text-[11px] font-mono-num text-[#22d3ee]">
                    Phase 4 Visualizer Dock · Press TAB to toggle
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="btn-tactile w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="Close X-Ray Drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto slim-scroll space-y-2.5">
              <div className="rounded-xl p-3.5 bg-[#22d3ee]/[0.08] border border-[#22d3ee]/30 text-xs text-[#bae6fd] leading-relaxed">
                Live C++ telemetry stream is connected and cached. Full interactive tree, stack, hash-chain, and 5-sort benchmark visualizers mount here in Phase 4.
              </div>

              {channels.map((ch) => (
                <div
                  key={ch.key}
                  className="rounded-lg px-3.5 py-2.5 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" />
                    <span className="text-xs font-medium text-[#f4efe6] truncate">
                      {ch.title}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-num text-[#10e58a] shrink-0">
                    {ch.meta ?? (ch.ready ? 'READY' : 'IDLE')}
                  </span>
                </div>
              ))}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
