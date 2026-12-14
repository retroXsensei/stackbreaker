import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Skull, Save, RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { formatHandName, MAX_NAME_BYTES, validatePlayerName } from '../utils/format';
import { soundSynth } from '../audio/synth';

export function EndgameModal({
  state,
  avlTree,
  onSaveScore,
  onStartFresh,
  busy,
}) {
  const isVictory = state?.phase === 'VICTORY';
  const finalScore = Number(state?.runScore ?? 0);
  const [name, setName] = useState(state?.playerName || 'Ada');
  const [savedRotation, setSavedRotation] = useState(null);
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    setName(state?.playerName || 'Ada');
    setSavedRotation(null);
    setHasSaved(false);
  }, [state?.runId, state?.phase]);

  const nameCheck = validatePlayerName(name, { required: false });
  const canSave = !busy && !hasSaved && nameCheck.valid;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    soundSynth.playButtonClick();
    const res = await onSaveScore(nameCheck.trimmed || 'Ada', finalScore);
    if (res?.telemetry?.avlTree) {
      setSavedRotation(res.telemetry.avlTree.lastRotation);
      setHasSaved(true);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto slim-scroll flex p-4 @md:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[880px] m-auto panel-arcade rounded-2xl p-5 @md:p-6 grid grid-cols-1 @md:grid-cols-12 gap-5"
      >
        {/* Left: Run Summary & Save Form */}
        <div className="@md:col-span-7 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center border-2 border-b-[4px] shrink-0 ${
                  isVictory
                    ? 'bg-[#052e16] border-[#10e58a] border-b-[#021a0c] text-[#10e58a]'
                    : 'bg-[#380b18] border-[#ff2e5b] border-b-[#1a050c] text-[#ff2e5b]'
                }`}
              >
                {isVictory ? <Trophy className="w-6 h-6" /> : <Skull className="w-6 h-6" />}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-2xl @sm:text-3xl font-bold tracking-wide text-[#f6f1e7] leading-tight">
                  {isVictory ? 'VICTORY' : 'DEFEAT'}
                </h2>
                <p className="text-xs font-mono-num text-[#8e9bb0]">
                  Run #{state?.runId} · {state?.playerName}
                </p>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-2.5 mt-4">
              <div className="rounded-xl bg-[#070b15] border border-white/12 p-3">
                <div className="text-[11px] text-[#8e9bb0]">Score</div>
                <div className="font-mono-num text-xl font-bold text-[#10e58a] mt-0.5">
                  {finalScore.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#070b15] border border-white/12 p-3">
                <div className="text-[11px] text-[#8e9bb0]">Gold</div>
                <div className="font-mono-num text-xl font-bold text-[#f5b942] mt-0.5">
                  {state?.gold ?? 0}g
                </div>
              </div>
              <div className="rounded-xl bg-[#070b15] border border-white/12 p-3">
                <div className="text-[11px] text-[#8e9bb0]">Last Hand</div>
                <div className="font-display text-sm font-bold text-[#f6f1e7] mt-1 truncate">
                  {state?.lastHand ? formatHandName(state.lastHand.handName) : '—'}
                </div>
              </div>
            </div>

            {/* Leaderboard Save Form (read-only authoritative score + single-submit lock) */}
            <form
              onSubmit={handleSave}
              className="mt-4 rounded-xl bg-[#070b15] border border-white/12 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-[#f6f1e7]">
                  Record Run
                </span>
                <span className="text-[11px] font-mono-num text-[#7f8ca3]">
                  {avlTree?.size ?? 0} ranked
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2.5">
                <div className="col-span-3">
                  <input
                    type="text"
                    maxLength={24}
                    required
                    disabled={hasSaved}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Player Name"
                    aria-label="Player Name"
                    aria-invalid={!nameCheck.valid}
                    className={`w-full h-10 px-3 rounded-lg bg-[#0d1220] border-2 text-sm text-[#f6f1e7] focus:outline-none disabled:opacity-60 ${
                      nameCheck.valid
                        ? 'border-white/14 focus:border-[#22d3ee]'
                        : 'border-[#ff2e5b] focus:border-[#ff2e5b]'
                    }`}
                  />
                  {!nameCheck.valid ? (
                    <p className="mt-1 text-[10.5px] text-[#fda4af]">{nameCheck.error}</p>
                  ) : nameCheck.bytes > MAX_NAME_BYTES - 4 ? (
                    <p className="mt-1 text-[10px] font-mono-num text-[#8e9bb0]">
                      {nameCheck.bytes}/{MAX_NAME_BYTES}B UTF-8
                    </p>
                  ) : null}
                </div>
                <input
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={finalScore.toLocaleString()}
                  aria-label="Final Run Score (read-only)"
                  title="Authoritative run score from C++ engine"
                  className="col-span-2 h-10 px-3 rounded-lg bg-[#0a0e19] border border-white/12 text-sm font-mono-num font-bold text-[#10e58a] cursor-default select-all focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!canSave}
                className={`btn-chunky w-full h-10 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  hasSaved
                    ? 'bg-[#052e16] border border-[#10e58a]/60 text-[#6ee7b7]'
                    : 'btn-guard text-white'
                }`}
              >
                {hasSaved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                {hasSaved ? 'Saved' : 'Save Score'}
              </button>

              <AnimatePresence>
                {savedRotation ? (
                  <motion.div
                    key={`${savedRotation}-${avlTree?.size}`}
                    initial={{ opacity: 0, scale: 0.94, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs font-mono-num font-bold ${
                      savedRotation === 'NONE'
                        ? 'bg-[#052e16]/80 border-[#10e58a]/45 text-[#6ee7b7]'
                        : 'bg-[#332208]/85 border-[#f5b942]/65 text-[#fde68a]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      AVL Rebalance
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/40">
                      {savedRotation === 'NONE' ? 'BALANCED' : savedRotation}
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
            className="btn-chunky btn-strike w-full h-12 rounded-xl text-white font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            PLAY NEW RUN
          </button>
        </div>

        {/* Right: Top Ranking */}
        <div className="@md:col-span-5 rounded-xl bg-[#070b15] border border-white/12 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <span className="font-display font-bold text-sm text-[#f6f1e7]">
                Hall of Runs
              </span>
              <span className="text-[11px] font-mono-num text-[#22d3ee]">TOP 10</span>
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
                    <span className="text-[#f6f1e7] truncate">{entry.name}</span>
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
                  className="rounded bg-white/[0.04] border border-white/10 py-1 text-[#9aa8bf]"
                >
                  {rot}: <strong className="text-[#f6f1e7]">{avlTree.rotationCounts[rot] ?? 0}</strong>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
