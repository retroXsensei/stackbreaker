import React from 'react';
import { motion } from 'framer-motion';
import { Gift, Coins, Heart, Sparkles, SkipForward, Crown } from 'lucide-react';
import { getRelicOperatorBadge } from '../utils/format';
import { MiniCard } from './MiniCard';
import { soundSynth } from '../audio/synth';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export function RewardScreen({ reward, relicCount, relicLimit, onClaim, onSkip, busy }) {
  if (!reward) return null;
  const options = reward.options || [];

  return (
    <div className="h-full w-full flex px-4 @md:px-8 py-4 overflow-y-auto slim-scroll">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[900px] m-auto flex flex-col items-center gap-5"
        data-testid="reward-screen"
      >
        {/* Floating Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#052e16]/95 border-2 border-[#10e58a] border-b-[4px] border-b-[#021a0c] flex items-center justify-center text-[#6ee7b7]">
              {reward.actCleared ? <Crown className="w-5 h-5 text-[#f5b942]" /> : <Gift className="w-5 h-5" />}
            </div>
            <h2
              className="font-display text-2xl @sm:text-3xl font-bold text-[#f6f1e7] tracking-wide"
              style={{ textShadow: '0 4px 16px rgba(0,0,0,0.8)' }}
            >
              {reward.sourceTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#2a1c06]/95 border border-[#f5b942]/65 font-mono-num font-bold text-xs text-[#fde68a] inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-[#f5b942]" />+{reward.goldEarned}g
            </span>
            {reward.actCleared ? (
              <span className="px-3 py-1 rounded-full bg-[#380b18]/95 border border-[#ff2e5b]/70 font-display font-bold text-xs text-[#fda4af]">
                Act {ROMAN[reward.nextAct] || reward.nextAct} Unlocked · +25% HP
              </span>
            ) : null}
          </div>
        </div>

        {/* Collectible Draft Cards */}
        <div
          className={`w-full grid gap-4 ${
            options.length === 3
              ? 'grid-cols-1 @md:grid-cols-3'
              : 'grid-cols-1 @sm:grid-cols-2 max-w-[640px]'
          }`}
        >
          {options.map((opt, i) => {
            const isRelic = opt.kind === 'RELIC';
            const relicsFull = isRelic && relicCount >= relicLimit;
            const badge = isRelic ? getRelicOperatorBadge(opt.relic) : null;
            return (
              <motion.button
                key={`${opt.id}-${opt.name}`}
                type="button"
                disabled={busy || relicsFull}
                onClick={() => {
                  soundSynth.playButtonClick();
                  onClaim(i);
                }}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 * i, duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                whileHover={busy || relicsFull ? undefined : { y: -6, scale: 1.02 }}
                whileTap={busy || relicsFull ? undefined : { scale: 0.98 }}
                className={`text-left rounded-2xl p-5 border-2 border-b-[5px] border-b-black flex flex-col justify-between gap-4 min-h-[210px] shadow-[0_14px_30px_rgba(0,0,0,0.65)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                  isRelic
                    ? 'bg-gradient-to-b from-[#240b16] to-[#11060b] border-[#ff2e5b]/65 hover:border-[#ff2e5b]'
                    : 'bg-gradient-to-b from-[#0d192e] to-[#080e1c] border-[#22d3ee]/50 hover:border-[#67e8f9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-md border ${
                      isRelic
                        ? 'bg-[#380b18] text-[#fda4af] border-[#ff2e5b]/55'
                        : 'bg-[#082c42] text-[#7dd3fc] border-[#22d3ee]/50'
                    }`}
                  >
                    {isRelic ? 'RELIC' : 'CARD'}
                  </span>
                  {badge ? (
                    <span className="text-xs font-mono-num font-bold text-[#fde68a]">
                      {badge.shortText}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-3.5">
                  {isRelic ? (
                    <div className="w-[58px] h-[58px] rounded-xl bg-[#380b18] border-2 border-[#ff2e5b]/70 flex items-center justify-center shrink-0 shadow-lg">
                      <Sparkles className="w-7 h-7 text-[#ff2e5b]" />
                    </div>
                  ) : opt.card ? (
                    <MiniCard card={opt.card} size="lg" />
                  ) : null}
                  <h3 className="font-display font-bold text-lg text-[#f6f1e7] leading-tight">
                    {opt.name}
                  </h3>
                </div>

                <p className="text-xs text-[#a6b5cc] leading-snug">{opt.description}</p>

                {relicsFull ? (
                  <span className="text-[11px] text-[#fda4af] font-mono-num font-bold">
                    Relic slots full ({relicLimit})
                  </span>
                ) : null}
              </motion.button>
            );
          })}
        </div>

        {/* Skip Bonus Button */}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            soundSynth.playButtonClick();
            onSkip();
          }}
          className="btn-chunky btn-slate-chip h-10 px-5 rounded-xl text-xs font-display font-bold text-[#f6f1e7] inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-40"
        >
          <SkipForward className="w-4 h-4 text-[#9aa8bf]" />
          <span>Skip</span>
          <span className="inline-flex items-center gap-1 font-mono-num text-[#fde68a]">
            <Coins className="w-3.5 h-3.5 text-[#f5b942]" />+{reward.skipBonusGold}g
          </span>
          <span className="inline-flex items-center gap-1 font-mono-num text-[#6ee7b7]">
            <Heart className="w-3.5 h-3.5 text-[#10e58a]" />+{reward.skipBonusHp}
          </span>
        </button>
      </motion.div>
    </div>
  );
}
