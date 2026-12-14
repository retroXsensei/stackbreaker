import React, { memo, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Cpu, X, Layers, Link2, GitFork, Network, Gauge } from 'lucide-react';
import { ExpressionStackTab } from './xray/ExpressionStackTab';
import { LinkedStructuresTab } from './xray/LinkedStructuresTab';
import { TreesHeapsTab } from './xray/TreesHeapsTab';
import { GraphHashTab } from './xray/GraphHashTab';
import { SortLabTab } from './xray/SortLabTab';
import { soundSynth } from '../audio/synth';

const TABS = [
  { id: 'stack', label: 'Stack', shortLabel: 'Stack', icon: Layers },
  { id: 'linked', label: 'Linked', shortLabel: 'Linked', icon: Link2 },
  { id: 'trees', label: 'Trees', shortLabel: 'Trees', icon: GitFork },
  { id: 'graph', label: 'Graph & Hash', shortLabel: 'Graph', icon: Network },
  { id: 'sort', label: 'Sort Lab', shortLabel: 'Sort', icon: Gauge },
];

export const XRayDrawer = memo(function XRayDrawer({
  onClose,
  telemetry,
  deckCount,
  discardCount,
  discardTop,
  holdStack,
  holdLimit,
  masterDeck,
  onSaveLeaderboard,
  onRunBenchmark,
  busy,
  benchmarkLoading,
  requestedTab = null,
}) {
  const [activeTab, setActiveTab] = useState('stack');

  useEffect(() => {
    if (requestedTab?.tab) {
      setActiveTab(requestedTab.tab);
    }
  }, [requestedTab]);

  return (
    <aside
      aria-label="DSA X-Ray Viva Inspector"
      className="h-full w-full @container bg-[#090d17]/94 backdrop-blur-xl border-l border-[#22d3ee]/35 shadow-[-12px_0_36px_rgba(0,0,0,0.58)] flex flex-col overflow-hidden"
    >
      {/* Drawer Header */}
      <div className="h-12 px-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#070a12]/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#22d3ee]/16 border border-[#22d3ee]/50 flex items-center justify-center text-[#22d3ee] shrink-0">
            <Cpu className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-xs sm:text-sm text-[#f4efe6] tracking-wide truncate leading-tight">
              DSA X-RAY VIVA INSPECTOR
            </h2>
            <p className="text-[10px] font-mono-num text-[#67e8f9] truncate leading-tight">
              Live C++17 Telemetry · Drag divider to resize
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-tactile w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          aria-label="Close X-Ray Drawer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 5-Tab Navigation Bar */}
      <div
        role="tablist"
        aria-label="DSA telemetry sections"
        className="px-2.5 py-2 border-b border-white/10 bg-[#060911]/80 flex items-center gap-1 shrink-0"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              title={tab.label}
              type="button"
              onClick={() => {
                soundSynth.playButtonClick();
                setActiveTab(tab.id);
              }}
              className={`relative flex-auto min-w-0 py-1.5 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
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
              <span className="relative z-10 truncate hidden @[440px]:inline">{tab.label}</span>
              <span className="relative z-10 truncate @[440px]:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto slim-scroll p-3.5">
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
            holdStack={holdStack}
            holdLimit={holdLimit}
            masterDeck={masterDeck}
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
    </aside>
  );
});
