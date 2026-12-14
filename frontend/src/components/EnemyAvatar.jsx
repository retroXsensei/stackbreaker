import React, { memo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Swords,
  Shield,
  Flame,
  RefreshCw,
  Skull,
  AlertOctagon,
  Zap,
  Droplets,
} from 'lucide-react';

function pickSilhouetteVariant(enemy, combat) {
  const name = (enemy?.name || '').toLowerCase();
  const arch = (enemy?.archetype || '').toUpperCase();

  if (combat?.isBoss || enemy?.tier === 3) {
    if (name.includes('null') || name.includes('sovereign')) return 'boss-sovereign';
    if (name.includes('tyrant') || name.includes('stack')) return 'boss-tyrant';
    return 'boss-compiler';
  }
  if (combat?.isElite || enemy?.tier === 2) {
    if (
      arch === 'CORRUPTOR' ||
      name.includes('weaver') ||
      name.includes('wraith') ||
      name.includes('reaper') ||
      name.includes('hydra') ||
      name.includes('matriarch')
    ) {
      return 'elite-phantom';
    }
    return 'elite-warden';
  }
  if (arch === 'SENTINEL') return 'sentinel';
  if (arch === 'CORRUPTOR') return 'corruptor';
  if (arch === 'VAMPIRE') return 'vampire';
  return 'bruiser';
}

