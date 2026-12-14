import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Skull,
  Store,
  Swords,
  Crown,
  Flag,
  Flame,
  HelpCircle,
  Gem,
} from 'lucide-react';
import { NODE_STYLE } from '../utils/format';
import { soundSynth } from '../audio/synth';

const VIEW_W = 1040;
const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const ROW_GAP = 114;
const PAD_Y = 92;

// Deterministic organic vertical jitter (±14px) so no route looks like a rigid spreadsheet grid
// and no horizontal edge ever collapses to a 0-height bounding box.
function getNodeJitterY(nodeId, layer, maxLayer) {
  if (layer === 0 || layer === maxLayer) return 0;
  const hash = Math.sin(nodeId * 12.9898 + layer * 78.233) * 43758.5453;
  const frac = hash - Math.floor(hash); // [0, 1)
  const signed = (frac * 2 - 1) * 14;
  // Avoid near-zero so consecutive same-row nodes always carry slight organic curve
  if (Math.abs(signed) < 4) return signed < 0 ? -6 : 6;
  return Math.round(signed);
}

function NodeIcon({ type, color, isBoss }) {
  const size = isBoss ? 28 : 21;
  const half = size / 2;
  const props = { width: size, height: size, x: -half, y: -half, color, strokeWidth: 2.2 };
  switch (type) {
    case 'START':
      return <Flag {...props} />;
    case 'SHOP':
      return <Store {...props} />;
    case 'ELITE':
      return <Crown {...props} />;
    case 'BOSS':
      return <Skull {...props} />;
    case 'CAMPFIRE':
      return <Flame {...props} />;
    case 'EVENT':
      return <HelpCircle {...props} />;
    case 'TREASURE':
      return <Gem {...props} />;
    default:
      return <Swords {...props} />;
  }
}

