import React, { memo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, X, Layers, Link2, GitFork, Network, Gauge } from 'lucide-react';
import { ExpressionStackTab } from './xray/ExpressionStackTab';
import { LinkedStructuresTab } from './xray/LinkedStructuresTab';
import { TreesHeapsTab } from './xray/TreesHeapsTab';
import { GraphHashTab } from './xray/GraphHashTab';
import { SortLabTab } from './xray/SortLabTab';
import { soundSynth } from '../audio/synth';

const TABS = [
  { id: 'stack', label: 'Stack', icon: Layers },
  { id: 'linked', label: 'Linked', icon: Link2 },
  { id: 'trees', label: 'Trees', icon: GitFork },
  { id: 'graph', label: 'Graph & Hash', icon: Network },
  { id: 'sort', label: 'Sort Lab', icon: Gauge },
];

export const XRayDrawer = memo(function XRayDrawer({
  isOpen,
  onClose,
  telemetry,
  deckCount,
  discardCount,
  discardTop,
  onSaveLeaderboard,
  onRunBenchmark,
  busy,
  benchmarkLoading,
}) {
  const [activeTab, setActiveTab] = useState('stack');

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.aside
          key="xray-panel"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
          aria-label="DSA X-Ray Viva Inspector"
          className="fixed top-12 right-0 bottom-0 z-40 w-[46vw] min-w-[500px] max-w-[820px] bg-[#090d17]/92 backdrop-blur-xl border-l border-[#22d3ee]/40 shadow-[-16px_0_48px_rgba(0,0,0,0.72)] flex flex-col"
        >
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#22d3ee]/16 border border-[#22d3ee]/50 flex items-center justify-center text-[#22d3ee] shrink-0">
                <Cpu className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm text-[#f4efe6] tracking-wide truncate">
                  DSA X-RAY VIVA INSPECTOR
                </h2>
                <p className="text-[11px] font-mono-num text-[#67e8f9] truncate">
                  Live C++17 Telemetry · Game stays playable on the left
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="btn-tactile w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
              aria-label="Close X-Ray Drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 5-Tab Navigation Bar */}
          <div
            role="tablist"
            aria-label="DSA telemetry sections"
            className="px-3 py-2 border-b border-white/10 bg-[#060911]/75 flex items-center gap-1 shrink-0"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => {
                    soundSynth.playButtonClick();
                    setActiveTab(tab.id);
                  }}
                  className={`relative flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active ? 'text-[#060911]' : 'text-[#94a3b8] hover:text-[#f4efe6]'
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="xray-active-tab"
                      className="absolute inset-0 rounded-lg bg-[#22d3ee] shadow-[0_0_16px_rgba(34,211,238,0.4)]"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    />
                  ) : null}
                  <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                  <span className="relative z-10 truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Tab Content */}
          <div className="flex-1 min-h-0 overflow-y-auto slim-scroll p-4">
            {activeTab === 'stack' ? (
              <ExpressionStackTab expressionTrace={telemetry?.expressionTrace} />
            ) : null}

            {activeTab === 'linked' ? (
              <LinkedStructuresTab
                relicList={telemetry?.relicList}
                bossWheel={telemetry?.bossWheel}
                deckCount={deckCount}
                discardCount={discardCount}
                discardTop={discardTop}
              />
            ) : null}

            {activeTab === 'trees' ? (
              <TreesHeapsTab
                avlTree={telemetry?.avlTree}
                maxHeap={telemetry?.maxHeap}
                minHeap={telemetry?.minHeap}
                onSaveLeaderboard={onSaveLeaderboard}
                busy={busy}
              />
            ) : null}

            {activeTab === 'graph' ? (
              <GraphHashTab
                mapGraph={telemetry?.mapGraph}
                hashTable={telemetry?.hashTable}
              />
            ) : null}

            {activeTab === 'sort' ? (
              <SortLabTab
                benchmark={telemetry?.benchmark}
                lastHandSort={telemetry?.sort}
                onRunBenchmark={onRunBenchmark}
                loading={benchmarkLoading}
              />
            ) : null}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
});