function SilhouetteSVG({ variant, size = 112 }) {
  switch (variant) {
    case 'boss-compiler':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Crowned Industrial Iron Compiler Helm */}
          <path
            d="M24 46 L14 18 L38 34 L48 10 L60 28 L72 10 L82 34 L106 18 L96 46 L102 82 L82 104 L60 110 L38 104 L18 82 Z"
            fill="#120914"
            stroke="#ff2e5b"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M32 50 L60 36 L88 50 L84 82 L60 96 L36 82 Z"
            fill="#1f0d1b"
            stroke="#f5b942"
            strokeWidth="1.8"
            strokeOpacity="0.7"
          />
          {/* Molten Furnace Visor */}
          <polygon points="36,56 56,62 52,69 34,63" fill="#ff2e5b" />
          <polygon points="84,56 64,62 68,69 86,63" fill="#ff2e5b" />
          {/* Furnace Grate */}
          <rect x="44" y="76" width="32" height="12" rx="3" fill="#09060c" stroke="#ff2e5b" strokeWidth="1.5" />
          <line x1="52" y1="76" x2="52" y2="88" stroke="#f5b942" strokeWidth="2" />
          <line x1="60" y1="76" x2="60" y2="88" stroke="#f5b942" strokeWidth="2" />
          <line x1="68" y1="76" x2="68" y2="88" stroke="#f5b942" strokeWidth="2" />
          {/* Crown Core */}
          <polygon points="60,20 66,31 60,38 54,31" fill="#f5b942" />
        </svg>
      );

    case 'boss-sovereign':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Floating Orbital Shards */}
          <polygon points="10,48 20,38 18,62" fill="#22d3ee" opacity="0.85" />
          <polygon points="110,48 100,38 102,62" fill="#22d3ee" opacity="0.85" />
          {/* Fractured Monarch Mask */}
          <path
            d="M34 26 L48 12 L60 22 L72 12 L86 26 L94 64 L76 102 L60 112 L44 102 L26 64 Z"
            fill="#0d1022"
            stroke="#c084fc"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M60 24 L60 108" stroke="#22d3ee" strokeWidth="1.4" strokeOpacity="0.45" strokeDasharray="4 4" />
          {/* Sovereign Halo Eye */}
          <polygon points="60,44 82,60 60,76 38,60" fill="#1b0e2e" stroke="#22d3ee" strokeWidth="2.2" />
          <circle cx="60" cy="60" r="8" fill="#ff2e5b" />
          <circle cx="60" cy="60" r="3" fill="#fef3c7" />
          {/* Crown Spikes */}
          <polygon points="48,12 54,28 42,26" fill="#f5b942" />
          <polygon points="72,12 78,26 66,28" fill="#f5b942" />
        </svg>
      );

    case 'boss-tyrant':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Towering Stack Tyrant Monolith Crown */}
          <path
            d="M22 30 L38 10 L52 24 L60 6 L68 24 L82 10 L98 30 L90 92 L60 112 L30 92 Z"
            fill="#140812"
            stroke="#ff2e5b"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Stacked Reactor Plates */}
          <rect x="34" y="40" width="52" height="10" rx="2" fill="#2b0d1f" stroke="#f5b942" strokeWidth="1.6" />
          <rect x="38" y="56" width="44" height="10" rx="2" fill="#2b0d1f" stroke="#ff2e5b" strokeWidth="1.8" />
          <rect x="44" y="72" width="32" height="10" rx="2" fill="#2b0d1f" stroke="#22d3ee" strokeWidth="1.6" />
          {/* Blazing Core */}
          <polygon points="60,34 72,61 60,88 48,61" fill="#ff2e5b" opacity="0.9" />
          <polygon points="60,44 66,61 60,78 54,61" fill="#fef08a" />
        </svg>
      );

    case 'elite-warden':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Crystalline Armored Elite Warden */}
          <path
            d="M28 38 L16 22 L40 28 L60 12 L80 28 L104 22 L92 38 L96 76 L60 106 L24 76 Z"
            fill="#140f26"
            stroke="#c084fc"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon points="60,24 84,48 76,84 60,96 44,84 36,48" fill="#1e1338" stroke="#f5b942" strokeWidth="1.6" strokeOpacity="0.8" />
          {/* Dual Crystalline Eyes */}
          <polygon points="40,54 56,58 52,65 38,60" fill="#22d3ee" />
          <polygon points="80,54 64,58 68,65 82,60" fill="#22d3ee" />
          <polygon points="60,68 66,79 60,86 54,79" fill="#f5b942" />
        </svg>
      );

    case 'elite-phantom':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Spectral Executioner Cowl */}
          <path
            d="M60 12 L94 36 L102 80 L76 104 L60 94 L44 104 L18 80 L26 36 Z"
            fill="#130a24"
            stroke="#a855f7"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M60 24 L82 46 L74 84 L60 94 L46 84 L38 46 Z" fill="#090514" stroke="#e879f9" strokeWidth="1.4" strokeOpacity="0.65" />
          {/* Tri-Eye Glitch Crest */}
          <polygon points="60,40 65,48 60,54 55,48" fill="#ff2e5b" />
          <polygon points="42,58 55,62 50,68 39,64" fill="#e879f9" />
          <polygon points="78,58 65,62 70,68 81,64" fill="#e879f9" />
        </svg>
      );

    case 'sentinel':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Hexagonal Vault Turret Sentinel */}
          <polygon
            points="60,14 96,34 96,82 60,104 24,82 24,34"
            fill="#0e172a"
            stroke="#22d3ee"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon
            points="60,26 84,40 84,76 60,90 36,76 36,40"
            fill="#15233d"
            stroke="#67e8f9"
            strokeWidth="1.4"
            strokeOpacity="0.65"
          />
          {/* Cobalt Visor Slit */}
          <rect x="34" y="52" width="52" height="12" rx="4" fill="#070d19" stroke="#22d3ee" strokeWidth="1.8" />
          <rect x="42" y="55" width="36" height="6" rx="2" fill="#22d3ee" />
          {/* Armor Rivets */}
          <circle cx="60" cy="34" r="3" fill="#94a3b8" />
          <circle cx="60" cy="82" r="3" fill="#94a3b8" />
        </svg>
      );

    case 'corruptor':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Fractured Phantom Syndicate Mask */}
          <path
            d="M32 24 L60 16 L88 24 L96 62 L78 98 L60 106 L42 98 L24 62 Z"
            fill="#1a0b26"
            stroke="#d946ef"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Asymmetric Glitch Shards */}
          <polygon points="36,48 56,44 52,58 34,56" fill="#e879f9" />
          <polygon points="86,52 64,56 68,66 84,60" fill="#22d3ee" />
          <path d="M44 78 L54 72 L62 82 L72 74 L78 80" fill="none" stroke="#ff2e5b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'vampire':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Sharp Nocturnal Predator Cowl */}
          <path
            d="M24 30 L42 18 L60 32 L78 18 L96 30 L88 78 L60 106 L32 78 Z"
            fill="#1c0812"
            stroke="#fb7185"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Piercing Ruby Eyes */}
          <polygon points="38,52 55,60 44,64" fill="#ff2e5b" />
          <polygon points="82,52 65,60 76,64" fill="#ff2e5b" />
          {/* Twin Fangs */}
          <polygon points="48,76 53,90 56,76" fill="#f6f1e7" />
          <polygon points="72,76 67,90 64,76" fill="#f6f1e7" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
          {/* Jagged Horned Brute Helm */}
          <path
            d="M16 28 L34 40 L44 22 L60 28 L76 22 L86 40 L104 28 L94 64 L82 98 L60 106 L38 98 L26 64 Z"
            fill="#1a1116"
            stroke="#f97316"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M36 44 L60 36 L84 44 L78 86 L60 94 L42 86 Z" fill="#271419" stroke="#ff2e5b" strokeWidth="1.5" strokeOpacity="0.65" />
          {/* Crimson Visor */}
          <polygon points="36,54 57,60 54,68 36,63" fill="#ff2e5b" />
          <polygon points="84,54 63,60 66,68 84,63" fill="#ff2e5b" />
          {/* Steel Jaw */}
          <path d="M46 78 L60 84 L74 78" fill="none" stroke="#f5b942" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
}

