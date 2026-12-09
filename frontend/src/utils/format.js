export const SUIT_META = {
  SPADES: { glyph: '♠', label: 'Spades', textClass: 'text-[#161a24]', accentClass: 'text-[#94a3b8]', badgeBg: 'bg-slate-800/80 text-slate-200 border-slate-500/40' },
  HEARTS: { glyph: '♥', label: 'Hearts', textClass: 'text-[#d91c48]', accentClass: 'text-[#ff2e5b]', badgeBg: 'bg-rose-950/80 text-rose-300 border-rose-500/40' },
  DIAMONDS: { glyph: '♦', label: 'Diamonds', textClass: 'text-[#e05a19]', accentClass: 'text-[#fb923c]', badgeBg: 'bg-orange-950/80 text-orange-300 border-orange-500/40' },
  CLUBS: { glyph: '♣', label: 'Clubs', textClass: 'text-[#0c7a57]', accentClass: 'text-[#10e58a]', badgeBg: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40' },
};

export const HAND_LABELS = {
  HIGH_CARD: 'High Card',
  PAIR: 'Pair',
  TWO_PAIR: 'Two Pair',
  THREE_OF_A_KIND: 'Three of a Kind',
  STRAIGHT: 'Straight',
  FLUSH: 'Flush',
  FULL_HOUSE: 'Full House',
  FOUR_OF_A_KIND: 'Four of a Kind',
  STRAIGHT_FLUSH: 'Straight Flush',
};

export function formatHandName(name) {
  if (!name) return '';
  return HAND_LABELS[name] || name.replace(/_/g, ' ');
}

export function getRelicOperatorBadge(relic) {
  if (!relic) return { text: '?', tone: 'neutral' };
  switch (relic.effect) {
    case 'ADD_CHIPS':
      return { text: `+${relic.value} CHIPS`, tone: 'chips' };
    case 'X_MULT':
      return { text: `×${relic.value} MULT`, tone: 'xmult' };
    case 'ADD_MULT':
      return { text: `+${relic.value} MULT`, tone: 'mult' };
    case 'ADD_SCORE':
      return { text: `+${relic.value} SCORE`, tone: 'gold' };
    case 'SUIT_CHIPS': {
      const glyph = relic.suit && SUIT_META[relic.suit] ? SUIT_META[relic.suit].glyph : '';
      return { text: `+${relic.value} ${glyph}`, tone: 'chips' };
    }
    case 'SMALL_HAND_X':
      return { text: `×${relic.value} ≤3`, tone: 'xmult' };
    case 'HELD_CHIPS':
      return { text: `+${relic.value}/HELD`, tone: 'emerald' };
    default:
      return { text: `${relic.value}`, tone: 'neutral' };
  }
}

export function getEventPillText(event) {
  if (!event) return '';
  if (event.type === 'CARD_DEBUFFED') return 'DEBUFFED (0)';
  if (event.type === 'RELIC_IDLE') return 'IDLE';
  if (event.op === 'X_MULT') return `×${event.deltaMult}`;
  if (event.op === 'ADD_MULT') return `+${event.deltaMult} MULT`;
  if (event.op === 'ADD_CHIPS') return `+${event.deltaChips} CHIPS`;
  if (event.op === 'ADD_SCORE') return `+${event.deltaScore} PTS`;
  if (event.op === 'BASE') return `${event.deltaChips} × ${event.deltaMult}`;
  if (event.deltaScore > 0) return `+${event.deltaScore}`;
  if (event.deltaScore < 0) return `${event.deltaScore}`;
  return event.label || event.type;
}

export const NODE_STYLE = {
  START: { border: '#22d3ee', fill: '#0b2230', badge: 'START', text: '#67e8f9' },
  COMBAT: { border: '#e2e8f0', fill: '#171d2c', badge: 'COMBAT', text: '#f1f5f9' },
  SHOP: { border: '#f5b942', fill: '#2a1f0b', badge: 'SHOP', text: '#fcd34d' },
  ELITE: { border: '#c084fc', fill: '#261238', badge: 'ELITE', text: '#e9d5ff' },
  BOSS: { border: '#ff2e5b', fill: '#360a18', badge: 'BOSS', text: '#fda4af' },
};
