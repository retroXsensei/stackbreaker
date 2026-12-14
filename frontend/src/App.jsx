import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useAnimationControls } from 'framer-motion';
import {
  Monitor,
  BookOpen,
  Cpu,
  RotateCcw,
  WifiOff,
  Coins,
  Trophy,
  AlertCircle,
  X,
  Heart,
  Layers,
} from 'lucide-react';
import * as api from './api/client';
import { audioEngine } from './audio/audioEngine';
import { bgmPlayer } from './audio/bgm';
import { soundSynth } from './audio/synth';
import { AudioPopover } from './components/AudioPopover';
import { VortexBackground } from './components/VortexBackground';
import { TitleOverlay } from './components/TitleOverlay';
import { DungeonMap } from './components/DungeonMap';
import { CombatArena } from './components/CombatArena';
import { ShopModal } from './components/ShopModal';
import { RelicShelf } from './components/RelicShelf';
import { CodexModal } from './components/CodexModal';
import { EndgameModal } from './components/EndgameModal';
import { XRayDrawer } from './components/XRayDrawer';
import { RewardScreen } from './components/RewardScreen';
import { CampfireScreen } from './components/CampfireScreen';
import { EventScreen } from './components/EventScreen';
import { DeckModal } from './components/DeckModal';

const DEFAULT_XRAY_WIDTH = 520;
const MIN_XRAY_WIDTH = 340;
const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const EMPTY_ARRAY = [];

