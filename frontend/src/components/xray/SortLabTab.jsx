import React, { memo, useState } from 'react';
import { motion } from 'framer-motion';
import { Gauge, Play, CheckCircle2 } from 'lucide-react';

const SIZES = [500, 2000, 5000, 10000];

const ALGO_META = {
  bubble: { label: 'Bubble Sort', complexity: 'O(n²)', color: '#ff2e5b', fast: false },
  selection: { label: 'Selection Sort', complexity: 'O(n²)', color: '#f97316', fast: false },
  insertion: { label: 'Insertion Sort', complexity: 'O(n²)', color: '#f5b942', fast: false },
  merge: { label: 'Merge Sort', complexity: 'O(n log n)', color: '#22d3ee', fast: true },
  quick: { label: 'Quick Sort', complexity: 'O(n log n)', color: '#10e58a', fast: true },
};

export const SortLabTab = memo(function SortLabTab({
  benchmark,
  lastHandSort,
  onRunBenchmark,
  loading,
}) {
  const [size, setSize] = useState(2000);
  const results = benchmark?.results || [];
  const maxDuration = Math.max(
    0.001,
    ...results.map((r) => Number(r.durationMs) || 0)
  );

  return (
    <div className="space-y-3.5">
      {/* Benchmark Controls */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-[#22d3ee]" />
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              Sorting.h Live C++ Benchmark
            </span>
          </div>
          <span className="font-mono-num text-[11px] text-[#94a3b8]">Cap: 10,000 items</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {SIZES.map((n) => {
              const active = size === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSize(n)}
                  className={`btn-tactile px-2.5 py-1.5 rounded-lg font-mono-num text-xs font-bold border cursor-pointer ${
                    active
                      ? 'bg-[#22d3ee] text-[#060911] border-[#22d3ee]'
                      : 'bg-white/[0.05] text-[#cbd5e1] border-white/12 hover:bg-white/[0.11]'
                  }`}
                >
                  {n.toLocaleString()}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => onRunBenchmark(size)}
            className="btn-tactile h-9 px-4 rounded-lg bg-gradient-to-r from-[#22d3ee] to-[#10e58a] text-[#060911] font-display font-bold text-xs inline-flex items-center gap-1.5 shadow-[0_4px_16px_rgba(34,211,238,0.3)] cursor-pointer disabled:opacity-45"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {loading ? 'Benchmarking...' : 'Run Benchmark'}
          </button>
        </div>
      </div>

      {/* Animated Comparison Bars */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-display font-bold text-xs text-[#f4efe6]">
            O(n²) vs O(n log n) Timing & Operations
          </span>
          {benchmark ? (
            <span className="font-mono-num text-[11px] text-[#10e58a]">
              n = {benchmark.size.toLocaleString()}
            </span>
          ) : null}
        </div>

        {results.length === 0 ? (
          <div className="py-10 text-center text-xs font-mono-num text-[#94a3b8]">
            Pick an array size above and click Run Benchmark to time all 5 C++ sorts live.
          </div>
        ) : (
          <div className="space-y-3">
            {results.map((r) => {
              const meta = ALGO_META[r.algo] || {
                label: r.algo,
                complexity: '',
                color: '#22d3ee',
              };
              const pct = Math.max(
                4,
                Math.min(100, ((Number(r.durationMs) || 0) / maxDuration) * 100)
              );

              return (
                <div key={r.algo} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-[#f4efe6]">
                        {meta.label}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold"
                        style={{
                          backgroundColor: `${meta.color}20`,
                          color: meta.color,
                        }}
                      >
                        {meta.complexity}
                      </span>
                      {r.sorted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10e58a]" />
                      ) : null}
                    </div>
                    <span className="font-mono-num font-bold text-[#f4efe6]">
                      {Number(r.durationMs).toFixed(2)} ms
                    </span>
                  </div>

                  <div className="h-3 rounded-full bg-[#050810] border border-white/10 overflow-hidden p-0.5">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: meta.color,
                        boxShadow: `0 0 12px ${meta.color}70`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between font-mono-num text-[10.5px] text-[#94a3b8]">
                    <span>Comparisons: {r.comparisons.toLocaleString()}</span>
                    <span>Swaps: {r.swaps.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Latest In-Combat Hand Sort Telemetry */}
      {lastHandSort ? (
        <div className="rounded-xl p-3 bg-[#080c16]/90 border border-[#22d3ee]/30 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-[#67e8f9] font-bold">
            LAST HAND SORT ({lastHandSort.algo.toUpperCase()} by {lastHandSort.by})
          </span>
          <span className="text-[#cbd5e1]">
            cmp:{lastHandSort.comparisons} · swaps:{lastHandSort.swaps} · {Number(lastHandSort.durationMs).toFixed(4)}ms
          </span>
        </div>
      ) : null}
    </div>
  );
});
