export const MAX_NAME_BYTES = 24;
export const MAX_SAFE_SEED = Number.MAX_SAFE_INTEGER;
const MAX_SAFE_SEED_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const UTF8_ENCODER = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

export function getUtf8ByteLength(str = '') {
  const s = String(str);
  if (UTF8_ENCODER) return UTF8_ENCODER.encode(s).length;
  return s.length;
}

export function validatePlayerName(raw, { required = false } = {}) {
  const trimmed = String(raw ?? '').trim();
  const bytes = getUtf8ByteLength(trimmed);
  if (required && bytes === 0) {
    return { valid: false, bytes, error: 'Name cannot be empty.' };
  }
  if (bytes > MAX_NAME_BYTES) {
    return {
      valid: false,
      bytes,
      error: `Name exceeds ${MAX_NAME_BYTES} UTF-8 bytes (${bytes}/${MAX_NAME_BYTES}).`,
    };
  }
  return { valid: true, bytes, trimmed, error: null };
}

export function parseSeedInput(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { valid: true, value: undefined, error: null };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { valid: false, value: null, error: 'Seed must be a whole integer.' };
  }
  try {
    const big = BigInt(trimmed);
    if (big > MAX_SAFE_SEED_BIGINT || big < -MAX_SAFE_SEED_BIGINT) {
      return {
        valid: false,
        value: null,
        error: `Seed must be within ±${MAX_SAFE_SEED.toLocaleString()}.`,
      };
    }
    return { valid: true, value: Number(big), error: null };
  } catch {
    return { valid: false, value: null, error: 'Invalid integer seed.' };
  }
}

// 4-color high-contrast deck palette (no innate suit passives — suits scale via Relics only)
export const SUIT_META = {
  SPADES: {
    glyph: '♠',
    label: 'Spades',
    textClass: 'text-[#141824]',
    accentClass: 'text-[#cbd5e1]',
    badgeBg: 'bg-slate-800/80 text-slate-200 border-slate-500/40',
  },
  HEARTS: {
    glyph: '♥',
    label: 'Hearts',
    textClass: 'text-[#dc143c]',
    accentClass: 'text-[#ff2e5b]',
    badgeBg: 'bg-rose-950/80 text-rose-300 border-rose-500/40',
  },
  DIAMONDS: {
    glyph: '♦',
    label: 'Diamonds',
    textClass: 'text-[#d95b12]',
    accentClass: 'text-[#fb923c]',
    badgeBg: 'bg-orange-950/80 text-orange-300 border-orange-500/40',
  },
  CLUBS: {
    glyph: '♣',
    label: 'Clubs',
    textClass: 'text-[#0a7a52]',
    accentClass: 'text-[#10e58a]',
    badgeBg: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40',
  },
  CURSE: {
    glyph: '☣',
    label: 'Glitch',
    textClass: 'text-[#d946ef]',
    accentClass: 'text-[#e879f9]',
    badgeBg: 'bg-fuchsia-950/90 text-fuchsia-300 border-fuchsia-500/50',
  },
};

