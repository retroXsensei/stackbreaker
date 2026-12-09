import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Skull, Save, RotateCcw, Sparkles } from 'lucide-react';
import { formatHandName } from '../utils/format';
import { soundSynth } from '../audio/synth';

export function EndgameModal({
  state,
  avlTree,
  onSaveScore,
  onStartFresh,
  busy,
}) {
  const isVictory = state?.phase === 'VICTORY';
  const [name, setName] = useState(state?.playerName || 'Ada');
  const [score, setScore] = useState(String(state?.runScore ?? 0));
  const [savedRotation, setSavedRotation] = useState(null);
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    setName(state?.playerName || 'Ada');
    setScore(String(state?.runScore ?? 0));
    setSavedRotation(null);
    setHasSaved(false);
  }, [state?.runId, state?.phase]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (busy) return;
    const numericScore = Number.parseInt(score, 10);
    if (Number.isNaN(numericScore)) return;
    soundSynth.playButtonClick();
    const res = await onSaveScore(name.trim() || 'Ada', numericScore);
    if (res?.telemetry?.avlTree) {
      setSavedRotation(res.telemetry.avlTree.lastRotation);
      setHasSaved(true);
    }
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[900px] panel-arcade rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-5 relative overflow-hidden"
      >
        <div
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{
            background: isVictory
              ? 'linear-gradient(90deg, #10e58a, #f5b942, #22d3ee)'
              : 'linear-gradient(90deg, #ff2e5b, #991b1b, #f97316)',
          }}
        />

        {/* Left: Run Summary & Save Form */}
        <div className="md:col-span-7 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                  isVictory
                    ? 'bg-[#10e58a]/15 border-[#10e58a]/45 text-[#10e58a]'
                    : 'bg-[#ff2e5b]/15 border-[#ff2e5b]/45 text-[#ff2e5b]'
                }`}
              >
                {isVictory ? <Trophy className="w-6 h-6" /> : <Skull className="w-6 h-6" />}
              </div>
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-[#f4efe6]">
                  {isVictory ? 'STACK BROKEN — VICTORY' : 'OUT OF HANDS — GAME OVER'}
                </h2>
                <p className="text-xs text-[#8a94a8]">
                  Run #{state?.runId} · {state?.playerName}
                </p>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-2.5 mt-4">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[11px] text-[#8a94a8]">Run Score</div>
                <div className="font-mono-num text-xl font-bold text-[#10e58a] mt-0.5">
                  {(state?.runScore ?? 0).toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[11px] text-[#8a94a8]">Gold Held</div>
                <div className="font-mono-num text-xl font-bold text-[#f5b942] mt-0.5">
                  {state?.gold ?? 0}g
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[11px] text-[#8a94a8]">Last Hand</div>
                <div className="font-display text-sm font-bold text-[#f4efe6] mt-1 truncate">
                  {state?.lastHand ? formatHandName(state.lastHand.handName) : '—'}
                </div>
              </div>
            </div>

            {/* AVL Leaderboard Save Form */}
            <form
              onSubmit={handleSave}
              className="mt-5 rounded-xl bg-[#080c15]/90 border border-white/10 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-semibold text-sm text-[#f4efe6]">
                  Save to AVL Leaderboard
                </span>
                <span className="text-[11px] font-mono-num text-[#8a94a8]">
                  Tree Height: {avlTree?.height ?? 0}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2.5">
                <input
                  type="text"
                  maxLength={24}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Player Name"
                  className="col-span-3 h-9 px-3 rounded-lg bg-[#0d1220] border border-white/15 text-sm text-[#f4efe6] focus:outline-none focus:border-[#22d3ee]"
                />
                <input
                  type="number"
                  min={0}
                  max={1000000000}
                  required
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="col-span-2 h-9 px-3 rounded-lg bg-[#0d1220] border border-white/15 text-sm font-mono-num text-[#f4efe6] focus:outline-none focus:border-[#f5b942]"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-tactile flex-1 h-9 rounded-lg bg-[#22d3ee] hover:brightness-110 text-[#070a12] font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <Save className="w-3.5 h-3.5" />
                  {hasSaved ? 'Insert Another Score' : 'Save to AVL Tree'}
                </button>
              </div>

              {/* Rotation Flash Badge */}
              <AnimatePresence mode="wait">
                {savedRotation ? (
                  <motion.div
                    key={`${savedRotation}-${avlTree?.size}`}
                    initial={{ opacity: 0, scale: 0.9, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs font-mono-num font-bold ${
                      savedRotation === 'NONE'
                        ? 'bg-[#10e58a]/12 border-[#10e58a]/40 text-[#10e58a]'
                        : 'bg-[#f5b942]/18 border-[#f5b942]/60 text-[#fde68a] shadow-[0_0_24px_rgba(245,185,66,0.3)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      AVL Rebalance Result
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/40">
                      {savedRotation === 'NONE' ? 'BALANCED (NONE)' : `ROTATION: ${savedRotation}`}
                    </span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </form>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playButtonClick();
              onStartFresh();
            }}
            className="btn-tactile w-full h-11 rounded-xl bg-gradient-to-r from-[#ff2e5b] to-[#f97316] text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Play New Run
          </button>
        </div>

        {/* Right: AVL Top Ranking */}
        <div className="md:col-span-5 rounded-xl bg-[#080c15]/85 border border-white/10 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <span className="font-display font-bold text-sm text-[#f4efe6]">
                AVL Ranking (Top 10)
              </span>
              <span className="text-[11px] font-mono-num text-[#22d3ee]">
                {avlTree?.size ?? 0} nodes
              </span>
            </div>

            <div className="mt-2.5 space-y-1.5 max-h-[260px] overflow-y-auto slim-scroll">
              {(avlTree?.ranking || []).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num font-bold text-[#f5b942] w-6">
                      #{entry.rank}
                    </span>
                    <span className="text-[#f4efe6] truncate">{entry.name}</span>
                  </div>
                  <span className="font-mono-num font-bold text-[#10e58a]">
                    {entry.score.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {avlTree?.rotationCounts ? (
            <div className="mt-3 pt-2.5 border-t border-white/10 grid grid-cols-4 gap-1.5 text-center font-mono-num text-[11px]">
              {['LL', 'RR', 'LR', 'RL'].map((rot) => (
                <div
                  key={rot}
                  className="rounded bg-white/[0.04] border border-white/10 py-1 text-[#a6b0c4]"
                >
                  {rot}: <strong className="text-[#f4efe6]">{avlTree.rotationCounts[rot] ?? 0}</strong>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