// Regular flat-top hexagon path for Elite / Boss distinction
function hexPoints(r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function DungeonMap({ mapGraph, availableMoves = [], onMoveNode, busy }) {
  const [hoveredId, setHoveredId] = useState(null);

  const layout = useMemo(() => {
    const nodes = mapGraph?.nodes || [];
    const edges = mapGraph?.edges || [];

    const byLayer = new Map();
    let maxLayer = 0;
    let maxWidth = 1;
    for (const node of nodes) {
      if (node.layer > maxLayer) maxLayer = node.layer;
      if (!byLayer.has(node.layer)) byLayer.set(node.layer, []);
      byLayer.get(node.layer).push(node);
      maxWidth = Math.max(maxWidth, byLayer.get(node.layer).length);
    }
    const VIEW_H = Math.max(430, PAD_Y * 2 + (maxWidth - 1) * ROW_GAP);

    const positions = new Map();
    const padX = 96;
    const spanX = VIEW_W - padX * 2;

    for (const [layer, list] of byLayer.entries()) {
      const sorted = [...list].sort((a, b) => a.id - b.id);
      const x = maxLayer === 0 ? VIEW_W / 2 : padX + (layer / maxLayer) * spanX;
      sorted.forEach((node, idx) => {
        const baseY = VIEW_H / 2 + (idx - (sorted.length - 1) / 2) * ROW_GAP;
        const jitterY = getNodeJitterY(node.id, layer, maxLayer);
        positions.set(node.id, { x, y: baseY + jitterY, node });
      });
    }

    const bfsPath = mapGraph?.bfsShortestPath || [];
    const bfsNodeSet = new Set(bfsPath);
    const bfsEdgeSet = new Set();
    for (let i = 0; i < bfsPath.length - 1; i++) {
      bfsEdgeSet.add(`${bfsPath[i]}->${bfsPath[i + 1]}`);
    }

    const visitedPath = mapGraph?.visitedPath || [];
    const visitedSet = new Set(visitedPath);
    const visitedEdgeSet = new Set();
    for (let i = 0; i < visitedPath.length - 1; i++) {
      visitedEdgeSet.add(`${visitedPath[i]}->${visitedPath[i + 1]}`);
    }

    const availableSet = new Set(availableMoves);

    // Paint order: future routes -> visited trail -> BFS route -> clickable next exits on top
    const edgeRank = (e) => {
      const key = `${e.from}->${e.to}`;
      const isAvail = e.from === mapGraph?.currentNodeId && availableSet.has(e.to);
      if (isAvail) return 4;
      if (bfsEdgeSet.has(key)) return 3;
      if (visitedEdgeSet.has(key)) return 2;
      return 1;
    };

    const orderedEdges = [...edges].sort((a, b) => edgeRank(a) - edgeRank(b));

    return {
      nodes,
      edges: orderedEdges,
      positions,
      bfsNodeSet,
      bfsEdgeSet,
      visitedSet,
      visitedEdgeSet,
      availableSet,
      viewH: VIEW_H,
    };
  }, [mapGraph, availableMoves]);

  const activeHoverPos = hoveredId !== null ? layout.positions.get(hoveredId) : null;
  const activeHover = activeHoverPos?.node || null;
  const currentAct = mapGraph?.act ?? 1;
  const maxActs = mapGraph?.maxActs ?? 3;

  return (
    <div className="h-full w-full flex flex-col justify-between px-4 @md:px-8 py-3 overflow-hidden select-none">
      {/* Open Expedition Title Header (no box, no tutorial text) */}
      <div className="w-full max-w-[1140px] mx-auto flex items-end justify-between gap-4 shrink-0 pt-1">
        <div className="flex items-baseline gap-4">
          <h1
            className="font-display font-bold text-3xl @md:text-4xl tracking-wider text-[#f6f1e7] leading-none"
            style={{ textShadow: '0 4px 20px rgba(0, 0, 0, 0.7)' }}
          >
            ACT {ROMAN[currentAct] || currentAct}
          </h1>
          <div className="flex items-center gap-2 font-display font-bold text-xs tracking-widest">
            {Array.from({ length: maxActs }).map((_, idx) => {
              const actNum = idx + 1;
              const isPast = actNum < currentAct;
              const isNow = actNum === currentAct;
              return (
                <React.Fragment key={actNum}>
                  <span
                    className={
                      isNow
                        ? 'text-[#f5b942]'
                        : isPast
                          ? 'text-[#10e58a]'
                          : 'text-[#64748b]'
                    }
                  >
                    {ROMAN[actNum] || actNum}
                  </span>
                  {actNum < maxActs ? (
                    <span className="text-white/25 text-[10px]">·</span>
                  ) : null}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Whisper-quiet single-line legend */}
        <div className="hidden @md:flex items-center gap-4 text-[11px] font-medium text-[#9aa8bf]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10e58a]" />
            Here
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[3px] rounded-full bg-[#f5b942]" />
            Next
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#22d3ee]" />
            Shortest
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#ff2e5b]" />
            High Risk
          </span>
        </div>
      </div>

      {/* Open Tabletop SVG Route Graph */}
      <div className="relative flex-1 min-h-0 w-full max-w-[1160px] mx-auto flex items-center justify-center">
        <svg
          data-testid="dungeon-map-svg"
          viewBox={`0 0 ${VIEW_W} ${layout.viewH}`}
          className="w-full h-full max-h-[74vh] overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {/* Root-space filters for edges (spanning full viewBox so horizontal paths never clip) */}
            <filter
              id="mapEdgeCyanGlow"
              filterUnits="userSpaceOnUse"
              x="-40"
              y="-40"
              width={VIEW_W + 80}
              height={layout.viewH + 80}
            >
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter
              id="mapEdgeGoldGlow"
              filterUnits="userSpaceOnUse"
              x="-40"
              y="-40"
              width={VIEW_W + 80}
              height={layout.viewH + 80}
            >
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Local-space centered filters for translated node tokens (centered at 0,0) */}
            <filter
              id="mapNodeCyanGlow"
              filterUnits="userSpaceOnUse"
              x="-64"
              y="-64"
              width="128"
              height="128"
            >
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter
              id="mapNodeGoldGlow"
              filterUnits="userSpaceOnUse"
              x="-64"
              y="-64"
              width="128"
              height="128"
            >
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter
              id="mapNodeBossGlow"
              filterUnits="userSpaceOnUse"
              x="-72"
              y="-72"
              width="144"
              height="144"
            >
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Directed Edges (4 distinct, always-visible states) */}
          <g data-testid="map-edges">
            {layout.edges.map((edge) => {
              const a = layout.positions.get(edge.from);
              const b = layout.positions.get(edge.to);
              if (!a || !b) return null;

              const key = `${edge.from}->${edge.to}`;
              const isBfs = layout.bfsEdgeSet.has(key);
              const isVisited = layout.visitedEdgeSet.has(key);
              const isAvailableEdge =
                edge.from === mapGraph?.currentNodeId && layout.availableSet.has(edge.to);
              const isShortcut = Boolean(
                edge.isShortcut || (b.node.layer ?? 0) - (a.node.layer ?? 0) > 1
              );

              const dx = b.x - a.x;
              let d;
              if (isShortcut) {
                // Smooth elevated cubic arc bowing cleanly outside intermediate layer rooms
                const avgY = (a.y + b.y) / 2;
                const bowDir = avgY <= layout.viewH / 2 ? -1 : 1;
                const bowAmp = ROW_GAP * 0.92 * bowDir;
                const c1x = a.x + dx * 0.32;
                const c2x = a.x + dx * 0.68;
                d = `M ${a.x} ${a.y} C ${c1x} ${a.y + bowAmp}, ${c2x} ${b.y + bowAmp}, ${b.x} ${b.y}`;
              } else {
                const mx = (a.x + b.x) / 2;
                // Gentle vertical nudge on control points if nearly horizontal
                const flatLift = Math.abs(b.y - a.y) < 10 ? (a.y < layout.viewH / 2 ? -12 : 12) : 0;
                d = `M ${a.x} ${a.y} C ${mx} ${a.y + flatLift}, ${mx} ${b.y + flatLift}, ${b.x} ${b.y}`;
              }

              // Solid strokes only (zero objectBoundingBox gradients -> never invisible in Chromium)
              const strokeColor = isAvailableEdge
                ? isBfs
                  ? '#38e8ff'
                  : '#fbbf24'
                : isBfs
                  ? '#22d3ee'
                  : isVisited
                    ? '#34d399'
                    : isShortcut
                      ? '#818cf8'
                      : '#6e7f9e';

              const strokeOpacity = isAvailableEdge
                ? 0.98
                : isBfs
                  ? 0.95
                  : isVisited
                    ? 0.82
                    : isShortcut
                      ? 0.68
                      : 0.52;

              const strokeWidth = isAvailableEdge
                ? 4.2
                : isBfs
                  ? 3.6
                  : isVisited
                    ? 3.2
                    : isShortcut
                      ? 2.6
                      : 2.2;

              return (
                <g key={key} data-edge-key={key} data-shortcut={isShortcut ? 'true' : 'false'}>
                  {/* Base dark under-stroke for crisp separation against swirling vortex */}
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(4, 7, 14, 0.72)"
                    strokeWidth={strokeWidth + 2.5}
                    strokeLinecap="round"
                  />

                  {/* Main colored route edge */}
                  <path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeOpacity={strokeOpacity}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={isBfs ? '10 6' : isShortcut && !isVisited ? '6 5' : undefined}
                    className={isBfs ? 'bfs-dash-flow' : undefined}
                    filter={
                      isAvailableEdge
                        ? isBfs
                          ? 'url(#mapEdgeCyanGlow)'
                          : 'url(#mapEdgeGoldGlow)'
                        : isBfs
                          ? 'url(#mapEdgeCyanGlow)'
                          : undefined
                    }
                  />

                  {/* Animated traveling pulse dot on legal clickable exits */}
                  {isAvailableEdge ? (
                    <circle r="4.5" fill={isBfs ? '#ecfeff' : '#fef3c7'} filter={isBfs ? 'url(#mapEdgeCyanGlow)' : 'url(#mapEdgeGoldGlow)'}>
                      <animateMotion dur="1.35s" repeatCount="indefinite" path={d} />
                    </circle>
                  ) : null}
                </g>
              );
            })}
          </g>

          {/* Graph Nodes */}
          <g data-testid="map-nodes">
            {layout.nodes.map((node) => {
              const pos = layout.positions.get(node.id);
              if (!pos) return null;
              const style = NODE_STYLE[node.type] || NODE_STYLE.COMBAT;
              const isCurrent = node.id === mapGraph?.currentNodeId;
              const isAvailable = layout.availableSet.has(node.id);
              const isVisited = layout.visitedSet.has(node.id);
              const isOnBfs = layout.bfsNodeSet.has(node.id);
              const isBoss = node.type === 'BOSS';
              const isElite = node.type === 'ELITE';
              const isHighRisk = (node.riskTier ?? 0) === 1 && !isBoss;
              const isHovered = hoveredId === node.id;
              const r = isBoss ? 38 : isElite ? 30 : 27;

              return (
                <g
                  key={node.id}
                  data-testid={`map-node-${node.id}`}
                  data-available={isAvailable ? 'true' : 'false'}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  role={isAvailable ? 'button' : undefined}
                  aria-label={isAvailable ? `Enter ${node.label}` : node.label}
                  tabIndex={isAvailable ? 0 : undefined}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => {
                    if (isAvailable && !busy) {
                      soundSynth.playMapEnter(node.type);
                      onMoveNode(node.id);
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && isAvailable && !busy) {
                      e.preventDefault();
                      soundSynth.playMapEnter(node.type);
                      onMoveNode(node.id);
                    }
                  }}
                  style={{ cursor: isAvailable && !busy ? 'pointer' : 'default' }}
                >
                  {/* High-risk pulsing crimson outer ring ONLY on riskTier === 1 */}
                  {isHighRisk ? (
                    <circle
                      r={r + 8}
                      fill="none"
                      stroke="#ff2e5b"
                      strokeWidth="2.2"
                      strokeDasharray="5 4"
                    >
                      <animate
                        attributeName="stroke-opacity"
                        values="0.9;0.28;0.9"
                        dur="1.9s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  ) : null}

                  {/* Clickable next exit luminous halo */}
                  {isAvailable ? (
                    <circle
                      r={r + (isHighRisk ? 13 : 9)}
                      fill="none"
                      stroke={isOnBfs ? '#22d3ee' : '#fbbf24'}
                      strokeWidth="2.8"
                    >
                      <animate
                        attributeName="stroke-opacity"
                        values="1;0.3;1"
                        dur="1.45s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  ) : null}

                  {/* Current location emerald beacon ring */}
                  {isCurrent ? (
                    <circle
                      r={r + 8}
                      fill="none"
                      stroke="#10e58a"
                      strokeWidth="3"
                      strokeDasharray="6 3"
                    />
                  ) : null}

                  {/* Grounded dark disc drop-lip under the token */}
                  {isBoss || isElite ? (
                    <polygon
                      points={hexPoints(r)}
                      transform="translate(0, 4)"
                      fill="rgba(2, 4, 10, 0.85)"
                    />
                  ) : (
                    <circle cy="4" r={r} fill="rgba(2, 4, 10, 0.85)" />
                  )}

                  {/* Token Body (Hex for Elite/Boss, Circle for standard rooms) */}
                  {isBoss || isElite ? (
                    <polygon
                      points={hexPoints(r)}
                      fill={style.fill}
                      stroke={
                        isCurrent
                          ? '#10e58a'
                          : isAvailable
                            ? isOnBfs
                              ? '#22d3ee'
                              : '#fbbf24'
                            : isOnBfs
                              ? '#22d3ee'
                              : style.border
                      }
                      strokeWidth={isBoss || isCurrent || isAvailable || isHovered ? 3.2 : 2.2}
                      opacity={isVisited && !isCurrent ? 0.58 : 1}
                      filter={isBoss ? 'url(#mapNodeBossGlow)' : isAvailable ? 'url(#mapNodeGoldGlow)' : undefined}
                    />
                  ) : (
                    <circle
                      r={r}
                      fill={style.fill}
                      stroke={
                        isCurrent
                          ? '#10e58a'
                          : isAvailable
                            ? isOnBfs
                              ? '#22d3ee'
                              : '#fbbf24'
                            : isOnBfs
                              ? '#22d3ee'
                              : style.border
                      }
                      strokeWidth={isCurrent || isAvailable || isHovered ? 3 : 2}
                      opacity={isVisited && !isCurrent ? 0.58 : 1}
                      filter={isAvailable ? (isOnBfs ? 'url(#mapNodeCyanGlow)' : 'url(#mapNodeGoldGlow)') : undefined}
                    />
                  )}

                  {/* Crisp icon silhouette */}
                  <g opacity={isVisited && !isCurrent ? 0.65 : 1}>
                    <NodeIcon type={node.type} color={style.text} isBoss={isBoss} />
                  </g>

                  {/* Short room label cleanly anchored below */}
                  <text
                    y={r + 20}
                    textAnchor="middle"
                    fill={
                      isAvailable || isCurrent || isBoss
                        ? '#f6f1e7'
                        : isVisited
                          ? '#64748b'
                          : '#b8c4d9'
                    }
                    fontSize={isBoss ? '13.5' : '12'}
                    fontWeight={isAvailable || isCurrent || isBoss ? '700' : '600'}
                    fontFamily="Space Grotesk, sans-serif"
                    style={{ paintOrder: 'stroke', stroke: 'rgba(5, 7, 14, 0.92)', strokeWidth: 4 }}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Sleek floating hover popover anchored cleanly above the hovered node */}
        <AnimatePresence>
          {activeHover && activeHoverPos ? (
            <motion.div
              key={activeHover.id}
              initial={{ opacity: 0, y: 6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.96 }}
              transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
              style={{
                left: `${Math.min(86, Math.max(14, (activeHoverPos.x / VIEW_W) * 100))}%`,
                top: `${Math.max(6, (activeHoverPos.y / layout.viewH) * 100 - 14)}%`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-30 px-3 py-1.5 rounded-lg bg-[#0b101d]/96 border border-white/20 shadow-[0_10px_24px_rgba(0,0,0,0.7)] flex items-center gap-2 whitespace-nowrap"
            >
              <span
                className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: `${(NODE_STYLE[activeHover.type] || NODE_STYLE.COMBAT).border}24`,
                  color: (NODE_STYLE[activeHover.type] || NODE_STYLE.COMBAT).text,
                }}
              >
                {(NODE_STYLE[activeHover.type] || NODE_STYLE.COMBAT).badge}
              </span>
              <span className="font-display font-bold text-xs text-[#f6f1e7]">
                {activeHover.label}
              </span>
              {(activeHover.riskTier ?? 0) === 1 && activeHover.type !== 'BOSS' ? (
                <span className="font-mono-num text-[10px] font-bold text-[#ff2e5b]">HIGH RISK</span>
              ) : null}
              {layout.availableSet.has(activeHover.id) ? (
                <span className="font-mono-num text-[10px] font-bold text-[#fbbf24]">CLICK TO ENTER</span>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