export const ENHANCEMENT_META = {
  REINFORCED: {
    label: 'REINF',
    hint: '+8 bonus Chips',
    badgeClass: 'bg-[#083344] text-[#67e8f9] border-[#22d3ee]/60',
    ringClass: 'ring-2 ring-[#22d3ee]/80',
  },
  FOIL: {
    label: 'FOIL',
    hint: '+12 bonus Chips',
    badgeClass: 'bg-[#451a03] text-[#fde68a] border-[#f5b942]/75',
    ringClass: 'ring-2 ring-[#f5b942]/85',
  },
  VAMPIRIC: {
    label: 'VAMP',
    hint: '+4 Chips · Heals +3 HP when scored',
    badgeClass: 'bg-[#4c0519] text-[#fda4af] border-[#ff2e5b]/70',
    ringClass: 'ring-2 ring-[#ff2e5b]/80',
  },
  GLITCH: {
    label: 'GLITCH',
    hint: '0 Chips · Burns 3 HP if held at end of turn',
    badgeClass: 'bg-fuchsia-950 text-fuchsia-200 border-fuchsia-400/70',
    ringClass: 'ring-2 ring-fuchsia-500/85',
  },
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
  if (!relic) return { text: '?', shortText: '?', tone: 'neutral' };
  switch (relic.effect) {
    case 'ADD_CHIPS':
      return { text: `+${relic.value} CHIPS`, shortText: `+${relic.value}`, tone: 'chips' };
    case 'X_MULT':
      return { text: `×${relic.value} MULT`, shortText: `×${relic.value}`, tone: 'xmult' };
    case 'ADD_MULT':
      return { text: `+${relic.value} MULT`, shortText: `+${relic.value}M`, tone: 'mult' };
    case 'ADD_SCORE':
      return { text: `+${relic.value} PWR`, shortText: `+${relic.value}`, tone: 'gold' };
    case 'SUIT_CHIPS': {
      const glyph = relic.suit && SUIT_META[relic.suit] ? SUIT_META[relic.suit].glyph : '';
      return { text: `+${relic.value} ${glyph}`, shortText: `+${relic.value}${glyph}`, tone: 'chips' };
    }
    case 'SMALL_HAND_X':
      return { text: `×${relic.value} ≤3`, shortText: `×${relic.value}`, tone: 'xmult' };
    case 'HELD_CHIPS':
      return { text: `+${relic.value}/HELD`, shortText: `+${relic.value}H`, tone: 'emerald' };
    case 'GUARD_BONUS':
      return { text: `+${relic.value} BLK`, shortText: `+${relic.value}🛡`, tone: 'chips' };
    case 'SHIELD_BASH':
      return { text: `BLK×${relic.value}`, shortText: `×${relic.value}🛡`, tone: 'xmult' };
    case 'VAMPIRIC_SURGE':
      return { text: `♥ +${relic.value}M`, shortText: `+${relic.value}♥`, tone: 'mult' };
    case 'HOLD_STACK_SYNERGY':
      return { text: `+${relic.value}/HOLD`, shortText: `+${relic.value}S`, tone: 'violet' };
    case 'SORTED_BONUS':
      return { text: `SORT +${relic.value}M`, shortText: `+${relic.value}↕`, tone: 'emerald' };
    case 'GOLD_POWER':
      return { text: `+${relic.value}/5g`, shortText: `+${relic.value}g`, tone: 'gold' };
    case 'START_SHIELD':
      return { text: `+${relic.value} BLK`, shortText: `+${relic.value}🛡`, tone: 'chips' };
    default:
      return { text: `${relic.value}`, shortText: `${relic.value}`, tone: 'neutral' };
  }
}

export function getEventPillText(event) {
  if (!event) return '';
  if (event.type === 'CARD_DEBUFFED') return 'DEBUFFED';
  if (event.type === 'RELIC_IDLE') return 'IDLE';
  if (event.type === 'SHIELD_GAIN') return `+${event.deltaScore} BLK`;
  if (event.type === 'HEAL') return `+${event.deltaScore} HP`;
  if (event.type === 'GOLD_BONUS') return `+${event.deltaScore}g`;
  if (event.type === 'ENEMY_HIT') return `-${event.deltaScore}`;
  if (event.type === 'GLITCH_BURN') return `${event.deltaScore} HP`;
  if (event.op === 'X_MULT') return `×${event.deltaMult}`;
  if (event.op === 'ADD_MULT') return `+${event.deltaMult}M`;
  if (event.op === 'ADD_CHIPS') return `+${event.deltaChips}`;
  if (event.op === 'ADD_SCORE') return `+${event.deltaScore}`;
  if (event.op === 'BASE') return `${event.deltaChips} × ${event.deltaMult}`;
  if (event.deltaScore > 0) return `+${event.deltaScore}`;
  if (event.deltaScore < 0) return `${event.deltaScore}`;
  return event.label || event.type;
}

export const NODE_STYLE = {
  START: { border: '#22d3ee', fill: '#0b2230', badge: 'START', text: '#67e8f9' },
  COMBAT: { border: '#cbd5e1', fill: '#171f33', badge: 'COMBAT', text: '#f1f5f9' },
  SHOP: { border: '#f5b942', fill: '#2c200a', badge: 'SHOP', text: '#fcd34d' },
  ELITE: { border: '#c084fc', fill: '#27123c', badge: 'ELITE', text: '#e9d5ff' },
  BOSS: { border: '#ff2e5b', fill: '#3a0a19', badge: 'BOSS', text: '#fda4af' },
  CAMPFIRE: { border: '#fb923c', fill: '#2e1509', badge: 'CAMP', text: '#fdba74' },
  EVENT: { border: '#38bdf8', fill: '#0a2136', badge: 'EVENT', text: '#7dd3fc' },
  TREASURE: { border: '#10e58a', fill: '#08291d', badge: 'LOOT', text: '#6ee7b7' },
};
