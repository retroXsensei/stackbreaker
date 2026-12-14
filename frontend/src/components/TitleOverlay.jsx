import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Trophy, Dices } from 'lucide-react';
import { soundSynth } from '../audio/synth';
import { MAX_NAME_BYTES, parseSeedInput, validatePlayerName } from '../utils/format';

const HERO_CARDS = [
  { rank: 'A', glyph: '♠', color: 'text-[#141824]', rot: -15, x: -34, y: 12 },
  { rank: 'K', glyph: '♥', color: 'text-[#dc143c]', rot: -5, x: -12, y: 2 },
  { rank: 'Q', glyph: '♦', color: 'text-[#d95b12]', rot: 6, x: 12, y: 3 },
  { rank: 'J', glyph: '♣', color: 'text-[#0a7a52]', rot: 16, x: 34, y: 14 },
];

export function TitleOverlay({ onStartRun, busy, offline, ranking = [] }) {
  const [playerName, setPlayerName] = useState('Ada');
  const [seed, setSeed] = useState('');

  const nameCheck = validatePlayerName(playerName, { required: false });
  const seedCheck = parseSeedInput(seed);
  const canSubmit = !busy && !offline && nameCheck.valid && seedCheck.valid;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    soundSynth.playButtonClick();
    onStartRun(nameCheck.trimmed || 'Ada', seedCheck.value);
  };

  return (
    <div className="h-full w-full overflow-y-auto slim-scroll flex px-4 @md:px-8 py-4">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[820px] m-auto flex flex-col items-center gap-6"
      >
        {/* Floating Hero Mark + Decorative Fanned Cards */}
        <div className="relative flex flex-col items-center text-center select-none pt-1">
          <div className="relative h-[86px] w-[190px] flex items-center justify-center mb-1">
            {HERO_CARDS.map((c, i) => (
              <motion.div
                key={c.rank}
                initial={{ opacity: 0, y: 24, rotate: 0 }}
                animate={{ opacity: 1, y: c.y, rotate: c.rot, x: c.x }}
                transition={{
                  delay: 0.05 * i,
                  type: 'spring',
                  stiffness: 320,
                  damping: 24,
                }}
                className="absolute w-[56px] h-[78px] rounded-lg card-stock border border-black/25 p-1.5 flex flex-col justify-between"
                style={{ zIndex: 10 + i }}
              >
                <span className={`font-display font-bold text-xs leading-none ${c.color}`}>
                  {c.rank}
                </span>
                <span className={`self-center text-2xl leading-none ${c.color}`}>{c.glyph}</span>
                <span className={`self-end font-display font-bold text-[10px] leading-none ${c.color}`}>
                  {c.glyph}
                </span>
              </motion.div>
            ))}
          </div>

          <h1
            className="font-display text-5xl @sm:text-6xl font-bold tracking-tight leading-none text-[#f6f1e7]"
            style={{
              textShadow: '0 6px 0 rgba(9, 10, 18, 0.9), 0 12px 36px rgba(255, 46, 91, 0.38)',
            }}
          >
            STACK<span className="text-[#ff2e5b]">BREAKER</span>
          </h1>
        </div>

        {/* Lean New Run Plate + Compact Hall of Runs Rail */}
        <div className="w-full grid grid-cols-1 @md:grid-cols-12 gap-4 items-stretch">
          {/* New Run Card */}
          <form
            onSubmit={handleSubmit}
            className="@md:col-span-7 panel-arcade rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="grid grid-cols-1 @sm:grid-cols-5 gap-3">
              <div className="@sm:col-span-3">
                <label
                  htmlFor="player-name"
                  className="flex items-center justify-between text-xs font-semibold text-[#b8c4d9] mb-1.5"
                >
                  <span>Name</span>
                  <span
                    className={`font-mono-num text-[10px] ${
                      !nameCheck.valid ? 'text-[#ff2e5b] font-bold' : 'text-[#7f8ca3]'
                    }`}
                  >
                    {nameCheck.bytes}/{MAX_NAME_BYTES}B
                  </span>
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={24}
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Ada"
                  aria-invalid={!nameCheck.valid}
                  className={`w-full h-11 px-3.5 rounded-xl bg-[#070a14] border-2 text-sm font-medium text-[#f6f1e7] placeholder:text-slate-500 focus:outline-none ${
                    nameCheck.valid
                      ? 'border-white/14 focus:border-[#22d3ee]'
                      : 'border-[#ff2e5b] focus:border-[#ff2e5b]'
                  }`}
                />
                {!nameCheck.valid ? (
                  <p className="mt-1 text-[11px] text-[#fda4af]">{nameCheck.error}</p>
                ) : null}
              </div>

              <div className="@sm:col-span-2">
                <label
                  htmlFor="run-seed"
                  className="flex items-center justify-between text-xs font-semibold text-[#b8c4d9] mb-1.5"
                >
                  <span>Seed</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playButtonClick();
                      setSeed('42');
                    }}
                    className="text-[11px] font-mono-num font-bold text-[#f5b942] hover:text-[#fde68a] cursor-pointer"
                  >
                    #42
                  </button>
                </label>
                <div className="relative">
                  <input
                    id="run-seed"
                    type="text"
                    inputMode="numeric"
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    placeholder="Random"
                    aria-invalid={!seedCheck.valid}
                    className={`w-full h-11 pl-3 pr-8 rounded-xl bg-[#070a14] border-2 text-sm font-mono-num text-[#f6f1e7] placeholder:text-slate-500 focus:outline-none ${
                      seedCheck.valid
                        ? 'border-white/14 focus:border-[#f5b942]'
                        : 'border-[#ff2e5b] focus:border-[#ff2e5b]'
                    }`}
                  />
                  <Dices className="w-4 h-4 text-slate-500 absolute right-2.5 top-3.5 pointer-events-none" />
                </div>
                {!seedCheck.valid ? (
                  <p className="mt-1 text-[11px] text-[#fda4af]">{seedCheck.error}</p>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="btn-chunky btn-strike w-full h-13 rounded-xl font-display font-bold text-lg tracking-wider flex items-center justify-center gap-2.5 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {busy ? 'DEALING...' : 'START NEW RUN'}
            </button>
          </form>

          {/* Compact Hall of Runs Rail */}
          <div className="@md:col-span-5 panel-arcade rounded-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#f5b942]" />
                <h2 className="font-display font-bold text-sm tracking-wide text-[#f6f1e7]">
                  Hall of Runs
                </h2>
              </div>
              <span className="text-[10.5px] font-mono-num text-[#7f8ca3]">TOP 6</span>
            </div>

            <div className="mt-2.5 space-y-1.5 flex-1">
              {ranking.length > 0 ? (
                ranking.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 text-xs font-mono-num font-bold ${
                          entry.rank === 1
                            ? 'text-[#f5b942]'
                            : entry.rank === 2
                              ? 'text-slate-300'
                              : entry.rank === 3
                                ? 'text-amber-500'
                                : 'text-slate-500'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <span className="text-xs font-semibold text-[#f6f1e7] truncate">
                        {entry.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#10e58a]">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <div className="h-full flex items-center justify-center py-8 text-xs text-[#7f8ca3]">
                  {offline ? 'Connecting to 127.0.0.1:8080...' : 'No runs yet'}
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
