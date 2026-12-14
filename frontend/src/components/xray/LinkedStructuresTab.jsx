import React, { memo } from 'react';
import { motion } from 'framer-motion';
import { Link2, RefreshCw, Layers, Archive, ArrowDownToLine, Database } from 'lucide-react';
import { getRelicOperatorBadge, SUIT_META } from '../../utils/format';

export const LinkedStructuresTab = memo(function LinkedStructuresTab({
  relicList,
  bossWheel,
  deckCount = 0,
  discardCount = 0,
  discardTop = [],
  holdStack = [],
  holdLimit = 3,
  masterDeck = [],
}) {
  const deckPreview = masterDeck.slice(0, 10);
  const glitchInDeck = masterDeck.filter((c) => c.enhancement === 'GLITCH' || c.suit === 'CURSE').length;
  const links = relicList?.links || [];
  const wheel = bossWheel?.wheel || [];
  const cx = 150;
  const cy = 98;
  const radius = 64;

  return (
    <div className="space-y-3.5">
      {/* 1. Relic Doubly Linked List */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#f5b942]" />
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              Relic Doubly Linked List
            </span>
          </div>
          <span className="font-mono-num text-[11px] text-[#94a3b8]">
            size={relicList?.size ?? 0} · head={relicList?.headIndex ?? -1} · tail={relicList?.tailIndex ?? -1}
          </span>
        </div>

        <div className="overflow-x-auto slim-scroll pb-1.5">
          {links.length === 0 ? (
            <div className="text-xs font-mono-num text-[#94a3b8] py-4 text-center">
              HEAD → NULL
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-max py-1">
              <span className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 font-mono-num text-[10px] text-[#94a3b8]">
                NULL
              </span>
              <span className="font-mono-num text-xs text-[#94a3b8]">←</span>

              {links.map((node, idx) => {
                const badge = getRelicOperatorBadge(node.relic);
                const prevLabel = node.prevIndex === -1 ? 'NULL' : `#${node.prevIndex}`;
                const nextLabel = node.nextIndex === -1 ? 'NULL' : `#${node.nextIndex}`;

                return (
                  <React.Fragment key={node.relic.id}>
                    <motion.div
                      layout
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="rounded-lg bg-[#0d1424] border border-[#f5b942]/45 px-2.5 py-2 min-w-[138px] shadow-md"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num text-[#94a3b8] mb-1">
                        <span className="text-[#22d3ee]">prev:{prevLabel}</span>
                        <span className="text-[#f5b942]">next:{nextLabel}</span>
                      </div>
                      <div className="font-display font-bold text-xs text-[#f4efe6] truncate">
                        [{node.index}] {node.relic.name}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num">
                        <span className="text-[#10e58a] font-bold">{badge.text}</span>
                        {idx === 0 ? (
                          <span className="px-1 rounded bg-[#22d3ee]/20 text-[#67e8f9]">HEAD</span>
                        ) : idx === links.length - 1 ? (
                          <span className="px-1 rounded bg-[#ff2e5b]/20 text-[#fda4af]">TAIL</span>
                        ) : null}
                      </div>
                    </motion.div>

                    {idx < links.length - 1 ? (
                      <span className="font-mono-num text-sm text-[#f5b942] font-bold">⇄</span>
                    ) : null}
                  </React.Fragment>
                );
              })}

              <span className="font-mono-num text-xs text-[#94a3b8]">→</span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 font-mono-num text-[10px] text-[#94a3b8]">
                NULL
              </span>
            </div>
          )}
        </div>
        <div className="text-[11px] text-[#94a3b8]">
          Swap relics on the live shelf to watch `prev` / `next` pointers re-link immediately.
        </div>
      </div>

      {/* 2. Boss Debuff Circular Linked List Ring */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#ff2e5b]" />
            <span className="font-display font-bold text-sm text-[#f4efe6]">
              Elite &amp; Boss Debuff Wheel (Circular Linked List)
            </span>
          </div>
          <span
            className={`px-2 py-0.5 rounded font-mono-num text-[10px] font-bold border ${
              bossWheel?.active
                ? 'bg-[#ff2e5b]/20 text-[#fda4af] border-[#ff2e5b]/50'
                : 'bg-white/[0.05] text-[#94a3b8] border-white/12'
            }`}
          >
            {bossWheel?.active ? 'ACTIVE CURSOR' : 'STANDBY'}
          </span>
        </div>

        <div className="grid grid-cols-1 @[420px]:grid-cols-12 gap-3 items-center">
          <div className="@[420px]:col-span-7 bg-[#050810] rounded-lg border border-white/[0.08] p-1">
            {wheel.length === 0 ? (
              <div className="h-[192px] flex items-center justify-center text-xs font-mono-num text-[#94a3b8] px-4 text-center">
                Enter an Elite (3 debuffs) or Boss (4 debuffs) fight to populate the Circular Linked List wheel.
              </div>
            ) : (
              <svg viewBox="0 0 300 196" className="w-full h-[192px]">
                {/* Base dashed cycle ring */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke="rgba(255,46,91,0.32)"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                {/* Center label */}
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  CLL RING
                </text>
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  fill="#fda4af"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {wheel.length} NODES
                </text>

                {wheel.map((debuff, idx) => {
                  const angle = -Math.PI / 2 + (idx / wheel.length) * Math.PI * 2;
                  const x = cx + Math.cos(angle) * radius;
                  const y = cy + Math.sin(angle) * radius;
                  const isActive =
                    idx === 0 || (bossWheel?.current && debuff.id === bossWheel.current.id);
                  return (
                    <g key={debuff.id} transform={`translate(${x}, ${y})`}>
                      <circle
                        r={isActive ? 22 : 17}
                        fill={isActive ? '#3b0b19' : '#0f1626'}
                        stroke={isActive ? '#ff2e5b' : '#475569'}
                        strokeWidth={isActive ? 2.5 : 1.5}
                      />
                      <text
                        y={3}
                        textAnchor="middle"
                        fill={isActive ? '#ffe4e6' : '#cbd5e1'}
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {isActive ? 'CUR' : `N${idx}`}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          <div className="@[420px]:col-span-5 space-y-1.5">
            {wheel.length > 0 ? (
              wheel.map((d, idx) => {
                const isActive = idx === 0;
                return (
                  <div
                    key={d.id}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs ${
                      isActive
                        ? 'bg-[#ff2e5b]/16 border-[#ff2e5b]/60 text-[#ffe4e6]'
                        : 'bg-white/[0.03] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    <div className="font-mono-num text-[10px] font-bold">
                      {isActive ? '● ACTIVE CURSOR' : `→ NEXT +${idx}`}
                    </div>
                    <div className="font-display font-semibold text-xs truncate">{d.name}</div>
                  </div>
                );
              })
            ) : (
              <div className="text-xs text-[#94a3b8] leading-relaxed">
                Rotates one pointer hop (`cur = cur-&gt;next`) after every non-lethal hand in Elite and Boss combat. Wheel Spin intents add an extra hop.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Persistent Master Deck (SLL across rooms & acts) */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-sm text-[#f4efe6] inline-flex items-center gap-2">
            <Database className="w-4 h-4 text-[#a78bfa]" />
            Master Deck (SinglyLinkedList)
          </span>
          <span className="font-mono-num text-[11px] text-[#94a3b8]">
            size={masterDeck.length} · glitch={glitchInDeck}
          </span>
        </div>
        <div className="overflow-x-auto slim-scroll pb-1">
          <div className="flex items-center gap-1 min-w-max font-mono-num text-[10px]">
            <span className="px-1.5 py-1 rounded bg-[#a78bfa]/15 border border-[#a78bfa]/40 text-[#c4b5fd]">HEAD</span>
            {deckPreview.map((card) => {
              const glitch = card.enhancement === 'GLITCH' || card.suit === 'CURSE';
              const suit = glitch ? SUIT_META.CURSE : SUIT_META[card.suit] || SUIT_META.SPADES;
              const enhanced = card.enhancement && card.enhancement !== 'NONE' && !glitch;
              return (
                <React.Fragment key={card.id}>
                  <span className="text-[#94a3b8]">→</span>
                  <span
                    className={`px-1.5 py-1 rounded border font-bold ${
                      glitch
                        ? 'bg-fuchsia-950/80 border-fuchsia-500/60 text-fuchsia-300'
                        : enhanced
                          ? 'bg-[#f5b942]/12 border-[#f5b942]/50 text-[#fde68a]'
                          : 'bg-white/[0.05] border-white/12 text-[#cbd5e1]'
                    }`}
                  >
                    {glitch ? 'GLITCH' : card.rankLabel}
                    {!glitch ? <span className={suit.accentClass}>{suit.glyph}</span> : null}
                  </span>
                </React.Fragment>
              );
            })}
            {masterDeck.length > deckPreview.length ? (
              <>
                <span className="text-[#94a3b8]">→</span>
                <span className="px-1.5 py-1 rounded bg-white/[0.04] border border-white/10 text-[#94a3b8]">
                  +{masterDeck.length - deckPreview.length}
                </span>
              </>
            ) : null}
            <span className="text-[#94a3b8]">→</span>
            <span className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/10 text-[#94a3b8]">NULL</span>
          </div>
        </div>
        <div className="text-[11px] text-[#94a3b8]">
          Persists across rooms and acts. Drafts and shop cards insertTail; campfire and shop prunes removeById; Elite
          and Boss Corruptors insertTail Glitch curses. Each fight copies it into a shuffled draw SLL.
        </div>
      </div>

      {/* 4. Hold Stack (LinkedStack, LIFO buffer) */}
      <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-sm text-[#f4efe6] inline-flex items-center gap-2">
            <ArrowDownToLine className="w-4 h-4 text-[#22d3ee]" />
            Hold Stack (LinkedStack)
          </span>
          <span className="font-mono-num text-[11px] text-[#94a3b8]">
            size={holdStack.length}/{holdLimit}
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-mono-num text-[11px]">
          {holdStack.length === 0 ? (
            <span className="text-[#94a3b8]">[ TOP = NULL ]</span>
          ) : (
            holdStack.map((card, i) => {
              const glitch = card.enhancement === 'GLITCH' || card.suit === 'CURSE';
              const suit = glitch ? SUIT_META.CURSE : SUIT_META[card.suit] || SUIT_META.SPADES;
              return (
                <React.Fragment key={card.id}>
                  {i > 0 ? <span className="text-[#94a3b8]">→</span> : null}
                  <span
                    className={`px-2 py-1 rounded border font-bold ${
                      i === 0
                        ? 'bg-[#22d3ee]/18 border-[#22d3ee] text-[#ecfeff]'
                        : 'bg-white/[0.05] border-white/12 text-[#cbd5e1]'
                    }`}
                  >
                    {i === 0 ? 'TOP ' : ''}
                    {glitch ? 'GLITCH' : card.rankLabel}
                    {!glitch ? <span className={suit.accentClass}>{suit.glyph}</span> : null}
                  </span>
                </React.Fragment>
              );
            })
          )}
        </div>
        <div className="text-[11px] text-[#94a3b8]">
          Push stashes a card for a later turn (your hand stays one short until the next draw). Pop returns the top card.
          Cleared when the fight ends.
        </div>
      </div>

      {/* 5. Draw Deck (SLL) & Discard Pile (LinkedStack) */}
      <div className="grid grid-cols-1 @[420px]:grid-cols-2 gap-3">
        <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-xs text-[#f4efe6] inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#22d3ee]" />
              Draw Deck (SLL)
            </span>
            <span className="font-mono-num text-sm font-bold text-[#22d3ee]">{deckCount}</span>
          </div>

          <div className="flex items-center gap-1 font-mono-num text-[10px] text-[#94a3b8] py-2">
            <span className="px-1.5 py-1 rounded bg-[#22d3ee]/15 border border-[#22d3ee]/40 text-[#67e8f9]">
              HEAD
            </span>
            <span>→</span>
            <span className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/10 text-[#cbd5e1]">
              {deckCount} cards
            </span>
            <span>→</span>
            <span className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/10">NULL</span>
          </div>
          <div className="text-[11px] text-[#94a3b8]">
            This fight's shuffled copy. O(1) head pop per draw.
          </div>
        </div>

        <div className="rounded-xl p-3.5 bg-[#080c16]/90 border border-white/12 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-xs text-[#f4efe6] inline-flex items-center gap-1.5">
              <Archive className="w-3.5 h-3.5 text-[#f5b942]" />
              Discard (LinkedStack)
            </span>
            <span className="font-mono-num text-sm font-bold text-[#f5b942]">{discardCount}</span>
          </div>

          <div className="flex flex-wrap gap-1.5 py-1">
            {discardTop.length === 0 ? (
              <span className="text-[11px] font-mono-num text-[#94a3b8]">[ TOP = NULL ]</span>
            ) : (
              discardTop.map((card, i) => {
                const suit = SUIT_META[card.suit] || SUIT_META.SPADES;
                return (
                  <span
                    key={`${card.id}-${i}`}
                    className={`px-2 py-0.5 rounded border font-mono-num text-xs font-bold ${
                      i === 0
                        ? 'bg-[#f5b942]/20 border-[#f5b942] text-[#fde68a]'
                        : 'bg-white/[0.05] border-white/12 text-[#cbd5e1]'
                    }`}
                  >
                    {i === 0 ? 'TOP ' : ''}
                    {card.suit === 'CURSE' ? 'GLITCH' : card.rankLabel}
                    {card.suit !== 'CURSE' ? <span className={suit.accentClass}>{suit.glyph}</span> : null}
                  </span>
                );
              })
            )}
          </div>
          <div className="text-[11px] text-[#94a3b8]">
            LIFO push on play/discard (top 5 shown).
          </div>
        </div>
      </div>
    </div>
  );
});
