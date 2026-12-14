import React, { memo, useMemo } from 'react';
import { Network, Hash, ShieldCheck, AlertTriangle } from 'lucide-react';
import { formatHandName } from '../../utils/format';

export const GraphHashTab = memo(function GraphHashTab({ mapGraph, hashTable }) {
  const { adjRows, nodeMap, bfsSet } = useMemo(() => {
    const nodes = mapGraph?.nodes || [];
    const edges = mapGraph?.edges || [];
    const map = new Map(nodes.map((n) => [n.id, n]));
    const adj = new Map(nodes.map((n) => [n.id, []]));
    for (const e of edges) {
      if (adj.has(e.from)) adj.get(e.from).push(e.to);
    }
    const rows = nodes.map((n) => ({
      node: n,
      neighbors: (adj.get(n.id) || []).map((id) => map.get(id)).filter(Boolean),
    }));
    return {
      adjRows: rows,
      nodeMap: map,
      bfsSet: new Set(mapGraph?.bfsShortestPath || []),
    };
  }, [mapGraph]);

  const buckets = hashTable?.buckets || [];
  const collisionCount = hashTable?.collisionCount ?? 0;

  return (
    <div className="space-y-3.5">
      {/* 1. Floor Map Graph Summary */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4 text-[#22d3ee]" />
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              Dungeon DAG (Adjacency List · BFS / DFS)
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold border ${
              mapGraph?.dfsReachable
                ? 'bg-[#10e58a]/14 text-[#10e58a] border-[#10e58a]/40'
                : 'bg-[#ff2e5b]/16 text-[#fda4af] border-[#ff2e5b]/50'
            }`}
          >
            {mapGraph?.dfsReachable ? (
              <ShieldCheck className="w-3 h-3" />
            ) : (
              <AlertTriangle className="w-3 h-3" />
            )}
            {mapGraph?.dfsReachable ? 'DFS: Reachable' : 'DFS: Unreachable'}
          </span>
        </div>

        {/* BFS Shortest Path Node Chain */}
        <div className="px-2.5 py-2 rounded-lg bg-[#22d3ee]/[0.08] border border-[#22d3ee]/35 flex flex-wrap items-center gap-1.5">
          <span className="font-mono-num text-[10px] font-bold text-[#22d3ee] mr-1">
            BFS SHORTEST PATH:
          </span>
          {(mapGraph?.bfsShortestPath || []).map((id, idx, arr) => {
            const n = nodeMap.get(id);
            return (
              <React.Fragment key={`${id}-${idx}`}>
                <span className="px-2 py-0.5 rounded bg-[#071622] border border-[#22d3ee]/50 font-mono-num text-[11px] font-bold text-[#67e8f9]">
                  {id}:{n ? n.label : id}
                </span>
                {idx < arr.length - 1 ? (
                  <span className="font-mono-num text-xs text-[#22d3ee]">→</span>
                ) : null}
              </React.Fragment>
            );
          })}
        </div>

        {/* Adjacency List Table */}
        <div className="rounded-lg bg-[#050810] border border-white/[0.08] overflow-x-auto slim-scroll">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-white/10 text-[#94a3b8] font-mono-num">
                <th className="py-1.5 px-2.5">Vertex</th>
                <th className="py-1.5 px-2.5">Type</th>
                <th className="py-1.5 px-2.5">Outgoing Edges (Adj List)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {adjRows.map(({ node, neighbors }) => {
                const isCurrent = node.id === mapGraph?.currentNodeId;
                const onBfs = bfsSet.has(node.id);
                return (
                  <tr
                    key={node.id}
                    className={
                      isCurrent
                        ? 'bg-[#10e58a]/[0.09]'
                        : onBfs
                          ? 'bg-[#22d3ee]/[0.05]'
                          : ''
                    }
                  >
                    <td className="py-1.5 px-2.5 font-mono-num font-bold text-[#f4efe6] whitespace-nowrap">
                      [{node.id}] {node.label}
                      {isCurrent ? (
                        <span className="ml-1 text-[9px] text-[#10e58a]">(CUR)</span>
                      ) : null}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono-num text-[#94a3b8]">{node.type}</td>
                    <td className="py-1.5 px-2.5 font-mono-num text-[#cbd5e1]">
                      {neighbors.length === 0 ? (
                        <span className="text-[#94a3b8]">∅ (Boss Sink)</span>
                      ) : (
                        neighbors.map((nb) => `${nb.id}:${nb.label}`).join(', ')
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. 11-Bucket Separate-Chaining Hash Table */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Hash className="w-4 h-4 text-[#f5b942]" />
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              Poker Hand Hash Table ({hashTable?.bucketCount ?? 11} Buckets)
            </span>
          </div>

          <span className="px-2.5 py-0.5 rounded-md bg-[#f5b942]/18 border border-[#f5b942]/55 font-mono-num text-[11px] font-bold text-[#fde68a]">
            Total Collisions: {collisionCount}
          </span>
        </div>

        <div className="space-y-1.5">
          {buckets.map((b) => {
            const hasCollision = b.chainLength > 1;
            return (
              <div
                key={b.bucket}
                className={`rounded-lg px-2.5 py-1.5 border flex items-center gap-2 overflow-x-auto slim-scroll ${
                  hasCollision
                    ? 'bg-[#f5b942]/[0.09] border-[#f5b942]/55 shadow-[0_0_14px_rgba(245,185,66,0.16)]'
                    : 'bg-[#050810] border-white/[0.08]'
                }`}
              >
                <span
                  className={`w-8 shrink-0 text-center py-0.5 rounded font-mono-num text-[11px] font-bold ${
                    hasCollision
                      ? 'bg-[#f5b942] text-[#060911]'
                      : 'bg-white/[0.07] text-[#94a3b8]'
                  }`}
                >
                  [{b.bucket}]
                </span>

                {b.entries.length === 0 ? (
                  <span className="font-mono-num text-[11px] text-[#94a3b8]">NULL</span>
                ) : (
                  <div className="flex items-center gap-1.5 min-w-max">
                    {b.entries.map((entry, idx) => (
                      <React.Fragment key={entry.key}>
                        <div className="px-2 py-0.5 rounded bg-[#0d1424] border border-white/12 font-mono-num text-[10.5px] flex items-center gap-1.5">
                          <span className="font-bold text-[#f4efe6]">
                            {formatHandName(entry.key)}
                          </span>
                          <span className="text-[#22d3ee]">
                            {entry.chips}×{entry.mult}
                          </span>
                          {entry.timesPlayed > 0 ? (
                            <span className="px-1 rounded bg-[#10e58a]/20 text-[#10e58a]">
                              ×{entry.timesPlayed}
                            </span>
                          ) : null}
                        </div>
                        {idx < b.entries.length - 1 ? (
                          <span className="font-mono-num text-xs text-[#f5b942] font-bold">→</span>
                        ) : null}
                      </React.Fragment>
                    ))}
                    {hasCollision ? (
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-[#f5b942]/20 text-[#fde68a] font-mono-num text-[9.5px] font-bold">
                        CHAIN {b.chainLength}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
