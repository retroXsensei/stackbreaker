import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Sparkles, Trophy, Dices } from 'lucide-react';
import { soundSynth } from '../audio/synth';

export function TitleOverlay({ onStartRun, busy, offline, ranking = [] }) {
  const [playerName, setPlayerName] = useState('Ada');
  const [seed, setSeed] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy || offline) return;
    soundSynth.playButtonClick();
    onStartRun(playerName.trim() || 'Ada', seed.trim());
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[820px] grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch"
      >
        {/* Main New Run Card */}
        <div className="md:col-span-7 panel-arcade rounded-2xl p-7 flex flex-col justify-between relative overflow-hidden">
          <div
            className="absolute inset-x-0 top-0 h-[3px]"
            style={{
              background:
                'linear-gradient(90deg, #22d3ee 0%, #ff2e5b 50%, #f5b942 100%)',
            }}
          />

          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-xs font-mono-num text-[#22d3ee] mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              C++17 Custom DSA Engine · Zero STL
            </div>

            <h1 className="font-display text-5xl font-bold tracking-tight leading-none text-[#f4efe6] drop-shadow-[0_4px_24px_rgba(255,46,91,0.35)]">
              STACK<span className="text-[#ff2e5b]">BREAKER</span>
            </h1>

            <p className="mt-3 text-sm text-[#a6b0c4] leading-relaxed">
              Poker-combo roguelite driven by a live C++17 data structures engine.
              Reorder your Relic Doubly Linked List, beat the Boss Debuff Wheel, and inspect every structure in real time.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div className="sm:col-span-3">
                <label
                  htmlFor="player-name"
                  className="block text-xs font-medium text-[#a6b0c4] mb-1.5"
                >
                  Player Name (1–24 chars)
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={24}
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Ada"
                  className="w-full h-10 px-3 rounded-lg bg-[#080b12]/90 border border-white/15 text-sm text-[#f4efe6] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee] focus:ring-2 focus:ring-[#22d3ee]/25"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="run-seed"
                  className="flex items-center justify-between text-xs font-medium text-[#a6b0c4] mb-1.5"
                >
                  <span>Seed (optional)</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playButtonClick();
                      setSeed('42');
                    }}
                    className="text-[11px] font-mono-num text-[#f5b942] hover:text-[#fde68a] cursor-pointer"
                  >
                    Demo #42
                  </button>
                </label>
                <div className="relative">
                  <input
                    id="run-seed"
                    type="number"
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    placeholder="Random"
                    className="w-full h-10 pl-3 pr-8 rounded-lg bg-[#080b12]/90 border border-white/15 text-sm font-mono-num text-[#f4efe6] placeholder:text-slate-500 focus:outline-none focus:border-[#f5b942] focus:ring-2 focus:ring-[#f5b942]/25"
                  />
                  <Dices className="w-4 h-4 text-slate-500 absolute right-2.5 top-3 pointer-events-none" />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || offline}
              className="btn-tactile w-full h-12 rounded-xl font-display font-bold text-base tracking-wide flex items-center justify-center gap-2.5 bg-gradient-to-r from-[#ff2e5b] via-[#e11d48] to-[#f97316] text-white shadow-[0_8px_28px_rgba(255,46,91,0.4)] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {busy ? 'Initializing Stack...' : 'Start New Run'}
            </button>
          </form>
        </div>

        {/* AVL Leaderboard Preview */}
        <div className="md:col-span-5 panel-arcade rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#f5b942]" />
                <h2 className="font-display font-semibold text-sm tracking-wide text-[#f4efe6]">
                  AVL Hall of Runs
                </h2>
              </div>
              <span className="text-[11px] font-mono-num text-[#22d3ee]">
                Balanced BST
              </span>
            </div>

            <div className="mt-3 space-y-1.5">
              {ranking.length > 0 ? (
                ranking.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.06]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 text-xs font-mono-num font-bold ${
                          entry.rank === 1
                            ? 'text-[#f5b942]'
                            : entry.rank === 2
                              ? 'text-slate-300'
                              : entry.rank === 3
                                ? 'text-amber-600'
                                : 'text-slate-500'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <span className="text-sm font-medium text-[#f4efe6] truncate">
                        {entry.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-sm font-semibold text-[#10e58a]">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-xs text-slate-400">
                  {offline
                    ? 'Waiting for C++ server at 127.0.0.1:8080...'
                    : 'No runs recorded yet.'}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-[#8a94a8] leading-snug">
            Tip: Starting relics place <span className="text-[#ff2e5b] font-medium">Triple Crown</span> before{' '}
            <span className="text-[#22d3ee] font-medium">Whetstone</span>. Swap them in combat to amplify your chain.
          </div>
        </div>
      </motion.div>
    </div>
  );
}
