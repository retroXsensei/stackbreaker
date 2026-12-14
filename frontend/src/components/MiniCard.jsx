import React, { memo } from 'react';
import { SUIT_META, ENHANCEMENT_META } from '../utils/format';

export function isGlitchCard(card) {
  return Boolean(card && (card.enhancement === 'GLITCH' || card.suit === 'CURSE'));
}

export const MiniCard = memo(function MiniCard({ card, selected = false, onClick, size = 'md', dim = false }) {
  const glitch = isGlitchCard(card);
  const suit = glitch ? SUIT_META.CURSE : SUIT_META[card.suit] || SUIT_META.SPADES;
  const enh = card.enhancement && card.enhancement !== 'NONE' ? ENHANCEMENT_META[card.enhancement] : null;
  const dims = size === 'lg' ? 'w-[76px] h-[106px]' : size === 'sm' ? 'w-[40px] h-[56px]' : 'w-[52px] h-[72px]';
  const rankSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-xs' : 'text-sm';
  const glyphSize = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-base' : 'text-xl';
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? selected : undefined}
      aria-label={onClick ? `${glitch ? 'Glitch curse' : `${card.rankLabel} of ${suit.label}`}${enh ? ` (${card.enhancement})` : ''}` : undefined}
      title={`${glitch ? 'GLITCH' : card.label}${enh ? ` · ${card.enhancement}` : ''} · ${card.chips} chips`}
      className={`relative ${dims} shrink-0 rounded-md border flex flex-col items-center justify-between py-1 transition-[transform,box-shadow,opacity] duration-150 ${
        glitch ? 'bg-[#1a0820] border-fuchsia-500/70' : 'bg-[#f4efe6] border-black/20'
      } ${enh && !glitch ? enh.ringClass : ''} ${
        selected ? 'ring-[3px] ring-[#ff2e5b] -translate-y-1.5 shadow-[0_8px_20px_rgba(255,46,91,0.45)]' : ''
      } ${onClick ? 'cursor-pointer hover:-translate-y-1' : ''} ${dim ? 'opacity-45' : ''}`}
    >
      <span className={`font-display font-bold leading-none ${rankSize} ${suit.textClass}`}>
        {glitch ? 'ERR' : card.rankLabel}
      </span>
      <span className={`leading-none ${glyphSize} ${suit.textClass}`}>{suit.glyph}</span>
      {enh ? (
        <span className={`text-[8px] font-mono-num font-bold px-1 rounded border leading-tight ${enh.badgeClass}`}>
          {enh.label}
        </span>
      ) : (
        <span className="text-[8px] font-mono-num text-black/45 leading-tight">{card.chips}c</span>
      )}
    </Tag>
  );
});

export function DeckGrid({ cards = [], selectedId = null, onSelect, size = 'md' }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {cards.map((card) => (
        <MiniCard
          key={card.id}
          card={card}
          size={size}
          selected={selectedId === card.id}
          onClick={onSelect ? () => onSelect(card.id === selectedId ? null : card.id) : undefined}
        />
      ))}
    </div>
  );
}

export function deckSummary(cards = []) {
  let glitch = 0;
  let enhanced = 0;
  for (const c of cards) {
    if (isGlitchCard(c)) glitch += 1;
    else if (c.enhancement && c.enhancement !== 'NONE') enhanced += 1;
  }
  return { total: cards.length, glitch, enhanced };
}
