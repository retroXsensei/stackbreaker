import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, ShieldCheck, AlertTriangle, Skull, Store, Swords, Sparkles, Flag } from 'lucide-react';
import { NODE_STYLE } from '../utils/format';
import { soundSynth } from '../audio/synth';

const VIEW_W = 920;
const VIEW_H = 380;

function NodeIcon({ type, color }) {
  const props = { width: 20, height: 20, x: -10, y: -10, color, strokeWidth: 2.1 };
  switch (type) {
    case 'START':
      return <Flag {...props} />;
    case 'SHOP':
      return <Store {...props} />;
    case 'ELITE':
      return <Sparkles {...props} />;
    case 'BOSS':
      return <Skull {...props} />;
    default:
      return <Swords {...props} />;
  }
}

export function DungeonMap({ mapGraph, availableMoves = [], onMoveNode, busy }) {
  const [hoveredId, setHoveredId] = useState(null);

  const layout = useMemo(() => {
    const nodes = mapGraph?.nodes || [];
    const edges = mapGraph?.edges || [];

    const byLayer = new Map();
    let maxLayer = 0;
    for (const node of nodes) {
      if (node.layer > maxLayer) maxLayer = node.layer;
      if (!byLayer.has(node.layer)) byLayer.set(node.layer, []);
      byLayer.get(node.layer).push(node);
    }

    const positions = new Map();
    const padX = 115;
    const spanX = VIEW_W - padX * 2;
    const padY = 68;
    const spanY = VIEW_H - padY * 2;

    for (const [layer, list] of byLayer.entries()) {
      const sorted = [...list].sort((a, b) => a.id - b.id);
      const x = maxLayer === 0 ? VIEW_W / 2 : padX + (layer / maxLayer) * spanX;
      sorted.forEach((node, idx) => {
        const y =
          sorted.length === 1
            ? VIEW_H / 2
            : padY + (idx / (sorted.length - 1)) * spanY;
        positions.set(node.id, { x, y, node });
      });
    }

    const bfsPath = mapGraph?.bfsShortestPath || [];
    const bfsNodeSet = new Set(bfsPath);
    const bfsEdgeSet = new Set();
    for (let i = 0; i < bfsPath.length - 1; i++) {
      bfsEdgeSet.add(`${bfsPath[i]}->${bfsPath[i + 1]}`);
    }

    const visitedSet = new Set(mapGraph?.visitedPath || []);
    const availableSet = new Set(availableMoves);

    return { nodes, edges, positions, bfsNodeSet, bfsEdgeSet, visitedSet, availableSet };
  }, [mapGraph, availableMoves]);

  const activeHover = hoveredId !== null ? layout.positions.get(hoveredId)?.node : null;
  const currentNode = layout.positions.get(mapGraph?.currentNodeId)?.node;

  return (
    <div className="h-full w-full flex flex-col items-center justify-center px-6 py-3">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[1060px] panel-arcade rounded-2xl p-5 flex flex-col gap-3"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#22d3ee]/15 border border-[#22d3ee]/40 flex items-center justify-center text-[#22d3ee]">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide text-[#f4efe6]">
                Floor Route Graph
              </h2>
              <p className="text-xs text-[#8a94a8]">
                Click a pulsing adjacent room to advance. Cyan edges mark C++ BFS shortest route to the Boss.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* DFS Reachability Pill */}
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono-num font-semibold border ${
                mapGraph?.dfsReachable
                  ? 'bg-[#10e58a]/12 text-[#10e58a] border-[#10e58a]/40'
                  : 'bg-[#ff2e5b]/15 text-[#ff2e5b] border-[#ff2e5b]/45'
              }`}
            >
              {mapGraph?.dfsReachable ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              {mapGraph?.dfsReachable ? 'DFS: Verified Reachable' : 'DFS: Boss Unreachable'}
            </div>

            {/* BFS Distance Pill */}
            {mapGraph?.bfsFound ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono-num font-semibold bg-[#22d3ee]/12 text-[#22d3ee] border border-[#22d3ee]/40">
                BFS Hops: {Math.max(0, (mapGraph.bfsShortestPath?.length || 1) - 1)}
              </div>
            ) : null}
          </div>
        </div>

        {/* Interactive SVG Graph */}
        <div className="relative w-full rounded-xl bg-[#060911]/80 border border-white/[0.08] overflow-hidden">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="w-full h-[340px] md:h-[370px] select-none"
          >
            <defs>
              <filter id="cyanGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="bossGlow" x="-35%" y="-35%" width="170%" height="170%">
                <feGaussianBlur stdDeviation="5.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Layer subtle guide columns */}
            {[0, 1, 2, 3].map((layer) => {
              const x = 115 + (layer / 3) * (VIEW_W - 230);
              return (
                <g key={layer}>
                  <line
                    x1={x}
                    y1={26}
                    x2={x}
                    y2={VIEW_H - 22}
                    stroke="rgba(244,239,230,0.05)"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={x}
                    y={20}
                    textAnchor="middle"
                    fill="rgba(138,148,168,0.65)"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    LAYER {layer}
                  </text>
                </g>
              );
            })}

            {/* Directed Edges */}
            {layout.edges.map((edge) => {
              const a = layout.positions.get(edge.from);
              const b = layout.positions.get(edge.to);
              if (!a || !b) return null;

              const key = `${edge.from}->${edge.to}`;
              const isBfs = layout.bfsEdgeSet.has(key);
              const isAvailableEdge =
                edge.from === mapGraph?.currentNodeId && layout.availableSet.has(edge.to);
              const mx = (a.x + b.x) / 2;
              const d = `M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`;

              return (
                <g key={key}>
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      isBfs
                        ? '#22d3ee'
                        : isAvailableEdge
                          ? 'rgba(245, 185, 66, 0.72)'
                          : 'rgba(148, 163, 184, 0.26)'
                    }
                    strokeWidth={isBfs ? 3.5 : isAvailableEdge ? 2.5 : 1.75}
                    strokeDasharray={isBfs ? '10 6' : undefined}
                    filter={isBfs ? 'url(#cyanGlow)' : undefined}
                  />
                </g>
              );
            })}

            {/* Graph Nodes */}
            {layout.nodes.map((node) => {
              const pos = layout.positions.get(node.id);
              if (!pos) return null;
              const style = NODE_STYLE[node.type] || NODE_STYLE.COMBAT;
              const isCurrent = node.id === mapGraph?.currentNodeId;
              const isAvailable = layout.availableSet.has(node.id);
              const isVisited = layout.visitedSet.has(node.id);
              const isOnBfs = layout.bfsNodeSet.has(node.id);
              const isBoss = node.type === 'BOSS';
              const r = isBoss ? 34 : 28;

              return (
                <g
                  key={node.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  role={isAvailable ? 'button' : undefined}
                  aria-label={isAvailable ? `Enter ${node.label}` : undefined}
                  tabIndex={isAvailable ? 0 : undefined}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => {
                    if (isAvailable && !busy) {
                      soundSynth.playButtonClick();
                      onMoveNode(node.id);
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && isAvailable && !busy) {
                      e.preventDefault();
                      soundSynth.playButtonClick();
                      onMoveNode(node.id);
                    }
                  }}
                  style={{ cursor: isAvailable && !busy ? 'pointer' : 'default' }}
                >
                  {/* Pulsing outer ring for legal next moves (fixed radius for rock-steady hitbox) */}
                  {isAvailable ? (
                    <circle
                      r={r + 9}
                      fill="none"
                      stroke={isOnBfs ? '#22d3ee' : '#f5b942'}
                      strokeWidth="2.4"
                      strokeOpacity="0.85"
                    >
                      <animate
                        attributeName="stroke-opacity"
                        values="0.95;0.2;0.95"
                        dur="1.6s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  ) : null}

                  {/* Current player location ring */}
                  {isCurrent ? (
                    <circle
                      r={r + 6}
                      fill="none"
                      stroke="#10e58a"
                      strokeWidth="2.5"
                      strokeDasharray="5 3"
                    />
                  ) : null}

                  {/* Node body */}
                  <circle
                    r={r}
                    fill={style.fill}
                    stroke={isOnBfs ? '#22d3ee' : isAvailable ? '#f5b942' : style.border}
                    strokeWidth={isCurrent || isAvailable || isBoss ? 3 : 1.8}
                    opacity={isVisited && !isCurrent ? 0.55 : 1}
                    filter={isBoss ? 'url(#bossGlow)' : isOnBfs ? 'url(#cyanGlow)' : undefined}
                  />

                  <NodeIcon type={node.type} color={style.text} />

                  {/* Node Name */}
                  <text
                    y={r + 18}
                    textAnchor="middle"
                    fill={isAvailable || isCurrent ? '#f4efe6' : '#94a3b8'}
                    fontSize="12.5"
                    fontWeight={isAvailable || isCurrent || isBoss ? '700' : '500'}
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {node.label}
                  </text>

                  {/* Node Type Tag */}
                  <text
                    y={-r - 9}
                    textAnchor="middle"
                    fill={isCurrent ? '#10e58a' : isAvailable ? '#f5b942' : style.text}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isCurrent ? 'HERE' : isAvailable ? 'ENTER' : style.badge}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Bottom Legend & Focused Node Info */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-[#a6b0c4]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10e58a]" />
              Current: <strong className="text-[#f4efe6]">{currentNode?.label || 'Gate'}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22d3ee]" />
              BFS Path: <span className="font-mono-num text-[#22d3ee]">{(mapGraph?.bfsShortestPath || []).join(' → ')}</span>
            </span>
          </div>

          <div className="font-mono-num text-[#f4efe6]">
            {activeHover ? (
              <span>
                Node #{activeHover.id} · {activeHover.label} ({activeHover.type})
                {layout.availableSet.has(activeHover.id) ? ' — Click to enter' : ''}
              </span>
            ) : (
              <span className="text-[#8a94a8]">
                {availableMoves.length} legal next room{availableMoves.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
