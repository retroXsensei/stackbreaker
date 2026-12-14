const STORAGE_KEY = 'stackbreaker.audio.v1';

const DEFAULT_SETTINGS = {
  musicVolume: 0.35,
  sfxVolume: 0.78,
  musicMuted: false,
  sfxMuted: false,
  globalMuted: false,
};

function clamp01(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function loadSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      musicVolume: clamp01(parsed.musicVolume, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      musicMuted: Boolean(parsed.musicMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
      globalMuted: Boolean(parsed.globalMuted),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.unlocked = false;
    this.hidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
    this.visibilityAttached = false;
    this.visibilityRefCount = 0;

    this.settings = loadSettings();
    this.snapshot = { ...this.settings };
    this.listeners = new Set();
    this.unlockListeners = new Set();

    // Cached procedural buffers (allocated once per AudioContext to keep GC/CPU tiny)
    this.noiseBuffer = null;
    this.crackleBuffer = null;
    this.softClipCurve = null;

    this._onVisibilityChange = this._onVisibilityChange.bind(this);
  }

  getSnapshot() {
    return this.snapshot;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onUnlock(listener) {
    this.unlockListeners.add(listener);
    if (this.unlocked && this.ctx) {
      try {
        listener(this.ctx);
      } catch {
        // Ignore subscriber error
      }
    }
    return () => {
      this.unlockListeners.delete(listener);
    };
  }

  _emit() {
    this.snapshot = { ...this.settings };
    saveSettings(this.settings);
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber error
      }
    });
  }

  isEffectivelyMuted() {
    return (
      this.settings.globalMuted ||
      (this.settings.musicMuted && this.settings.sfxMuted)
    );
  }

  isMusicAudible() {
    return !this.settings.globalMuted && !this.settings.musicMuted && this.settings.musicVolume > 0.001;
  }

  isSfxAudible() {
    return !this.settings.globalMuted && !this.settings.sfxMuted && this.settings.sfxVolume > 0.001;
  }

  attachVisibilityHandling() {
    if (typeof document === 'undefined') return () => {};
    this.visibilityRefCount += 1;
    if (!this.visibilityAttached) {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
      this.visibilityAttached = true;
    }
    return () => {
      this.visibilityRefCount = Math.max(0, this.visibilityRefCount - 1);
      if (this.visibilityRefCount === 0 && this.visibilityAttached) {
        document.removeEventListener('visibilitychange', this._onVisibilityChange);
        this.visibilityAttached = false;
      }
    };
  }

  _onVisibilityChange() {
    if (typeof document === 'undefined') return;
    this.hidden = Boolean(document.hidden);
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    if (this.hidden) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.04);
      setTimeout(() => {
        if (this.hidden && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 150);
    } else if (!this.settings.globalMuted && this.unlocked) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(1, now, 0.05);
    }
  }

  _createGraph() {
    if (this.ctx || typeof window === 'undefined') return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    const musicGain = ctx.createGain();
    const sfxGain = ctx.createGain();

    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.16, ctx.currentTime);

    musicGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.compressor = compressor;
    this.musicGain = musicGain;
    this.sfxGain = sfxGain;

    this._applyGains(true);
    return ctx;
  }

  _applyGains(immediate = false) {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const { musicVolume, sfxVolume, musicMuted, sfxMuted, globalMuted } = this.settings;

    const targetMaster = globalMuted || this.hidden ? 0.0001 : 1;
    const targetMusic = musicMuted ? 0.0001 : Math.max(0.0001, musicVolume);
    const targetSfx = sfxMuted ? 0.0001 : Math.max(0.0001, sfxVolume);

    if (immediate) {
      this.masterGain.gain.setValueAtTime(globalMuted ? 0 : 1, now);
      this.musicGain.gain.setValueAtTime(musicMuted ? 0 : musicVolume, now);
      this.sfxGain.gain.setValueAtTime(sfxMuted ? 0 : sfxVolume, now);
    } else {
      this.masterGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.025);
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.03);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.02);
    }
  }

  unlock() {
    if (typeof window === 'undefined') return null;
    this.unlocked = true;
    const ctx = this._createGraph();
    if (!ctx) return null;

    if (!this.settings.globalMuted && !this.hidden && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this._applyGains(false);

    this.unlockListeners.forEach((fn) => {
      try {
        fn(ctx);
      } catch {
        // Ignore subscriber error
      }
    });
    return ctx;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const hasActivation =
      this.unlocked ||
      Boolean(navigator?.userActivation?.hasBeenActive) ||
      Boolean(navigator?.userActivation?.isActive);
    if (!hasActivation) return null;

    if (!this.ctx) {
      this._createGraph();
    }
    if (!this.ctx) return null;
    if (this.settings.globalMuted || this.hidden) return null;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getNoiseBuffer() {
    if (!this.ctx) return null;
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(this.ctx.sampleRate * 1.0);
    const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  getCrackleBuffer() {
    if (!this.ctx) return null;
    if (this.crackleBuffer && this.crackleBuffer.sampleRate === this.ctx.sampleRate) {
      return this.crackleBuffer;
    }
    const seconds = 3.0;
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Soft dust bed + sparse vinyl ticks
      const r = Math.random();
      let sample = (Math.random() * 2 - 1) * 0.03;
      if (r < 0.00055) {
        sample += (Math.random() * 2 - 1) * 0.85;
      } else if (r < 0.0022) {
        sample += (Math.random() * 2 - 1) * 0.28;
      }
      data[i] = sample;
    }
    this.crackleBuffer = buf;
    return buf;
  }

  getSoftClipCurve() {
    if (this.softClipCurve) return this.softClipCurve;
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * 2.4);
    }
    this.softClipCurve = curve;
    return curve;
  }

  setGlobalMuted(value) {
    const next = Boolean(value);
    if (this.settings.globalMuted === next) return;
    this.settings.globalMuted = next;
    this._applyGains(false);
    if (this.ctx) {
      if (next && this.ctx.state === 'running') {
        setTimeout(() => {
          if (this.settings.globalMuted && this.ctx && this.ctx.state === 'running') {
            this.ctx.suspend().catch(() => {});
          }
        }, 90);
      } else if (!next && this.unlocked && !this.hidden && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    this._emit();
  }

  setMusicVolume(value) {
    const next = clamp01(value, this.settings.musicVolume);
    this.settings.musicVolume = next;
    if (next > 0 && this.settings.musicMuted) {
      this.settings.musicMuted = false;
    }
    this._applyGains(false);
    this._emit();
  }

  setSfxVolume(value) {
    const next = clamp01(value, this.settings.sfxVolume);
    this.settings.sfxVolume = next;
    if (next > 0 && this.settings.sfxMuted) {
      this.settings.sfxMuted = false;
    }
    this._applyGains(false);
    this._emit();
  }

  setMusicMuted(value) {
    const next = Boolean(value);
    if (this.settings.musicMuted === next) return;
    this.settings.musicMuted = next;
    this._applyGains(false);
    this._emit();
  }

  setSfxMuted(value) {
    const next = Boolean(value);
    if (this.settings.sfxMuted === next) return;
    this.settings.sfxMuted = next;
    this._applyGains(false);
    this._emit();
  }
}

export const audioEngine = new AudioEngine();
