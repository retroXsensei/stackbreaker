import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  VolumeX,
  Monitor,
  BookOpen,
  Cpu,
  RotateCcw,
  WifiOff,
  Coins,
  Trophy,
  AlertCircle,
  X,
} from 'lucide-react';
import * as api from './api/client';
import { soundSynth } from './audio/synth';
import { VortexBackground } from './components/VortexBackground';
import { TitleOverlay } from './components/TitleOverlay';
import { DungeonMap } from './components/DungeonMap';
import { CombatArena } from './components/CombatArena';
import { ShopModal } from './components/ShopModal';
import { RelicShelf } from './components/RelicShelf';
import { CodexModal } from './components/CodexModal';
import { EndgameModal } from './components/EndgameModal';
import { XRayDrawer } from './components/XRayDrawer';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getBeatDelay(event) {
  switch (event?.type) {
    case 'RELIC_IDLE':
    case 'DRAW':
      return 150;
    case 'CARD':
    case 'CARD_DEBUFFED':
      return 240;
    case 'RELIC':
      return event.op === 'X_MULT' || event.op === 'ADD_MULT' ? 320 : 250;
    case 'SCORE':
      return 380;
    case 'BLIND_CLEARED':
    case 'BOSS_DEFEATED':
    case 'GAME_OVER':
      return 480;
    case 'BOSS_INTENT':
    case 'DEBUFF_ROTATE':
      return 340;
    default:
      return 220;
  }
}