function clampXrayWidth(width) {
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const maxWidth = Math.max(MIN_XRAY_WIDTH, Math.floor(viewportWidth * 0.65));
  return Math.max(MIN_XRAY_WIDTH, Math.min(maxWidth, Math.round(width)));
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
    case 'ENEMY_HIT':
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
  const [returnToTitle, setReturnToTitle] = useState(false);

  // UI toggles
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexLoading, setCodexLoading] = useState(false);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xrayWidth, setXrayWidth] = useState(DEFAULT_XRAY_WIDTH);
  const [isDraggingSplitter, setIsDraggingSplitter] = useState(false);
  const [leftPaneWidth, setLeftPaneWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [showMapInShop, setShowMapInShop] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [xrayTabRequest, setXrayTabRequest] = useState(null);

  // Combat selection & sequential event animator state
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [scoringCardIndices, setScoringCardIndices] = useState(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [activeEvent, setActiveEvent] = useState(null);
  const [snapshotHand, setSnapshotHand] = useState(null);
  const [snapshotRelics, setSnapshotRelics] = useState(null);
  const [snapshotCombat, setSnapshotCombat] = useState(null);
  const [liveHandScore, setLiveHandScore] = useState(0);
  const [liveHandLabel, setLiveHandLabel] = useState('');
  const shakeControls = useAnimationControls();

  // Mutable refs (0 React re-renders per frame / synchronous race guards)
  const shaderSignalRef = useRef({ targetIntensity: 0.08, heat: 0.04 });
  const mountedRef = useRef(true);
  const errorTimerRef = useRef(null);
  const leftPaneRef = useRef(null);
  const dragCleanupRef = useRef(null);
  const wasOfflineRef = useRef(false);
  const actionInFlightRef = useRef(false);
  const benchmarkInFlightRef = useRef(false);
  const isAnimatingRef = useRef(false);
  const playbackIdRef = useRef(0);
  const previewRequestIdRef = useRef(0);
  const sleepTimerRef = useRef(null);
  const sleepResolveRef = useRef(null);
  const codexAbortRef = useRef(null);
  const modalStateRef = useRef({ deckOpen: false, codexOpen: false, xrayOpen: false });
  modalStateRef.current = { deckOpen, codexOpen, xrayOpen };

  const abortPlayback = useCallback(() => {
    playbackIdRef.current += 1;
    if (sleepTimerRef.current) {
      clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    if (sleepResolveRef.current) {
      const resolve = sleepResolveRef.current;
      sleepResolveRef.current = null;
      resolve();
    }
    isAnimatingRef.current = false;
    setIsAnimating(false);
    setActiveEvent(null);
    setScoringCardIndices(null);
    setSnapshotHand(null);
    setSnapshotRelics(null);
    setSnapshotCombat(null);
  }, []);

  const cancellableSleep = useCallback((ms) => {
    return new Promise((resolve) => {
      sleepResolveRef.current = resolve;
      sleepTimerRef.current = setTimeout(() => {
        sleepTimerRef.current = null;
        sleepResolveRef.current = null;
        resolve();
      }, ms);
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const detachVisibility = audioEngine.attachVisibilityHandling();
    const unmountBgm = bgmPlayer.mount();
    const unlockAudio = () => audioEngine.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true, once: true });
    window.addEventListener('keydown', unlockAudio, { passive: true, once: true });
    if (import.meta.env.DEV) {
      window.__SB_AUDIO_DEBUG__ = () => ({
        settings: audioEngine.getSnapshot(),
        ctxState: audioEngine.ctx?.state || 'uninitialized',
        bgm: bgmPlayer.getDebugState(),
      });
    }
    return () => {
      mountedRef.current = false;
      detachVisibility();
      unmountBgm();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      if (dragCleanupRef.current) dragCleanupRef.current();
      if (codexAbortRef.current) codexAbortRef.current.abort();
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
      playbackIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const el = leftPaneRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w > 0) setLeftPaneWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onResize = () => {
      setViewportWidth(window.innerWidth);
      setXrayWidth((prev) => clampXrayWidth(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleSplitterPointerDown = useCallback((e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    if (dragCleanupRef.current) dragCleanupRef.current();
    const handleEl = e.currentTarget;
    const pointerId = e.pointerId;
    try {
      handleEl.setPointerCapture(pointerId);
    } catch {
      // Synthetic pointer events may not have an active pointerId
    }
    setIsDraggingSplitter(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    let rafId = 0;
    let pendingClientX = e.clientX;
    const onMove = (ev) => {
      pendingClientX = ev.clientX;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        setXrayWidth(clampXrayWidth(window.innerWidth - pendingClientX));
      });
    };

    const cleanup = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        setXrayWidth(clampXrayWidth(window.innerWidth - pendingClientX));
      }
      try {
        if (handleEl.hasPointerCapture?.(pointerId)) {
          handleEl.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if pointer already released
      }
      setIsDraggingSplitter(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      window.removeEventListener('blur', cleanup);
      dragCleanupRef.current = null;
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('blur', cleanup);
  }, []);

  const handleSplitterDoubleClick = useCallback(() => {
    setXrayWidth(clampXrayWidth(DEFAULT_XRAY_WIDTH));
  }, []);

  const handleSplitterKeyDown = useCallback((e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setXrayWidth((prev) => clampXrayWidth(prev + 24));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setXrayWidth((prev) => clampXrayWidth(prev - 24));
    } else if (e.key === 'Enter' || e.key === '0') {
      e.preventDefault();
      setXrayWidth(clampXrayWidth(DEFAULT_XRAY_WIDTH));
    }
  }, []);

  const showError = useCallback((err) => {
    const payload =
      err instanceof api.ApiError
        ? { code: err.code, error: err.error }
        : { code: 'CLIENT_ERROR', error: err?.message || 'Unexpected error.' };

    if (payload.code === 'OFFLINE') {
      wasOfflineRef.current = true;
      setOffline(true);
    }
    setErrorToast(payload);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      setErrorToast(null);
    }, 5000);
  }, []);

  const pushShaderSurge = useCallback(
    (intensity = 0.2) => {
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
        bgmPlayer.pulseIntensity(clamped);
        shakeControls.start({
          x: [0, -7, 7, -5, 4, -2, 0],
          y: [0, 4, -4, 3, -2, 0],
          transition: { duration: 0.34, ease: 'easeOut' },
        });
      }
    },
    [shakeControls]
  );

  const applyPayload = useCallback((res) => {
    if (!res) return;
    wasOfflineRef.current = false;
    setOffline(false);
    setGameState(res.state);
    setTelemetry(res.telemetry);
    if (res.telemetry?.sort) setCachedSort(res.telemetry.sort);
    if (res.telemetry?.codex) setCachedCodex(res.telemetry.codex);
    if (res.telemetry?.benchmark) setCachedBenchmark(res.telemetry.benchmark);
    if (res.state?.phase !== 'COMBAT') {
      setSelectedIndices([]);
      setPreview(null);
      setLiveHandScore(0);
      setLiveHandLabel('');
    }
    if (res.state?.phase !== 'SHOP') {
      setShowMapInShop(false);
    }
  }, []);

  // Boot & health polling
  const syncState = useCallback(async () => {
    try {
      const res = await api.getGameState();
      if (!mountedRef.current || isAnimatingRef.current) return;
      applyPayload(res);
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof api.ApiError && err.code === 'OFFLINE') {
        wasOfflineRef.current = true;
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
        const recovered = wasOfflineRef.current;
        wasOfflineRef.current = false;
        setOffline(false);
        if (recovered && !actionInFlightRef.current && !isAnimatingRef.current) {
          syncState();
        }
      } catch {
        if (!active) return;
        wasOfflineRef.current = true;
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
        if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
        const active = document.activeElement;
        const target = e.target;
        const isEditable = (el) => {
          if (!el) return false;
          const tag = el.tagName;
          return (
            tag === 'INPUT' ||
            tag === 'TEXTAREA' ||
            tag === 'SELECT' ||
            Boolean(el.isContentEditable)
          );
        };
        if (!isEditable(active) && !isEditable(target)) {
          e.preventDefault();
          setXrayOpen((v) => !v);
        }
      } else if (e.key === 'Escape') {
        const { deckOpen: isDeck, codexOpen: isCodex, xrayOpen: isXray } = modalStateRef.current;
        if (isDeck) setDeckOpen(false);
        else if (isCodex) setCodexOpen(false);
        else if (isXray) setXrayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pulseAmbientEvents = useCallback(
    (events = []) => {
      if (!events.length) return;
      let peak = 0;
      const cueEvents = new Set([
        'PURCHASE',
        'DECK_PRUNE',
        'CAMPFIRE_REST',
        'ENTER_EVENT',
        'ENTER_TREASURE',
        'ACT_ADVANCE',
        'REWARD_CLAIM',
        'LEADERBOARD_INSERT',
        'DRAW',
      ]);
      const playedTypes = new Set();
      events.forEach((ev, idx) => {
        if ((ev.shaderIntensity || 0) > peak) peak = ev.shaderIntensity;
        if (
          (idx === 0 || cueEvents.has(ev.type)) &&
          ev.type !== 'HOLD_PUSH' &&
          ev.type !== 'HOLD_POP' &&
          !playedTypes.has(ev.type)
        ) {
          playedTypes.add(ev.type);
          soundSynth.playEventBeat(ev);
        }
      });
      if (peak > 0) pushShaderSurge(peak);
    },
    [pushShaderSurge]
  );

  // Actions (synchronous ref mutex prevents double-click / overlapping POST races)
  const handleStartRun = useCallback(
    async (playerName, seed) => {
      if (actionInFlightRef.current) return;
      abortPlayback();
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await api.startNewGame(playerName, seed);
        if (!mountedRef.current) return;
        setReturnToTitle(false);
        setSelectedIndices([]);
        setPreview(null);
        setLiveHandScore(0);
        setLiveHandLabel('');
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        if (mountedRef.current) showError(err);
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [abortPlayback, applyPayload, pulseAmbientEvents, showError]
  );

  const handleMoveNode = useCallback(
    async (nodeId) => {
      if (actionInFlightRef.current || isAnimatingRef.current) return;
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await api.moveMap(nodeId);
        if (!mountedRef.current) return;
        setSelectedIndices([]);
        setPreview(null);
        setLiveHandScore(0);
        setLiveHandLabel('');
        setShowMapInShop(false);
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        if (mountedRef.current) showError(err);
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleSort = useCallback(
    async (by, algo) => {
      if (actionInFlightRef.current || isAnimatingRef.current) return;
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await api.sortHand(by, algo);
        if (!mountedRef.current) return;
        setSelectedIndices([]);
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        if (mountedRef.current) showError(err);
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleSwapRelics = useCallback(
    async (indexA, indexB) => {
      if (actionInFlightRef.current || isAnimatingRef.current || indexA === indexB) return;
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await api.swapRelics(indexA, indexB);
        if (!mountedRef.current) return;
        applyPayload(res);
        pushShaderSurge(0.22);
      } catch (err) {
        if (mountedRef.current) showError(err);
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [applyPayload, pushShaderSurge, showError]
  );

  const handleDiscardHand = useCallback(async () => {
    if (actionInFlightRef.current || isAnimatingRef.current || selectedIndices.length === 0) return;
    actionInFlightRef.current = true;
    setBusy(true);
    try {
      const res = await api.discardHand(selectedIndices);
      if (!mountedRef.current) return;
      setSelectedIndices([]);
      applyPayload(res);
      pulseAmbientEvents(res.events);
    } catch (err) {
      if (mountedRef.current) showError(err);
    } finally {
      actionInFlightRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }, [applyPayload, pulseAmbientEvents, selectedIndices, showError]);

  // Sequential Event Animator for POST /api/hand/play
  const handlePlayHand = useCallback(
    async (requestedStance) => {
      if (
        actionInFlightRef.current ||
        isAnimatingRef.current ||
        selectedIndices.length === 0 ||
        !gameState
      ) {
        return;
      }
      const stance = requestedStance === 'GUARD' ? 'GUARD' : 'STRIKE';

      const preHand = gameState.hand || [];
      const preRelics = gameState.relics || [];
      const preCombat = gameState.combat;
      const myPlaybackId = playbackIdRef.current + 1;
      playbackIdRef.current = myPlaybackId;

      actionInFlightRef.current = true;
      isAnimatingRef.current = true;
      setIsAnimating(true);
      setBusy(true);
      setSnapshotHand(preHand);
      setSnapshotRelics(preRelics);
      setSnapshotCombat(preCombat);
      setLiveHandScore(0);
      setLiveHandLabel('');

      try {
        const res = await api.playHand(selectedIndices, stance);
        if (!mountedRef.current || playbackIdRef.current !== myPlaybackId) return;

        setPreview(null);
        // Immediately update expression trace telemetry so Formula Ribbon glows right away
        if (res.telemetry?.expressionTrace) {
          setTelemetry((prev) => ({
            ...(prev || res.telemetry),
            expressionTrace: res.telemetry.expressionTrace,
          }));
        }

        const events = [...(res.events || [])].sort((a, b) => a.seq - b.seq);
        const scoredSet = new Set(
          events.filter((ev) => ev.type === 'CARD').map((ev) => ev.sourceIndex)
        );
        setScoringCardIndices(scoredSet);
        soundSynth.resetCombo();

        for (const ev of events) {
          if (!mountedRef.current || playbackIdRef.current !== myPlaybackId) return;
          setActiveEvent(ev);

          if (ev.type === 'HAND') {
            setLiveHandLabel(ev.label);
          }

          if (typeof ev.runningScore === 'number' && ev.runningScore > 0) {
            setLiveHandScore(ev.runningScore);
          }

          if (ev.type === 'ENEMY_HIT') {
            setSnapshotCombat((prev) =>
              prev?.enemy
                ? {
                    ...prev,
                    enemy: {
                      ...prev.enemy,
                      hp: Math.max(0, prev.enemy.maxHp - ev.runningScore),
                      armor: Math.max(0, prev.enemy.armor - (ev.deltaChips || 0)),
                    },
                  }
                : prev
            );
          }

          soundSynth.playEventBeat(ev);
          pushShaderSurge(ev.shaderIntensity);

          await cancellableSleep(getBeatDelay(ev));
        }

        if (!mountedRef.current || playbackIdRef.current !== myPlaybackId) return;
        setActiveEvent(null);
        setScoringCardIndices(null);
        setSnapshotHand(null);
        setSnapshotRelics(null);
        setSnapshotCombat(null);
        setSelectedIndices([]);
        applyPayload(res);
      } catch (err) {
        if (!mountedRef.current || playbackIdRef.current !== myPlaybackId) return;
        setActiveEvent(null);
        setScoringCardIndices(null);
        setSnapshotHand(null);
        setSnapshotRelics(null);
        setSnapshotCombat(null);
        showError(err);
      } finally {
        if (playbackIdRef.current === myPlaybackId) {
          actionInFlightRef.current = false;
          isAnimatingRef.current = false;
          if (mountedRef.current) {
            setIsAnimating(false);
            setBusy(false);
          }
        }
      }
    },
    [applyPayload, cancellableSleep, gameState, pushShaderSurge, selectedIndices, showError]
  );

  const handleBuySlot = useCallback(
    async (slot) => {
      if (actionInFlightRef.current || isAnimatingRef.current) return;
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await api.buyShopItem(slot);
        if (!mountedRef.current) return;
        applyPayload(res);
        pulseAmbientEvents(res.events);
      } catch (err) {
        if (mountedRef.current) showError(err);
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const runAction = useCallback(
    async (call) => {
      if (actionInFlightRef.current || isAnimatingRef.current) return null;
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await call();
        if (!mountedRef.current) return null;
        applyPayload(res);
        pulseAmbientEvents(res.events);
        return res;
      } catch (err) {
        if (mountedRef.current) showError(err);
        return null;
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleHoldPush = useCallback(
    async (index) => {
      if (isAnimatingRef.current || index === undefined || index === null) return;
      const res = await runAction(() => api.holdPush(index));
      if (res) setSelectedIndices([]);
    },
    [runAction]
  );

  const handleHoldPop = useCallback(async () => {
    if (isAnimatingRef.current) return;
    const res = await runAction(() => api.holdPop());
    if (res) setSelectedIndices([]);
  }, [runAction]);

  const handleClaimReward = useCallback((choice) => runAction(() => api.claimReward(choice, false)), [runAction]);
  const handleSkipReward = useCallback(() => runAction(() => api.claimReward(null, true)), [runAction]);
  const handleCampfireRest = useCallback(() => runAction(() => api.campfireAction('REST')), [runAction]);
  const handleCampfirePrune = useCallback(
    (cardId) => runAction(() => api.campfireAction('PRUNE', cardId)),
    [runAction]
  );
  const handleChooseEvent = useCallback((choice) => runAction(() => api.chooseEvent(choice)), [runAction]);
  const handleLeaveEvent = useCallback(() => runAction(() => api.leaveEvent()), [runAction]);
  const handleShopPrune = useCallback((cardId) => runAction(() => api.shopPruneCard(cardId)), [runAction]);

  const handleTraverseCodex = useCallback(
    async (mode) => {
      if (codexAbortRef.current) codexAbortRef.current.abort();
      const controller = new AbortController();
      codexAbortRef.current = controller;
      setCodexLoading(true);
      try {
        const res = await api.traverseCodex(mode, controller.signal);
        if (controller.signal.aborted || !mountedRef.current) return;
        wasOfflineRef.current = false;
        setOffline(false);
        if (res.telemetry?.codex) {
          setCachedCodex(res.telemetry.codex);
          setTelemetry((prev) =>
            prev ? { ...prev, codex: res.telemetry.codex } : res.telemetry
          );
        }
        pushShaderSurge(0.12);
      } catch (err) {
        if (err?.name !== 'AbortError' && mountedRef.current) {
          showError(err);
        }
      } finally {
        if (codexAbortRef.current === controller) {
          codexAbortRef.current = null;
          if (mountedRef.current) setCodexLoading(false);
        }
      }
    },
    [pushShaderSurge, showError]
  );

  const handleSaveScore = useCallback(
    async (playerName, score) => {
      if (actionInFlightRef.current) return null;
      actionInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await api.saveLeaderboard(playerName, score);
        if (!mountedRef.current) return null;
        if (isAnimatingRef.current) {
          if (res.telemetry?.avlTree) {
            setTelemetry((prev) =>
              prev ? { ...prev, avlTree: res.telemetry.avlTree } : res.telemetry
            );
          }
        } else {
          applyPayload(res);
        }
        pulseAmbientEvents(res.events);
        return res;
      } catch (err) {
        if (mountedRef.current) showError(err);
        return null;
      } finally {
        actionInFlightRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [applyPayload, pulseAmbientEvents, showError]
  );

  const handleRunBenchmark = useCallback(
    async (size) => {
      if (benchmarkInFlightRef.current) return;
      benchmarkInFlightRef.current = true;
      setBenchmarkLoading(true);
      try {
        const res = await api.runXrayBenchmark(size);
        if (!mountedRef.current) return;
        wasOfflineRef.current = false;
        setOffline(false);
        if (res.telemetry?.benchmark) {
          setCachedBenchmark(res.telemetry.benchmark);
          setTelemetry((prev) =>
            prev ? { ...prev, benchmark: res.telemetry.benchmark } : res.telemetry
          );
        }
        pulseAmbientEvents(res.events);
      } catch (err) {
        if (mountedRef.current) showError(err);
      } finally {
        benchmarkInFlightRef.current = false;
        if (mountedRef.current) setBenchmarkLoading(false);
      }
    },
    [pulseAmbientEvents, showError]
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

  const currentPhase = gameState?.phase;
  useEffect(() => {
    // Only revert to empty idle preview when zero cards are selected or not in combat.
    if (currentPhase !== 'COMBAT' || selectedIndices.length === 0) {
      previewRequestIdRef.current += 1;
      setPreview(null);
      return undefined;
    }
    if (isAnimating) {
      return undefined;
    }

    // Stale-while-fetching: keep previous preview displayed while this request runs.
    const reqId = ++previewRequestIdRef.current;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await api.previewHand(selectedIndices, controller.signal);
        if (
          !controller.signal.aborted &&
          mountedRef.current &&
          previewRequestIdRef.current === reqId
        ) {
          setPreview(res.preview);
        }
      } catch (err) {
        if (
          err?.name !== 'AbortError' &&
          mountedRef.current &&
          previewRequestIdRef.current === reqId
        ) {
          // Keep stale preview unless server explicitly invalidated selection
          setPreview((prev) => prev);
        }
      }
    }, 32);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [currentPhase, isAnimating, selectedIndices, gameState?.hand]);

  const handleReturnToTitle = useCallback(() => {
    soundSynth.playButtonClick();
    abortPlayback();
    actionInFlightRef.current = false;
    setBusy(false);
    setSelectedIndices([]);
    setPreview(null);
    setDeckOpen(false);
    setCodexOpen(false);
    setShowMapInShop(false);
    setReturnToTitle(true);
  }, [abortPlayback]);

  const handleCloseDeck = useCallback(() => setDeckOpen(false), []);
  const handleOpenDeck = useCallback(() => {
    setCodexOpen(false);
    setDeckOpen(true);
  }, []);
  const handleCloseCodex = useCallback(() => setCodexOpen(false), []);
  const handleOpenMapInShop = useCallback(() => setShowMapInShop(true), []);
  const handleOpenXrayStack = useCallback(() => {
    soundSynth.playButtonClick();
    setXrayOpen(true);
    setXrayTabRequest({ tab: 'stack', nonce: Date.now() });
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

  const effectivePhase = returnToTitle
    ? 'NO_GAME'
    : isAnimating
      ? 'COMBAT'
      : gameState?.phase || 'NO_GAME';
  const showRunChips = Boolean(gameState && effectivePhase !== 'NO_GAME');
  const isBossMode = Boolean(!returnToTitle && (snapshotCombat || gameState?.combat)?.isBoss);
  const isEliteMode = Boolean(!returnToTitle && (snapshotCombat || gameState?.combat)?.isElite);
  const isAudioDucked = Boolean(xrayOpen || codexOpen || deckOpen);

  useEffect(() => {
    bgmPlayer.setMood({
      phase: effectivePhase,
      isElite: isEliteMode,
      isBoss: isBossMode,
      modalOpen: isAudioDucked,
    });
  }, [effectivePhase, isEliteMode, isBossMode, isAudioDucked]);
  const isCompactHeader = leftPaneWidth < 1020;
  const isTightHeader = leftPaneWidth < 840;
  const isUltraTightHeader = leftPaneWidth < 680;
  const isMicroHeader = leftPaneWidth < 540;
  const maxXrayWidth = Math.max(MIN_XRAY_WIDTH, Math.floor(viewportWidth * 0.65));
  const isCompactArena = leftPaneWidth < 880;
  // Stale-while-fetching: preserve previous preview while selection is non-empty
  const activePreview = selectedIndices.length > 0 ? preview : null;

  return (
    <div className="relative flex h-screen w-screen overflow-hidden">
      {/* Reactive WebGL Balatro-style Swirling Liquid Background */}
      <VortexBackground
        shaderSignalRef={shaderSignalRef}
        crtEnabled={crtEnabled}
        isBoss={isBossMode}
      />

      {/* LEFT PANE: Active Game Viewport (squeezes smoothly when X-Ray opens) */}
      <div
        ref={leftPaneRef}
        data-testid="game-pane"
        className="relative z-10 flex-1 min-w-0 h-full overflow-hidden flex flex-col"
      >
        {/* Screen Shake Shell (animates imperatively without remounting the game tree) */}
        <motion.div
          animate={shakeControls}
          className="h-full w-full flex flex-col min-h-0"
        >
          {/* SLIM TRANSLUCENT SINGLE-LINE TOP HEADER BAR */}
          <header
            className={`relative z-30 h-11 shrink-0 bg-[#060912]/62 border-b border-white/[0.08] backdrop-blur-md flex items-center justify-between gap-2 overflow-visible ${
              isCompactHeader ? 'px-2.5' : 'px-4'
            }`}
          >
            {/* Brand + Non-Redundant Compact Telemetry */}
            <div className="flex items-center gap-2.5 min-w-0 shrink overflow-hidden">
              <div
                className={`font-display font-bold tracking-wider text-[#f6f1e7] flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                  isTightHeader ? 'text-sm' : 'text-[15px]'
                }`}
                title="STACKBREAKER"
              >
                <span className="w-2.5 h-2.5 rotate-45 rounded-[2px] bg-[#ff2e5b] shadow-[0_0_8px_rgba(255,46,91,0.8)] shrink-0" />
                {isMicroHeader ? (
                  <span>
                    S<span className="text-[#ff2e5b]">B</span>
                  </span>
                ) : (
                  <span>
                    STACK<span className="text-[#ff2e5b]">BREAKER</span>
                  </span>
                )}
              </div>

              {showRunChips ? (
                <div className="flex items-center gap-2 pl-2.5 border-l border-white/12 text-xs min-w-0">
                  {!isMicroHeader ? (
                    <span
                      className="font-mono-num text-[11px] font-bold text-[#c084fc] shrink-0 whitespace-nowrap"
                      title="Current Act"
                    >
                      ACT {ROMAN[gameState.act] || gameState.act}
                    </span>
                  ) : null}

                  {/* Show HP & Gold in header outside Combat (Combat already shows them in Player Vitals) */}
                  {effectivePhase !== 'COMBAT' ? (
                    <>
                      <span
                        className={`font-mono-num text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap ${
                          (gameState.playerHp ?? 0) <= (gameState.playerMaxHp ?? 45) * 0.3
                            ? 'text-[#ff2e5b]'
                            : 'text-[#10e58a]'
                        }`}
                        title="Player HP"
                      >
                        <Heart className="w-3 h-3 shrink-0 fill-current/25" />
                        {gameState.playerHp}/{gameState.playerMaxHp}
                      </span>
                      <span
                        className="font-mono-num text-[11px] font-bold text-[#f5b942] inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                        title="Gold"
                      >
                        <Coins className="w-3 h-3 shrink-0" />
                        {gameState.gold}g
                      </span>
                    </>
                  ) : (
                    <span
                      className="font-mono-num text-[11px] font-semibold text-[#9aa8bf] shrink-0 whitespace-nowrap"
                      title="Combat Turn"
                    >
                      T{gameState?.combat?.round ?? 1}
                    </span>
                  )}

                  {!isUltraTightHeader ? (
                    <span
                      className="font-mono-num text-[11px] font-bold text-[#e2e8f0] inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                      title="Run Score"
                    >
                      <Trophy className="w-3 h-3 text-[#f5b942] shrink-0" />
                      {(gameState.runScore ?? 0).toLocaleString()}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Right Compact Icon Controls + Cyan X-RAY Pill */}
            <div className="flex items-center gap-1.5 shrink-0">
              {showRunChips ? (
                <button
                  type="button"
                  title={`Deck (${gameState.masterDeckCount} cards)`}
                  aria-label={`View persistent deck (${gameState.masterDeckCount} cards)`}
                  onClick={() => {
                    soundSynth.playButtonClick();
                    handleOpenDeck();
                  }}
                  className="btn-tactile h-8 px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-mono-num font-bold text-[#e2e8f0] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Layers className="w-3.5 h-3.5 text-[#a78bfa] shrink-0" />
                  <span>{gameState.masterDeckCount}</span>
                </button>
              ) : null}

              <button
                type="button"
                title="Codex"
                aria-label="Open Relic and Item Codex"
                onClick={() => {
                  soundSynth.playButtonClick();
                  setDeckOpen(false);
                  setCodexOpen(true);
                }}
                className="btn-tactile h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-[#22d3ee] cursor-pointer shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCrtEnabled((v) => !v)}
                title={crtEnabled ? 'Disable CRT scanlines' : 'Enable CRT scanlines'}
                aria-label="Toggle CRT Scanlines"
                aria-pressed={crtEnabled}
                className={`btn-tactile h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${
                  crtEnabled
                    ? 'bg-[#10e58a]/14 border-[#10e58a]/40 text-[#6ee7b7]'
                    : 'bg-white/[0.04] border-white/10 text-[#8a94a8]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>

              <AudioPopover />

              {showRunChips ? (
                <button
                  type="button"
                  onClick={handleReturnToTitle}
                  title="New Run / Title"
                  aria-label="Return to Title / New Run"
                  className="btn-tactile h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              ) : null}

              {/* Distinct Cyan X-RAY [TAB] Pill */}
              <button
                type="button"
                aria-pressed={xrayOpen}
                title="Toggle DSA X-Ray Inspector (Tab)"
                onClick={() => {
                  soundSynth.playButtonClick();
                  setXrayOpen((v) => !v);
                }}
                className={`btn-tactile h-8 rounded-lg font-mono-num text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                  isTightHeader ? 'px-2' : 'px-2.5'
                } ${
                  xrayOpen
                    ? 'bg-[#22d3ee] border border-[#a5f3fc] text-[#05080f] shadow-[0_0_16px_rgba(34,211,238,0.5)]'
                    : 'bg-[#22d3ee]/16 hover:bg-[#22d3ee]/26 border border-[#22d3ee]/65 text-[#67e8f9]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>X-RAY</span>
                {!isTightHeader ? (
                  <span
                    className={`px-1 py-0.2 rounded text-[9.5px] border ${
                      xrayOpen
                        ? 'bg-black/20 border-black/25 text-[#05080f]'
                        : 'bg-[#070a12]/70 border-[#22d3ee]/35 text-[#22d3ee]'
                    }`}
                  >
                    TAB
                  </span>
                ) : null}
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

          {/* MAIN STAGE (CONTAINER-QUERIED FOR SPLIT-PANE ERGONOMICS) */}
          <main className="flex-1 min-h-0 relative overflow-hidden @container">
            {effectivePhase === 'NO_GAME' ? (
              <TitleOverlay
                onStartRun={handleStartRun}
                busy={busy}
                offline={offline}
                ranking={mergedTelemetry?.avlTree?.ranking || EMPTY_ARRAY}
              />
            ) : null}

            {effectivePhase === 'MAP' ? (
              <DungeonMap
                mapGraph={mergedTelemetry?.mapGraph}
                availableMoves={gameState?.availableMoves || EMPTY_ARRAY}
                onMoveNode={handleMoveNode}
                busy={busy}
              />
            ) : null}

            {effectivePhase === 'COMBAT' ? (
              <CombatArena
                state={gameState}
                telemetry={mergedTelemetry}
                displayHand={snapshotHand || gameState?.hand || EMPTY_ARRAY}
                displayRelics={snapshotRelics || gameState?.relics || EMPTY_ARRAY}
                displayCombat={snapshotCombat || gameState?.combat}
                selectedIndices={selectedIndices}
                scoringCardIndices={scoringCardIndices}
                preview={activePreview}
                activeEvent={activeEvent}
                liveHandScore={liveHandScore}
                liveHandLabel={liveHandLabel}
                isAnimating={isAnimating}
                busy={busy}
                isCompactPane={isCompactArena}
                onToggleCard={handleToggleCard}
                onClearSelection={handleClearSelection}
                onSort={handleSort}
                onPlayHand={handlePlayHand}
                onDiscardHand={handleDiscardHand}
                onHoldPush={handleHoldPush}
                onHoldPop={handleHoldPop}
                onSwapRelics={handleSwapRelics}
                onOpenDeck={handleOpenDeck}
                onOpenXrayStack={handleOpenXrayStack}
              />
            ) : null}

            {effectivePhase === 'SHOP' ? (
              showMapInShop ? (
                <div className="h-full w-full relative">
                  <DungeonMap
                    mapGraph={mergedTelemetry?.mapGraph}
                    availableMoves={gameState?.availableMoves || EMPTY_ARRAY}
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
                <div className="h-full w-full overflow-y-auto slim-scroll flex px-4 py-3">
                  <div className="w-full max-w-[1160px] m-auto flex flex-col gap-3.5">
                    <RelicShelf
                      relics={gameState?.relics || EMPTY_ARRAY}
                      relicLimit={gameState?.relicLimit ?? 6}
                      onSwapRelics={handleSwapRelics}
                      disabled={busy}
                      compact={isCompactArena}
                    />
                    <ShopModal
                      shop={gameState?.shop}
                      gold={gameState?.gold ?? 0}
                      relicCount={gameState?.relics?.length ?? 0}
                      relicLimit={gameState?.relicLimit ?? 6}
                      handLimit={gameState?.handLimit ?? 8}
                      maxHandLimit={gameState?.maxHandLimit ?? 10}
                      availableMoves={gameState?.availableMoves || EMPTY_ARRAY}
                      mapNodes={mergedTelemetry?.mapGraph?.nodes || EMPTY_ARRAY}
                      onBuySlot={handleBuySlot}
                      onMoveNode={handleMoveNode}
                      onOpenMap={handleOpenMapInShop}
                      masterDeck={gameState?.masterDeck || EMPTY_ARRAY}
                      onPrune={handleShopPrune}
                      busy={busy}
                    />
                  </div>
                </div>
              )
            ) : null}

            {effectivePhase === 'REWARD' ? (
              <RewardScreen
                reward={gameState?.reward}
                relicCount={gameState?.relics?.length ?? 0}
                relicLimit={gameState?.relicLimit ?? 6}
                masterDeckCount={gameState?.masterDeckCount ?? 0}
                onClaim={handleClaimReward}
                onSkip={handleSkipReward}
                busy={busy}
              />
            ) : null}

            {effectivePhase === 'CAMPFIRE' ? (
              <CampfireScreen
                key={`camp-${gameState?.currentNodeId}`}
                campfire={gameState?.campfire}
                hp={gameState?.playerHp ?? 0}
                maxHp={gameState?.playerMaxHp ?? 60}
                masterDeck={gameState?.masterDeck || EMPTY_ARRAY}
                onRest={handleCampfireRest}
                onPrune={handleCampfirePrune}
                busy={busy}
              />
            ) : null}

            {effectivePhase === 'EVENT' ? (
              <EventScreen
                event={gameState?.event}
                gold={gameState?.gold ?? 0}
                hp={gameState?.playerHp ?? 0}
                maxHp={gameState?.playerMaxHp ?? 60}
                onChoose={handleChooseEvent}
                onLeave={handleLeaveEvent}
                busy={busy}
              />
            ) : null}

            {effectivePhase === 'VICTORY' || effectivePhase === 'GAME_OVER' ? (
              <EndgameModal
                state={gameState}
                avlTree={mergedTelemetry?.avlTree}
                onSaveScore={handleSaveScore}
                onStartFresh={handleReturnToTitle}
                busy={busy}
              />
            ) : null}
          </main>
        </motion.div>

        {/* ERROR TOAST (anchored to game pane) */}
        <AnimatePresence>
          {errorToast ? (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="absolute bottom-4 right-4 z-50 max-w-md rounded-xl bg-[#270a14]/95 border border-[#ff2e5b]/70 px-4 py-3 shadow-2xl flex items-start gap-3"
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

        <DeckModal
          isOpen={deckOpen}
          masterDeck={gameState?.masterDeck || EMPTY_ARRAY}
          onClose={handleCloseDeck}
        />

        {/* CODEX MODAL (scoped inside game pane so X-Ray stays visible) */}
        <CodexModal
          isOpen={codexOpen}
          codex={cachedCodex}
          loading={codexLoading}
          onTraverse={handleTraverseCodex}
          onClose={handleCloseCodex}
        />
      </div>

      {/* DRAGGABLE SPLIT-PANE RESIZE HANDLE */}
      {xrayOpen ? (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize DSA X-Ray panel"
          aria-valuenow={xrayWidth}
          aria-valuemin={MIN_XRAY_WIDTH}
          aria-valuemax={maxXrayWidth}
          tabIndex={0}
          data-testid="xray-splitter"
          title="Drag to resize · Double-click to reset (520px)"
          onPointerDown={handleSplitterPointerDown}
          onDoubleClick={handleSplitterDoubleClick}
          onKeyDown={handleSplitterKeyDown}
          className={`group relative z-20 shrink-0 w-1.5 h-full cursor-col-resize select-none flex items-center justify-center border-l transition-colors ${
            isDraggingSplitter
              ? 'bg-[#22d3ee]/24 border-[#22d3ee]/70'
              : 'bg-[#090d17]/92 border-white/10 hover:bg-[#22d3ee]/16 hover:border-[#22d3ee]/45'
          }`}
        >
          {/* Generous invisible pointer hit target without affecting layout width */}
          <span className="absolute inset-y-0 -inset-x-1.5" aria-hidden="true" />
          {/* Tactile centered pill grip */}
          <span
            className={`relative z-10 w-1 rounded-full transition-[height,background-color,box-shadow] duration-150 ${
              isDraggingSplitter
                ? 'h-16 bg-[#22d3ee] shadow-[0_0_14px_rgba(34,211,238,0.9)]'
                : 'h-11 bg-white/25 group-hover:h-14 group-hover:bg-[#22d3ee] group-hover:shadow-[0_0_12px_rgba(34,211,238,0.75)]'
            }`}
          />
        </div>
      ) : null}

      {/* RIGHT PANE: Docked DSA X-Ray Viva Inspector */}
      <div
        data-testid="xray-pane"
        aria-hidden={!xrayOpen}
        style={{
          width: xrayOpen ? `${xrayWidth}px` : '0px',
          transition: isDraggingSplitter
            ? 'none'
            : 'width 240ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
        className="relative z-20 shrink-0 h-full overflow-hidden"
      >
        {xrayOpen ? (
          <div style={{ width: `${xrayWidth}px` }} className="h-full">
            <XRayDrawer
              onClose={handleCloseXray}
              telemetry={mergedTelemetry}
              deckCount={gameState?.deckCount ?? 0}
              discardCount={gameState?.discardCount ?? 0}
              discardTop={gameState?.discardTop || EMPTY_ARRAY}
              holdStack={gameState?.holdStack || EMPTY_ARRAY}
              holdLimit={gameState?.holdLimit ?? 3}
              masterDeck={gameState?.masterDeck || EMPTY_ARRAY}
              onSaveLeaderboard={handleSaveScore}
              onRunBenchmark={handleRunBenchmark}
              busy={busy}
              benchmarkLoading={benchmarkLoading}
              requestedTab={xrayTabRequest}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
