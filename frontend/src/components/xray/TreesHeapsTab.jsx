import React, { memo, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GitFork, PlusCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import { formatHandName, MAX_NAME_BYTES, validatePlayerName } from '../../utils/format';

function computeAvlLayout(avlTree) {
  const nodes = avlTree?.nodes || [];
  const rootIdx = avlTree?.rootIndex ?? -1;
  if (rootIdx === -1 || nodes.length === 0) return { items: [], edges: [] };

  const items = [];
  const edges = [];

  function walk(idx, depth, xMin, xMax) {
    const node = nodes[idx];
    if (!node) return null;
    const x = (xMin + xMax) / 2;
    const y = 32 + depth * 54;
    items.push({ ...node, x, y });

    if (node.leftIndex !== -1 && nodes[node.leftIndex]) {
      const child = walk(node.leftIndex, depth + 1, xMin, x);
      if (child) edges.push({ from: { x, y }, to: child, key: `${idx}-L-${node.leftIndex}` });
    }
    if (node.rightIndex !== -1 && nodes[node.rightIndex]) {
      const child = walk(node.rightIndex, depth + 1, x, xMax);
      if (child) edges.push({ from: { x, y }, to: child, key: `${idx}-R-${node.rightIndex}` });
    }
    return { x, y };
  }

  walk(rootIdx, 0, 26, 494);
  return { items, edges };
}

function HeapMiniTree({ heap, accent }) {
  const items = heap?.items || [];
  const isMax = heap?.order === 'max';

  // Compute coordinates for up to 7 binary heap nodes (3 levels) cleanly
  const visible = items.slice(0, 7);
  const coords = visible.map((_, i) => {
    const level = Math.floor(Math.log2(i + 1));
    const indexInLevel = i - (Math.pow(2, level) - 1);
    const countInLevel = Math.pow(2, level);
    const x = ((indexInLevel + 0.5) / countInLevel) * 240;
    const y = 24 + level * 42;
    return { x, y };
  });

  return (
    <div className="rounded-xl p-3 bg-[#080c16]/90 border border-white/12 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-1">
        <span className="font-display font-bold text-xs text-[#f4efe6]">
          {isMax ? 'MaxHeap (Best Hands)' : 'MinHeap (Worst Hands)'}
        </span>
        <span className="inline-flex items-center gap-1 font-mono-num text-[10px] text-[#10e58a]">
          <CheckCircle2 className="w-3 h-3" />
          {heap?.isValid ? 'VALID' : 'CHECK'} · n={heap?.size ?? 0}
        </span>
      </div>

      <div className="rounded-lg bg-[#050810] border border-white/[0.08] h-[126px] flex items-center justify-center">
        {visible.length === 0 ? (
          <span className="text-[11px] font-mono-num text-[#94a3b8]">Play hands to populate</span>
        ) : (
          <svg viewBox="0 0 240 124" className="w-full h-full">
            {visible.map((_, i) => {
              if (i === 0) return null;
              const parent = Math.floor((i - 1) / 2);
              return (
                <line
                  key={`he-${i}`}
                  x1={coords[parent].x}
                  y1={coords[parent].y}
                  x2={coords[i].x}
                  y2={coords[i].y}
                  stroke="rgba(148,163,184,0.4)"
                  strokeWidth="1.5"
                />
              );
            })}
            {visible.map((hand, i) => (
              <g key={`hn-${hand.id}-${i}`} transform={`translate(${coords[i].x}, ${coords[i].y})`}>
                <circle
                  r={i === 0 ? 17 : 14}
                  fill={i === 0 ? `${accent}28` : '#0f1626'}
                  stroke={i === 0 ? accent : '#475569'}
                  strokeWidth={i === 0 ? 2 : 1.4}
                />
                <text
                  y={3}
                  textAnchor="middle"
                  fill="#f4efe6"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {hand.score}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>

      {/* Raw Array Index View */}
      <div className="flex flex-wrap gap-1">
        {items.length === 0 ? (
          <span className="text-[10px] font-mono-num text-[#94a3b8]">Array: []</span>
        ) : (
          items.slice(0, 8).map((hand, idx) => (
            <span
              key={`ha-${hand.id}-${idx}`}
              title={`${formatHandName(hand.handName)} (${hand.cards})`}
              className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 font-mono-num text-[10px] text-[#cbd5e1]"
            >
              <span className="text-[#94a3b8]">[{idx}]</span> {hand.score}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export const TreesHeapsTab = memo(function TreesHeapsTab({
  avlTree,
  maxHeap,
  minHeap,
  onSaveLeaderboard,
  busy,
}) {
  const [playerName, setPlayerName] = useState('VIVA');
  const [scoreInput, setScoreInput] = useState('100');

  const layout = useMemo(() => computeAvlLayout(avlTree), [avlTree]);
  const maxDepth = useMemo(
    () => layout.items.reduce((m, n) => Math.max(m, n.depth || 0), 0),
    [layout.items]
  );
  const svgHeight = Math.max(190, (maxDepth + 1) * 56 + 24);
  const lastRotation = avlTree?.lastRotation || 'NONE';

  const nameCheck = validatePlayerName(playerName, { required: false });
  const parsedScore = (() => {
    const trimmed = String(scoreInput ?? '').trim();
    if (!/^\d+$/.test(trimmed)) return { valid: false, value: null, error: 'Score must be 0–1,000,000,000.' };
    try {
      const big = BigInt(trimmed);
      if (big < 0n || big > 1000000000n) {
        return { valid: false, value: null, error: 'Score must be 0–1,000,000,000.' };
      }
      return { valid: true, value: Number(big), error: null };
    } catch {
      return { valid: false, value: null, error: 'Invalid score.' };
    }
  })();

  const submitInsert = (scoreVal, labelName) => {
    if (busy) return;
    const labelCheck = validatePlayerName(labelName ?? playerName, { required: false });
    if (!labelCheck.valid) return;
    const numeric = Number.parseInt(String(scoreVal), 10);
    if (Number.isNaN(numeric) || numeric < 0 || numeric > 1000000000) return;
    onSaveLeaderboard(labelCheck.trimmed || 'VIVA', numeric);
  };

  return (
    <div className="space-y-3.5">
      {/* AVL Tree Leaderboard Visualizer */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitFork className="w-4 h-4 text-[#10e58a]" />
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              AVL Tree Leaderboard
            </span>
            <span className="font-mono-num text-[11px] text-[#94a3b8]">
              n={avlTree?.size ?? 0} · h={avlTree?.height ?? 0}
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${lastRotation}-${avlTree?.size}`}
              initial={{ scale: 0.88, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
              className={`px-2.5 py-1 rounded-md border font-mono-num text-[11px] font-bold inline-flex items-center gap-1.5 ${
                lastRotation === 'NONE'
                  ? 'bg-[#10e58a]/12 border-[#10e58a]/40 text-[#10e58a]'
                  : 'bg-[#f5b942]/20 border-[#f5b942] text-[#fde68a] shadow-[0_0_18px_rgba(245,185,66,0.45)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              LAST ROTATION: {lastRotation}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Interactive SVG Tree */}
        <div className="rounded-lg bg-[#050810] border border-white/[0.08] overflow-x-auto slim-scroll">
          {layout.items.length === 0 ? (
            <div className="h-[180px] flex items-center justify-center text-xs font-mono-num text-[#94a3b8]">
              Empty AVL Tree
            </div>
          ) : (
            <svg viewBox={`0 0 520 ${svgHeight}`} className="w-full min-w-[440px] h-auto max-h-[245px]">
              {layout.edges.map((e) => (
                <line
                  key={e.key}
                  x1={e.from.x}
                  y1={e.from.y}
                  x2={e.to.x}
                  y2={e.to.y}
                  stroke="rgba(34,211,238,0.42)"
                  strokeWidth="1.8"
                />
              ))}

              {layout.items.map((node) => {
                const balanced = Math.abs(node.balanceFactor) <= 1;
                const isRoot = node.index === avlTree?.rootIndex;
                return (
                  <g key={`${node.id}-${node.index}`} transform={`translate(${node.x}, ${node.y})`}>
                    <circle
                      r={20}
                      fill={isRoot ? '#0c2734' : '#0f1626'}
                      stroke={balanced ? '#10e58a' : '#ff2e5b'}
                      strokeWidth={isRoot ? 2.5 : 1.8}
                    />
                    <text
                      y={-1}
                      textAnchor="middle"
                      fill="#f4efe6"
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.score}
                    </text>
                    <text
                      y={10}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="7.5"
                      fontFamily="Space Grotesk, sans-serif"
                    >
                      {String(node.name).slice(0, 6)}
                    </text>

                    {/* Height & Balance Factor Pill */}
                    <rect
                      x={-26}
                      y={21}
                      width={52}
                      height={13}
                      rx={4}
                      fill={balanced ? 'rgba(16,229,138,0.16)' : 'rgba(255,46,91,0.24)'}
                      stroke={balanced ? 'rgba(16,229,138,0.5)' : 'rgba(255,46,91,0.65)'}
                      strokeWidth="0.8"
                    />
                    <text
                      y={30}
                      textAnchor="middle"
                      fill={balanced ? '#6ee7b7' : '#fda4af'}
                      fontSize="7.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      h:{node.height} bf:{node.balanceFactor > 0 ? `+${node.balanceFactor}` : node.balanceFactor}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Rotation Counts Strip */}
        <div className="grid grid-cols-4 gap-1.5 font-mono-num text-[11px] text-center">
          {['LL', 'RR', 'LR', 'RL'].map((rot) => (
            <div
              key={rot}
              className={`py-1 rounded border ${
                lastRotation === rot
                  ? 'bg-[#f5b942]/18 border-[#f5b942]/60 text-[#fde68a]'
                  : 'bg-white/[0.03] border-white/10 text-[#94a3b8]'
              }`}
            >
              {rot}: <strong className="text-[#f4efe6]">{avlTree?.rotationCounts?.[rot] ?? 0}</strong>
            </div>
          ))}
        </div>

        {/* Compact Live Viva Insert Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitInsert(scoreInput, playerName);
          }}
          className="pt-2.5 border-t border-white/10 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-[#f4efe6]">
              Live Viva Insert
            </span>
            <div className="flex items-center gap-1.5">
              {[
                { score: 100, tag: '100 (LL)' },
                { score: 650, tag: '650' },
                { score: 950, tag: '950' },
              ].map((preset) => (
                <button
                  key={preset.score}
                  type="button"
                  disabled={busy || !nameCheck.valid}
                  onClick={() => {
                    setScoreInput(String(preset.score));
                    submitInsert(preset.score, playerName);
                  }}
                  className={`btn-tactile px-2 py-0.5 rounded font-mono-num text-[10px] font-bold border cursor-pointer disabled:opacity-40 ${
                    preset.score === 100
                      ? 'bg-[#f5b942]/18 border-[#f5b942]/60 text-[#fde68a] hover:bg-[#f5b942]/30'
                      : 'bg-white/[0.06] border-white/12 text-[#cbd5e1] hover:bg-white/[0.12]'
                  }`}
                >
                  +{preset.tag}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              maxLength={24}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Player"
              aria-label="Viva Player Name"
              aria-invalid={!nameCheck.valid}
              title={`Player name (≤${MAX_NAME_BYTES} UTF-8 bytes)`}
              className={`col-span-5 h-8 px-2.5 rounded-lg bg-[#050810] border text-xs text-[#f4efe6] focus:outline-none ${
                nameCheck.valid
                  ? 'border-white/15 focus:border-[#22d3ee]'
                  : 'border-[#ff2e5b] focus:border-[#ff2e5b]'
              }`}
            />
            <input
              type="number"
              min={0}
              max={1000000000}
              value={scoreInput}
              onChange={(e) => setScoreInput(e.target.value)}
              placeholder="Score"
              aria-label="Viva Score"
              aria-invalid={!parsedScore.valid}
              className={`col-span-4 h-8 px-2.5 rounded-lg bg-[#050810] border font-mono-num text-xs text-[#f4efe6] focus:outline-none ${
                parsedScore.valid
                  ? 'border-white/15 focus:border-[#f5b942]'
                  : 'border-[#ff2e5b] focus:border-[#ff2e5b]'
              }`}
            />
            <button
              type="submit"
              disabled={busy || !nameCheck.valid || !parsedScore.valid}
              className="btn-tactile col-span-3 h-8 rounded-lg bg-[#10e58a] text-[#060911] font-display font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Insert
            </button>
          </div>
          {!nameCheck.valid || !parsedScore.valid ? (
            <p className="text-[10.5px] text-[#fda4af]">
              {!nameCheck.valid ? nameCheck.error : parsedScore.error}
            </p>
          ) : null}
        </form>
      </div>

      {/* MaxHeap & MinHeap */}
      <div className="grid grid-cols-1 @[460px]:grid-cols-2 gap-3">
        <HeapMiniTree heap={maxHeap} accent="#10e58a" />
        <HeapMiniTree heap={minHeap} accent="#ff2e5b" />
      </div>
    </div>
  );
});