export default function App() {
  const [gameState, setGameState] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [cachedSort, setCachedSort] = useState(null);
  const [cachedCodex, setCachedCodex] = useState(null);
  const [cachedBenchmark, setCachedBenchmark] = useState(null);

  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorToast, setErrorToast] = useState(null);

  // UI toggles
  const [muted, setMuted] = useState(false);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexLoading, setCodexLoading] = useState(false);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [showMapInShop, setShowMapInShop] = useState(false);

  // Combat selection & sequential event animator state
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [activeEvent, setActiveEvent] = useState(null);
  const [snapshotHand, setSnapshotHand] = useState(null);
  const [snapshotRelics, setSnapshotRelics] = useState(null);
  const [snapshotCombat, setSnapshotCombat] = useState(null);
  const [liveHandScore, setLiveHandScore] = useState(0);
  const [liveHandLabel, setLiveHandLabel] = useState('');
  const [liveRoundScore, setLiveRoundScore] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);

  // Mutable shader signal ref (0 React re-renders per frame)
  const shaderSignalRef = useRef({ targetIntensity: 0.08, heat: 0.04 });
  const mountedRef = useRef(true);
  const errorTimerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const showError = useCallback((err) => {
    const payload =
      err instanceof api.ApiError
        ? { code: err.code, error: err.error }
        : { code: 'CLIENT_ERROR', error: err?.message || 'Unexpected error.' };

    if (payload.code === 'OFFLINE') {
      setOffline(true);
    }
    setErrorToast(payload);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      setErrorToast(null);
    }, 5000);
  }, []);

  const pushShaderSurge = useCallback((intensity = 0.2) => {
    const clamped = Math.max(0.08, Math.min(1.0, Number(intensity) || 0.08));
    shaderSignalRef.current.targetIntensity = Math.max(
      shaderSignalRef.current.targetIntensity,
      clamped
    );
    shaderSignalRef.current.heat = Math.min(
      1.0,
      shaderSignalRef.current.heat + clamped * 0.45
    );
    if (clamped >= 0.7) {
      setShakeKey((k) => k + 1);
    }
  }, []);

  const applyPayload = useCallback((res) => {
    if (!res) return;
    setOffline(false);
    setGameState(res.state);
    setTelemetry(res.telemetry);
    if (res.telemetry?.sort) setCachedSort(res.telemetry.sort);
    if (res.telemetry?.codex) setCachedCodex(res.telemetry.codex);
    if (res.telemetry?.benchmark) setCachedBenchmark(res.telemetry.benchmark);
    if (res.state?.combat) {
      setLiveRoundScore(res.state.combat.roundScore);
    }
    if (res.state?.phase !== 'SHOP') {
      setShowMapInShop(false);
    }
  }, []);

  // Boot & health polling
  const syncState = useCallback(async () => {
    try {
      const res = await api.getGameState();
      if (!mountedRef.current) return;
      applyPayload(res);
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof api.ApiError && err.code === 'OFFLINE') {
        setOffline(true);
      } else {
        showError(err);
      }
    }
  }, [applyPayload, showError]);

  useEffect(() => {
    let active = true;

    const poll = async () => {
      try {
        await api.checkHealth();
        if (!active) return;
        setOffline((wasOffline) => {
          if (wasOffline) {
            syncState();
          }
          return false;
        });
      } catch {
        if (!active) return;
        setOffline(true);
      }
    };

    syncState();
    const timer = setInterval(poll, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [syncState]);

  // Global keyboard shortcuts (TAB toggles X-Ray, ESC closes modals)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Tab') {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          setXrayOpen((v) => !v);
        }
      } else if (e.key === 'Escape') {
        if (codexOpen) setCodexOpen(false);
        else if (xrayOpen) setXrayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [codexOpen, xrayOpen]);

  const pulseAmbientEvents = useCallback(
    (events = []) => {
      if (!events.length) return;
      let peak = 0;
      events.forEach((ev, idx) => {
        if ((ev.shaderIntensity || 0) > peak) peak = ev.shaderIntensity;
        if (idx === 0 || ev.type === 'PURCHASE' || ev.type === 'LEADERBOARD_INSERT') {
          soundSynth.playEventBeat(ev, idx);
        }
      });
      if (peak > 0) pushShaderSurge(peak);
    },
    [pushShaderSurge]
  );

  // Actions
  const handleStartRun = useCallback(
    async (playerName, seed) => {
      setBusy(true);
      try {
        const res = await api.startNewGame(playerName, seed);
        setSelectedIndices([]);
        setLiveHandScore(0);
        setLiveHandLabel('');
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        showError(err);
      } finally {
        setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleMoveNode = useCallback(
    async (nodeId) => {
      setBusy(true);
      try {
        const res = await api.moveMap(nodeId);
        setSelectedIndices([]);
        setLiveHandScore(0);
        setLiveHandLabel('');
        setShowMapInShop(false);
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        showError(err);
      } finally {
        setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleSort = useCallback(
    async (by, algo) => {
      if (isAnimating) return;
      setBusy(true);
      try {
        const res = await api.sortHand(by, algo);
        setSelectedIndices([]);
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        showError(err);
      } finally {
        setBusy(false);
      }
    },
    [applyPayload, isAnimating, pulseAmbientEvents, showError]
  );

  const handleSwapRelics = useCallback(
    async (indexA, indexB) => {
      if (isAnimating || indexA === indexB) return;
      setBusy(true);
      try {
        const res = await api.swapRelics(indexA, indexB);
        applyPayload(res);
        pushShaderSurge(0.22);
      } catch (err) {
        showError(err);
      } finally {
        setBusy(false);
      }
    },
    [applyPayload, isAnimating, pushShaderSurge, showError]
  );

  const handleDiscardHand = useCallback(async () => {
    if (isAnimating || selectedIndices.length === 0) return;
    setBusy(true);
    try {
      const res = await api.discardHand(selectedIndices);
      setSelectedIndices([]);
      applyPayload(res);
      pulseAmbientEvents(res.events);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }, [applyPayload, isAnimating, pulseAmbientEvents, selectedIndices, showError]);

  // Sequential Event Animator for POST /api/hand/play
  const handlePlayHand = useCallback(async () => {
    if (isAnimating || selectedIndices.length === 0 || !gameState) return;

    const preHand = gameState.hand || [];
    const preRelics = gameState.relics || [];
    const preCombat = gameState.combat;
    const baseRoundScore = preCombat?.roundScore ?? 0;

    setIsAnimating(true);
    setBusy(true);
    setSnapshotHand(preHand);
    setSnapshotRelics(preRelics);
    setSnapshotCombat(preCombat);
    setLiveHandScore(0);
    setLiveHandLabel('');

    try {
      const res = await api.playHand(selectedIndices);
      // Immediately update expression trace telemetry so Formula Ribbon glows right away
      if (res.telemetry?.expressionTrace) {
        setTelemetry((prev) => ({
          ...(prev || res.telemetry),
          expressionTrace: res.telemetry.expressionTrace,
        }));
      }

      const events = [...(res.events || [])].sort((a, b) => a.seq - b.seq);
      let chimeStep = 0;

      for (const ev of events) {
        if (!mountedRef.current) return;
        setActiveEvent(ev);

        if (ev.type === 'HAND') {
          setLiveHandLabel(ev.label);
        }

        if (typeof ev.runningScore === 'number' && ev.runningScore > 0) {
          setLiveHandScore(ev.runningScore);
        }

        if (ev.type === 'SCORE') {
          setLiveRoundScore(baseRoundScore + (ev.deltaScore || ev.runningScore || 0));
        }

        if (ev.type === 'BOSS_INTENT' && res.state?.combat) {
          setLiveRoundScore(res.state.combat.roundScore);
        }

        if (ev.type === 'CARD' || ev.type === 'RELIC') {
          chimeStep += 1;
        }

        soundSynth.playEventBeat(ev, chimeStep);
        pushShaderSurge(ev.shaderIntensity);

        await sleep(getBeatDelay(ev));
      }

      if (!mountedRef.current) return;
      setActiveEvent(null);
      setSnapshotHand(null);
      setSnapshotRelics(null);
      setSnapshotCombat(null);
      setSelectedIndices([]);
      applyPayload(res);
    } catch (err) {
      setActiveEvent(null);
      setSnapshotHand(null);
      setSnapshotRelics(null);
      setSnapshotCombat(null);
      showError(err);
    } finally {
      if (mountedRef.current) {
        setIsAnimating(false);
        setBusy(false);
      }
    }
  }, [applyPayload, gameState, isAnimating, pushShaderSurge, selectedIndices, showError]);

  const handleBuySlot = useCallback(
    async (slot) => {
      setBusy(true);
      try {
        const res = await api.buyShopItem(slot);
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        showError(err);
      } finally {
        setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleTraverseCodex = useCallback(
    async (mode) => {
      setCodexLoading(true);
      try {
        const res = await api.traverseCodex(mode);
        applyPayload(res);
        pushShaderSurge(0.12);
      } catch (err) {
        showError(err);
      } finally {
        setCodexLoading(false);
      }
    },
    [applyPayload, pushShaderSurge, showError]
  );

  const handleSaveScore = useCallback(
    async (playerName, score) => {
      setBusy(true);
      try {
        const res = await api.saveLeaderboard(playerName, score);
        applyPayload(res);
        pulseAmbientEvents(res.events);
        return res;
      } catch (err) {
        showError(err);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleRunBenchmark = useCallback(
    async (size) => {
      setBenchmarkLoading(true);
      try {
        const res = await api.runXrayBenchmark(size);
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        showError(err);
      } finally {
        setBenchmarkLoading(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleCloseXray = useCallback(() => setXrayOpen(false), []);

  const handleToggleCard = useCallback((idx) => {
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 5) return prev;
      return [...prev, idx];
    });
  }, []);

  const handleClearSelection = useCallback(() => setSelectedIndices([]), []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundSynth.setMuted(next);
      return next;
    });
  }, []);

  const mergedTelemetry = useMemo(
    () =>
      telemetry
        ? {
            ...telemetry,
            sort: telemetry.sort || cachedSort,
            codex: telemetry.codex || cachedCodex,
            benchmark: telemetry.benchmark || cachedBenchmark,
          }
        : null,
    [telemetry, cachedSort, cachedCodex, cachedBenchmark]
  );

  const effectivePhase = isAnimating
    ? 'COMBAT'
    : gameState?.phase || 'NO_GAME';
  const isBossMode = Boolean((snapshotCombat || gameState?.combat)?.isBoss);

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col">
      {/* Reactive WebGL Balatro-style Swirling Liquid Background */}
      <VortexBackground
        shaderSignalRef={shaderSignalRef}
        crtEnabled={crtEnabled}
        isBoss={isBossMode}
      />

      {/* Screen Shake Shell (triggers when shaderIntensity >= 0.7) */}
      <motion.div
        key={shakeKey}
        initial={shakeKey > 0 ? { x: 0, y: 0 } : false}
        animate={
          shakeKey > 0
            ? {
                x: [0, -7, 7, -5, 4, -2, 0],
                y: [0, 4, -4, 3, -2, 0],
              }
            : { x: 0, y: 0 }
        }
        transition={{ duration: 0.34, ease: 'easeOut' }}
        className="relative z-10 h-full w-full flex flex-col min-h-0"
      >
        {/* TOP GLOBAL HEADER BAR */}
        <header className="h-12 shrink-0 px-4 bg-[#070a12]/80 border-b border-white/10 backdrop-blur-md flex items-center justify-between gap-3">
          {/* Brand + Run Telemetry Summary */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="font-display font-bold text-base tracking-wider text-[#f4efe6] flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#ff2e5b] shadow-[0_0_10px_#ff2e5b]" />
              STACK<span className="text-[#ff2e5b]">BREAKER</span>
            </div>

            {gameState && gameState.phase !== 'NO_GAME' ? (
              <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-white/12 text-xs">
                <span className="font-semibold text-[#f4efe6] truncate max-w-[120px]">
                  {gameState.playerName}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#f5b942]/14 border border-[#f5b942]/30 font-mono-num text-[#f5b942] inline-flex items-center gap-1">
                  <Coins className="w-3 h-3" />
                  {gameState.gold}g
                </span>
                <span className="px-2 py-0.5 rounded bg-[#10e58a]/12 border border-[#10e58a]/30 font-mono-num text-[#10e58a] inline-flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  {(gameState.runScore ?? 0).toLocaleString()}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono-num text-[11px] text-[#a6b0c4]">
                  {gameState.phase}
                </span>
              </div>
            ) : null}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundSynth.playButtonClick();
                setCodexOpen(true);
              }}
              className="btn-tactile h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-[#f4efe6] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#22d3ee]" />
              Codex
            </button>

            <button
              type="button"
              onClick={() => setCrtEnabled((v) => !v)}
              title="Toggle CRT Scanlines"
              className={`btn-tactile h-8 px-2.5 rounded-lg border text-xs font-mono-num inline-flex items-center gap-1.5 cursor-pointer ${
                crtEnabled
                  ? 'bg-[#10e58a]/12 border-[#10e58a]/35 text-[#6ee7b7]'
                  : 'bg-white/[0.04] border-white/10 text-[#8a94a8]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              CRT
            </button>

            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute Audio Synth' : 'Mute Audio Synth'}
              className="btn-tactile h-8 w-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#ff2e5b]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#10e58a]" />
              )}
            </button>

            {gameState && gameState.phase !== 'NO_GAME' ? (
              <button
                type="button"
                disabled={isAnimating}
                onClick={() => {
                  soundSynth.playButtonClick();
                  setGameState((prev) => (prev ? { ...prev, phase: 'NO_GAME' } : prev));
                }}
                title="Return to Title / New Run"
                className="btn-tactile h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">New</span>
              </button>
            ) : null}

            {/* Glowing DSA X-RAY [TAB] Button */}
            <button
              type="button"
              onClick={() => {
                soundSynth.playButtonClick();
                setXrayOpen((v) => !v);
              }}
              className="btn-tactile h-8 px-3 rounded-lg bg-[#22d3ee]/16 hover:bg-[#22d3ee]/26 border border-[#22d3ee]/65 text-[#67e8f9] font-mono-num text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_0_18px_rgba(34,211,238,0.38)] cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5" />
              DSA X-RAY
              <span className="px-1 py-0.2 rounded bg-[#070a12]/70 text-[10px] text-[#22d3ee] border border-[#22d3ee]/35">
                TAB
              </span>
            </button>
          </div>
        </header>

        {/* OFFLINE SERVER BANNER */}
        <AnimatePresence>
          {offline ? (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="shrink-0 bg-[#3a0a18]/95 border-b border-[#ff2e5b]/60 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 text-[#ffe4e6]">
                <WifiOff className="w-4 h-4 text-[#ff2e5b] shrink-0" />
                <span>
                  C++ backend offline at{' '}
                  <code className="font-mono-num text-[#fde68a]">{api.API_BASE}</code>. Start{' '}
                  <code className="font-mono-num text-[#67e8f9]">./dev.ps1</code> or{' '}
                  <code className="font-mono-num text-[#67e8f9]">backend/stackbreaker_server.exe</code>.
                </span>
              </div>
              <button
                type="button"
                onClick={syncState}
                className="btn-tactile px-2.5 py-1 rounded bg-[#ff2e5b] text-white font-semibold cursor-pointer"
              >
                Retry
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* MAIN STAGE (FITS SINGLE VIEWPORT, ZERO SCROLL) */}
        <main className="flex-1 min-h-0 relative overflow-hidden">
          {effectivePhase === 'NO_GAME' ? (
            <TitleOverlay
              onStartRun={handleStartRun}
              busy={busy}
              offline={offline}
              ranking={mergedTelemetry?.avlTree?.ranking || []}
            />
          ) : null}

          {effectivePhase === 'MAP' ? (
            <DungeonMap
              mapGraph={mergedTelemetry?.mapGraph}
              availableMoves={gameState?.availableMoves || []}
              onMoveNode={handleMoveNode}
              busy={busy}
            />
          ) : null}

          {effectivePhase === 'COMBAT' ? (
            <CombatArena
              state={gameState}
              telemetry={mergedTelemetry}
              displayHand={snapshotHand || gameState?.hand || []}
              displayRelics={snapshotRelics || gameState?.relics || []}
              displayCombat={snapshotCombat || gameState?.combat}
              selectedIndices={selectedIndices}
              activeEvent={activeEvent}
              liveHandScore={liveHandScore}
              liveHandLabel={liveHandLabel}
              liveRoundScore={liveRoundScore}
              isAnimating={isAnimating}
              onToggleCard={handleToggleCard}
              onClearSelection={handleClearSelection}
              onSort={handleSort}
              onPlayHand={handlePlayHand}
              onDiscardHand={handleDiscardHand}
              onSwapRelics={handleSwapRelics}
            />
          ) : null}

          {effectivePhase === 'SHOP' ? (
            showMapInShop ? (
              <div className="h-full w-full relative">
                <DungeonMap
                  mapGraph={mergedTelemetry?.mapGraph}
                  availableMoves={gameState?.availableMoves || []}
                  onMoveNode={handleMoveNode}
                  busy={busy}
                />
                <button
                  type="button"
                  onClick={() => setShowMapInShop(false)}
                  className="btn-tactile absolute top-4 left-6 px-3.5 py-2 rounded-lg bg-[#f5b942] text-[#070a12] font-display font-bold text-xs shadow-lg cursor-pointer"
                >
                  ← Back to Shop
                </button>
              </div>
            ) : (
              <div className="h-full w-full max-w-[1160px] mx-auto px-5 py-3 flex flex-col justify-center gap-3.5">
                <RelicShelf
                  relics={gameState?.relics || []}
                  relicLimit={gameState?.relicLimit ?? 6}
                  onSwapRelics={handleSwapRelics}
                  disabled={busy}
                />
                <ShopModal
                  shop={gameState?.shop}
                  gold={gameState?.gold ?? 0}
                  relicCount={gameState?.relics?.length ?? 0}
                  relicLimit={gameState?.relicLimit ?? 6}
                  availableMoves={gameState?.availableMoves || []}
                  mapNodes={mergedTelemetry?.mapGraph?.nodes || []}
                  onBuySlot={handleBuySlot}
                  onMoveNode={handleMoveNode}
                  onOpenMap={() => setShowMapInShop(true)}
                  busy={busy}
                />
              </div>
            )
          ) : null}

          {effectivePhase === 'VICTORY' || effectivePhase === 'GAME_OVER' ? (
            <EndgameModal
              state={gameState}
              avlTree={mergedTelemetry?.avlTree}
              onSaveScore={handleSaveScore}
              onStartFresh={() =>
                setGameState((prev) => (prev ? { ...prev, phase: 'NO_GAME' } : prev))
              }
              busy={busy}
            />
          ) : null}
        </main>
      </motion.div>

      {/* ERROR TOAST */}
      <AnimatePresence>
        {errorToast ? (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="fixed bottom-4 right-4 z-50 max-w-md rounded-xl bg-[#270a14]/95 border border-[#ff2e5b]/70 px-4 py-3 shadow-2xl flex items-start gap-3"
          >
            <AlertCircle className="w-4 h-4 text-[#ff2e5b] mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="font-mono-num text-[11px] font-bold text-[#fda4af]">
                {errorToast.code}
              </div>
              <div className="text-xs text-[#f4efe6] mt-0.5 leading-snug">
                {errorToast.error}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* MODALS & DRAWERS */}
      <CodexModal
        isOpen={codexOpen}
        codex={cachedCodex}
        loading={codexLoading}
        onTraverse={handleTraverseCodex}
        onClose={() => setCodexOpen(false)}
      />

      <XRayDrawer
        isOpen={xrayOpen}
        onClose={handleCloseXray}
        telemetry={mergedTelemetry}
        deckCount={gameState?.deckCount ?? 0}
        discardCount={gameState?.discardCount ?? 0}
        discardTop={gameState?.discardTop || []}
        onSaveLeaderboard={handleSaveScore}
        onRunBenchmark={handleRunBenchmark}
        busy={busy}
        benchmarkLoading={benchmarkLoading}
      />
    </div>
  );
}