function getIntentVisual(intent) {
  if (!intent) return null;
  switch (intent.effect) {
    case 'ARMOR':
      return {
        icon: Shield,
        bg: 'bg-[#0b273b]/95 border-[#38bdf8] border-b-[#075985]',
        text: 'text-[#7dd3fc]',
        value: `+${intent.value}`,
      };
    case 'CURSE':
      return {
        icon: AlertOctagon,
        bg: 'bg-[#2a0c3b]/95 border-[#d946ef] border-b-[#701a75]',
        text: 'text-[#f0abfc]',
        value: `+${intent.value}`,
      };
    case 'ROTATE':
      return {
        icon: RefreshCw,
        bg: 'bg-[#331f08]/95 border-[#f5b942] border-b-[#78350f]',
        text: 'text-[#fde68a]',
        value: `×${intent.value}`,
      };
    case 'SIPHON':
      return {
        icon: Droplets,
        bg: 'bg-[#360a1b]/95 border-[#ff2e5b] border-b-[#881337]',
        text: 'text-[#fda4af]',
        value: `${intent.value}`,
      };
    case 'SHATTER':
    case 'DRAIN':
      return {
        icon: Zap,
        bg: 'bg-[#360a1b]/95 border-[#fb923c] border-b-[#9a3412]',
        text: 'text-[#fdba74]',
        value: `${intent.value}`,
      };
    default:
      return {
        icon: Swords,
        bg: 'bg-[#380b18]/95 border-[#ff2e5b] border-b-[#881337]',
        text: 'text-[#ffe4e6]',
        value: `${intent.value}`,
      };
  }
}

