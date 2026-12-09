const SCALE_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];

class SoundSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(value) {
    this.muted = Boolean(value);
  }

  playTone(freq, { type = 'triangle', duration = 0.14, gain = 0.12, delay = 0, endFreq = null } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoiseBurst({ duration = 0.045, gain = 0.08, freq = 1800, delay = 0 } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(1.8, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(now);
  }

  playCardClick(selected = true) {
    this.playNoiseBurst({ duration: 0.032, gain: 0.09, freq: selected ? 2400 : 1400 });
    this.playTone(selected ? 620 : 420, {
      type: 'triangle',
      duration: 0.06,
      gain: 0.07,
      endFreq: selected ? 840 : 300,
    });
  }

  playButtonClick() {
    this.playTone(520, { type: 'sine', duration: 0.045, gain: 0.055, endFreq: 380 });
  }

  playSortWhoosh() {
    for (let i = 0; i < 4; i++) {
      this.playTone(360 + i * 110, {
        type: 'triangle',
        duration: 0.06,
        gain: 0.05,
        delay: i * 0.035,
      });
    }
  }

  playRelicSwap() {
    this.playTone(440, { type: 'triangle', duration: 0.09, gain: 0.08, endFreq: 660 });
    this.playTone(660, { type: 'sine', duration: 0.11, gain: 0.06, delay: 0.045, endFreq: 880 });
  }

  playBassThump(intensity = 0.6) {
    const level = Math.min(0.24, 0.12 + intensity * 0.12);
    this.playTone(135, { type: 'sine', duration: 0.24, gain: level, endFreq: 38 });
    this.playTone(92, { type: 'sawtooth', duration: 0.16, gain: level * 0.45, endFreq: 42 });
    this.playNoiseBurst({ duration: 0.06, gain: 0.09, freq: 520 });
  }

  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, {
        type: 'triangle',
        duration: idx === notes.length - 1 ? 0.48 : 0.16,
        gain: 0.11,
        delay: idx * 0.09,
      });
      this.playTone(n * 1.5, {
        type: 'sine',
        duration: idx === notes.length - 1 ? 0.44 : 0.14,
        gain: 0.05,
        delay: idx * 0.09 + 0.015,
      });
    });
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, {
        type: 'sawtooth',
        duration: 0.26,
        gain: 0.07,
        delay: idx * 0.12,
        endFreq: n * 0.94,
      });
    });
  }

  playEventBeat(event, stepIndex = 0) {
    if (!event || this.muted) return;

    const semitone = SCALE_SEMITONES[stepIndex % SCALE_SEMITONES.length];
    const octaveBoost = Math.floor(stepIndex / SCALE_SEMITONES.length) * 0.5;
    const chimeFreq = 293.66 * Math.pow(2, (semitone + octaveBoost * 12) / 12);

    switch (event.type) {
      case 'HAND':
        this.playTone(261.63, { type: 'triangle', duration: 0.16, gain: 0.09 });
        this.playTone(392.0, { type: 'triangle', duration: 0.18, gain: 0.08, delay: 0.03 });
        break;
      case 'CARD':
        this.playNoiseBurst({ duration: 0.025, gain: 0.06, freq: 2600 });
        this.playTone(chimeFreq, { type: 'triangle', duration: 0.16, gain: 0.09 });
        this.playTone(chimeFreq * 2, { type: 'sine', duration: 0.12, gain: 0.04, delay: 0.01 });
        break;
      case 'CARD_DEBUFFED':
        this.playTone(130, { type: 'sawtooth', duration: 0.16, gain: 0.08, endFreq: 86 });
        break;
      case 'RELIC':
        if (event.op === 'X_MULT' || event.op === 'ADD_MULT') {
          this.playBassThump(event.shaderIntensity || 0.6);
          this.playTone(chimeFreq * 1.25, { type: 'triangle', duration: 0.22, gain: 0.1, delay: 0.02 });
          this.playTone(chimeFreq * 1.875, { type: 'sine', duration: 0.24, gain: 0.07, delay: 0.04 });
        } else {
          this.playTone(chimeFreq * 1.15, { type: 'triangle', duration: 0.18, gain: 0.1 });
          this.playTone(chimeFreq * 1.5, { type: 'sine', duration: 0.16, gain: 0.05, delay: 0.02 });
        }
        break;
      case 'RELIC_IDLE':
        this.playTone(220, { type: 'sine', duration: 0.05, gain: 0.03 });
        break;
      case 'SCORE':
        if ((event.shaderIntensity || 0) >= 0.7) {
          this.playBassThump(event.shaderIntensity);
        }
        this.playTone(523.25, { type: 'triangle', duration: 0.28, gain: 0.11 });
        this.playTone(659.25, { type: 'triangle', duration: 0.3, gain: 0.09, delay: 0.03 });
        this.playTone(783.99, { type: 'sine', duration: 0.34, gain: 0.08, delay: 0.06 });
        break;
      case 'BLIND_CLEARED':
      case 'BOSS_DEFEATED':
        this.playVictoryFanfare();
        break;
      case 'BOSS_INTENT':
      case 'DEBUFF_ROTATE':
        this.playTone(155.56, { type: 'sawtooth', duration: 0.24, gain: 0.08, endFreq: 110 });
        this.playTone(220, { type: 'triangle', duration: 0.2, gain: 0.06, delay: 0.05, endFreq: 146.83 });
        break;
      case 'GAME_OVER':
        this.playGameOver();
        break;
      case 'PURCHASE':
        this.playTone(987.77, { type: 'triangle', duration: 0.09, gain: 0.09 });
        this.playTone(1318.51, { type: 'triangle', duration: 0.18, gain: 0.1, delay: 0.07 });
        break;
      case 'REWARD':
        this.playTone(880, { type: 'sine', duration: 0.12, gain: 0.08 });
        this.playTone(1174.66, { type: 'sine', duration: 0.16, gain: 0.08, delay: 0.06 });
        break;
      case 'LEADERBOARD_INSERT':
        this.playTone(587.33, { type: 'triangle', duration: 0.14, gain: 0.09 });
        this.playTone(880, { type: 'triangle', duration: 0.22, gain: 0.09, delay: 0.07 });
        if ((event.shaderIntensity || 0) >= 0.7) {
          this.playTone(1174.66, { type: 'sine', duration: 0.3, gain: 0.09, delay: 0.14 });
        }
        break;
      default:
        this.playTone(440, { type: 'sine', duration: 0.07, gain: 0.04 });
    }
  }
}

export const soundSynth = new SoundSynth();