export const EnemyAvatar = memo(function EnemyAvatar({
  combat,
  nextIntent,
  activeDebuff,
  activeEvent,
  compact = false,
}) {
  const [intentHovered, setIntentHovered] = useState(false);
  const [debuffHovered, setDebuffHovered] = useState(false);
  const reduceMotion = useReducedMotion();

  const enemy = combat?.enemy;
  const enemyHp = Math.max(0, enemy?.hp ?? 0);
  const enemyMaxHp = Math.max(1, enemy?.maxHp ?? combat?.targetScore ?? 260);
  const enemyArmor = enemy?.armor ?? 0;
  const enemyEnrage = enemy?.enrage ?? 0;
  const enemyHpPct = Math.min(100, Math.round((enemyHp / enemyMaxHp) * 100));

  const variant = pickSilhouetteVariant(enemy, combat);
  const isBoss = Boolean(combat?.isBoss);
  const isElite = Boolean(combat?.isElite);

  const isHit = activeEvent?.type === 'ENEMY_HIT';
  const isEnemyTurn =
    activeEvent?.type === 'BOSS_INTENT' || activeEvent?.type === 'GLITCH_BURN';
  const isDefeated =
    activeEvent?.type === 'BLIND_CLEARED' || activeEvent?.type === 'BOSS_DEFEATED';

  const intentVis = getIntentVisual(nextIntent);
  const IntentIcon = intentVis?.icon || Swords;
  const avatarSize = compact ? (isBoss ? 102 : 88) : isBoss ? 138 : 118;

  return (
    <div
      data-testid="enemy-stage"
      className="relative flex flex-col items-center justify-center shrink-0 select-none"
    >
      {/* Floating Silhouette + Next Intent + Active Debuff Medallion */}
      <div className="relative flex items-center justify-center">
        {/* Soft aura glow behind Boss / Elite */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full blur-2xl"
          style={{
            width: `${avatarSize + 36}px`,
            height: `${avatarSize + 24}px`,
            background: isBoss
              ? 'radial-gradient(circle, rgba(255,46,91,0.34) 0%, transparent 72%)'
              : isElite
                ? 'radial-gradient(circle, rgba(168,85,247,0.3) 0%, transparent 72%)'
                : 'radial-gradient(circle, rgba(34,211,238,0.16) 0%, transparent 72%)',
          }}
        />

        {/* Animated Enemy Silhouette */}
        <motion.div
          animate={
            isDefeated
              ? { scale: 1.18, opacity: 0, filter: 'brightness(2)' }
              : isHit
                ? {
                    x: [0, -14, 12, -8, 5, 0],
                    scale: [1, 0.94, 1.04, 1],
                    filter: ['brightness(2.4)', 'brightness(1.4)', 'brightness(1)'],
                  }
                : isEnemyTurn
                  ? {
                      y: [0, 14, -4, 0],
                      scale: [1, 1.12, 1],
                    }
                  : reduceMotion
                    ? { y: 0, x: 0, scale: 1 }
                    : { y: [0, -5, 0], x: 0, scale: 1 }
          }
          transition={
            isDefeated
              ? { duration: 0.36, ease: [0.23, 1, 0.32, 1] }
              : isHit
                ? { duration: 0.3, ease: 'easeOut' }
                : isEnemyTurn
                  ? { duration: 0.32, ease: [0.23, 1, 0.32, 1] }
                  : { duration: 3.1, repeat: Infinity, ease: 'easeInOut' }
          }
          className="relative z-10"
        >
          <SilhouetteSVG variant={variant} size={avatarSize} />
        </motion.div>

        {/* Floating Damage Number Pop on Enemy Hit */}
        <AnimatePresence>
          {isHit ? (
            <motion.div
              key={`enemy-dmg-${activeEvent.seq}`}
              initial={{ opacity: 0, y: 10, scale: 0.75 }}
              animate={{ opacity: 1, y: -36, scale: 1.18 }}
              exit={{ opacity: 0, y: -56, scale: 0.9 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-40 font-display font-bold text-2xl text-[#ff2e5b] whitespace-nowrap"
              style={{
                textShadow: '0 2px 0 #09060e, 0 0 18px rgba(255,46,91,0.85)',
              }}
            >
              -{activeEvent.deltaScore}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Floating Next Intent Emblem (upper-right beside avatar) */}
        {nextIntent && intentVis ? (
          <div
            data-testid="enemy-intent"
            onMouseEnter={() => setIntentHovered(true)}
            onMouseLeave={() => setIntentHovered(false)}
            className="absolute -right-16 @sm:-right-20 top-2 z-20"
          >
            <motion.div
              animate={isEnemyTurn ? { scale: [1, 1.22, 1] } : { scale: 1 }}
              transition={{ duration: 0.28 }}
              className={`px-2.5 py-1.5 rounded-xl border-2 border-b-[4px] flex items-center gap-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.6)] cursor-help ${intentVis.bg} ${intentVis.text}`}
            >
              <IntentIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono-num font-bold text-sm leading-none">
                {intentVis.value}
              </span>
            </motion.div>

            {/* Tight 1-line hover tooltip */}
            <AnimatePresence>
              {intentHovered ? (
                <motion.div
                  initial={{ opacity: 0, y: 4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 2, scale: 0.97 }}
                  transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 px-2.5 py-1.5 rounded-lg bg-[#090d18]/96 border border-white/20 shadow-2xl whitespace-nowrap"
                >
                  <div className="font-display font-bold text-xs text-[#f6f1e7]">
                    {nextIntent.name}
                  </div>
                  <div className="text-[11px] text-[#a6b5cc]">{nextIntent.description}</div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ) : null}

        {/* Tiny Circular Active Debuff Medallion (left beside avatar, ONLY when active) */}
        {activeDebuff ? (
          <div
            data-testid="active-debuff-badge"
            onMouseEnter={() => setDebuffHovered(true)}
            onMouseLeave={() => setDebuffHovered(false)}
            className="absolute -left-12 @sm:-left-14 top-2 z-20"
          >
            <div className="w-9 h-9 rounded-full bg-[#380b18]/95 border-2 border-[#ff2e5b] border-b-[3px] border-b-[#881337] flex items-center justify-center text-[#fda4af] shadow-[0_6px_16px_rgba(255,46,91,0.38)] cursor-help">
              <Skull className="w-4 h-4" />
            </div>

            <AnimatePresence>
              {debuffHovered ? (
                <motion.div
                  initial={{ opacity: 0, y: 4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 2, scale: 0.97 }}
                  transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 px-2.5 py-1.5 rounded-lg bg-[#1d0812]/98 border border-[#ff2e5b]/60 shadow-2xl whitespace-nowrap"
                >
                  <div className="font-display font-bold text-xs text-[#fda4af]">
                    {activeDebuff.name}
                  </div>
                  <div className="text-[11px] text-[#f6f1e7]/85">{activeDebuff.description}</div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ) : null}
      </div>

      {/* Anchored Enemy Nameplate + Thick Dramatic HP Bar */}
      <div className={`flex flex-col items-center gap-1 -mt-1 ${compact ? 'w-[250px]' : 'w-[300px]'}`}>
        <div className="w-full flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2
              className={`font-display font-bold tracking-wide text-[#f6f1e7] truncate leading-none ${
                compact ? 'text-sm' : 'text-base'
              }`}
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.8)' }}
            >
              {enemy?.name || 'Enemy'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 font-mono-num text-[11px] font-bold">
            {enemyEnrage > 0 ? (
              <span
                data-testid="enemy-enrage"
                title={`Enrage +${enemyEnrage} ATK`}
                className="px-1.5 py-0.5 rounded bg-[#431407]/90 border border-[#f97316]/70 text-[#fdba74] inline-flex items-center gap-0.5"
              >
                <Flame className="w-3 h-3" />+{enemyEnrage}
              </span>
            ) : null}
            {enemyArmor > 0 ? (
              <span
                title="Enemy Armor (absorbs damage first)"
                className="px-1.5 py-0.5 rounded bg-[#0c273b]/90 border border-[#38bdf8]/60 text-[#7dd3fc] inline-flex items-center gap-0.5"
              >
                <Shield className="w-3 h-3" />
                {enemyArmor}
              </span>
            ) : null}
          </div>
        </div>

        {/* Dramatic HP Bar */}
        <div className="relative w-full h-4 rounded-full bg-[#090c16]/95 border border-white/18 border-b-2 border-b-black overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.6)]">
          <motion.div
            className="h-full rounded-full"
            animate={{ width: `${enemyHpPct}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            style={{
              background: isBoss
                ? 'linear-gradient(90deg, #e11d48 0%, #ff2e5b 55%, #f97316 100%)'
                : isElite
                  ? 'linear-gradient(90deg, #9333ea 0%, #c084fc 50%, #ff2e5b 100%)'
                  : 'linear-gradient(90deg, #dc2626 0%, #f43f5e 65%, #fb7185 100%)',
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center font-mono-num text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {enemyHp.toLocaleString()} / {enemyMaxHp.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
});
