import { audioEngine } from './audioEngine';
import { bgmPlayer } from './bgm';

function jitter(value, spread = 0.04) {
  return value * (1 + (Math.random() * 2 - 1) * spread);
}

function comboPitchMultiplier(step) {
  return Math.pow(2, Math.min(Math.max(0, step), 16) / 14);
}

class SoundSynth {
  constructor() {
    this.comboStep = 0;
    this.lastHoverMs = 0;
  }

  unlock() {
    return audioEngine.unlock();
  }

  isMuted() {
    return audioEngine.getSnapshot().globalMuted;
  }

  setMuted(value) {
    audioEngine.setGlobalMuted(value);
  }

  resetCombo() {
    this.comboStep = 0;
  }

  _ready() {
    if (!audioEngine.isSfxAudible()) return null;
    const ctx = audioEngine.ensureContext();
    if (!ctx || !audioEngine.sfxGain) return null;
    return ctx;
  }

  _tone(
    freq,
    {
      type = 'triangle',
      duration = 0.12,
      gain = 0.12,
      delay = 0,
      attack = 0.008,
      endFreq = null,
      filterFreq = null,
      filterType = 'lowpass',
      q = 1,
      drive = false,
      pitchJitter = 0,
    } = {}
  ) {
    const ctx = this._ready();
    if (!ctx) return;

    const f0 = pitchJitter > 0 ? jitter(freq, pitchJitter) : freq;
    const f1 =
      endFreq !== null
        ? Math.max(20, pitchJitter > 0 ? jitter(endFreq, pitchJitter) : endFreq)
        : null;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== null) {
      osc.frequency.exponentialRampToValueAtTime(f1, now + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + Math.min(attack, duration * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    let last = osc;
    let shaper = null;
    let filter = null;

    if (drive) {
      shaper = ctx.createWaveShaper();
      shaper.curve = audioEngine.getSoftClipCurve();
      shaper.oversample = 'none';
      last.connect(shaper);
      last = shaper;
    }

    if (filterFreq !== null) {
      filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);
      last.connect(filter);
      last = filter;
    }

    last.connect(env);
    env.connect(audioEngine.sfxGain);

    osc.onended = () => {
      osc.disconnect();
      if (shaper) shaper.disconnect();
      if (filter) filter.disconnect();
      env.disconnect();
    };
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  _noise({
    duration = 0.045,
    gain = 0.09,
    delay = 0,
    filterType = 'bandpass',
    freq = 2000,
    endFreq = null,
    q = 1.6,
    attack = 0.003,
    pitchJitter = 0.04,
  } = {}) {
    const ctx = this._ready();
    if (!ctx) return;
    const buf = audioEngine.getNoiseBuffer();
    if (!buf) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const maxOffset = Math.max(0.01, buf.duration - duration - 0.02);
    const offset = Math.random() * maxOffset;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    const f0 = pitchJitter > 0 ? jitter(freq, pitchJitter) : freq;
    filter.frequency.setValueAtTime(f0, now);
    if (endFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration);
    }
    filter.Q.setValueAtTime(q, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + Math.min(attack, duration * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(audioEngine.sfxGain);

    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      env.disconnect();
    };
    src.start(now, offset, duration + 0.01);
  }

  // ==================== CARD FOLEY ====================

  playCardHover() {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastHoverMs < 46) return;
    this.lastHoverMs = nowMs;

    // Whisper-soft cardstock flick
    this._noise({
      duration: 0.024,
      gain: 0.042,
      filterType: 'highpass',
      freq: 3600,
      q: 0.9,
      pitchJitter: 0.05,
    });
    this._tone(1250, {
      type: 'sine',
      duration: 0.022,
      gain: 0.016,
      attack: 0.002,
      endFreq: 1620,
      pitchJitter: 0.04,
    });
  }

  playCardClick(selected = true) {
    if (selected) {
      // Crisp bright lift snap
      this._noise({
        duration: 0.032,
        gain: 0.11,
        filterType: 'bandpass',
        freq: 2900,
        endFreq: 4200,
        q: 1.4,
      });
      this._tone(580, {
        type: 'triangle',
        duration: 0.058,
        gain: 0.085,
        attack: 0.003,
        endFreq: 860,
        pitchJitter: 0.04,
      });
      this._tone(1160, {
        type: 'sine',
        duration: 0.042,
        gain: 0.035,
        delay: 0.006,
        endFreq: 1480,
        pitchJitter: 0.04,
      });
    } else {
      // Warmer lower tuck back into fan
      this._noise({
        duration: 0.03,
        gain: 0.085,
        filterType: 'bandpass',
        freq: 1750,
        endFreq: 980,
        q: 1.5,
      });
      this._tone(430, {
        type: 'triangle',
        duration: 0.06,
        gain: 0.072,
        attack: 0.003,
        endFreq: 270,
        pitchJitter: 0.04,
      });
    }
  }

  playCardDeal(count = 5) {
    const n = Math.max(1, Math.min(8, count));
    for (let i = 0; i < n; i++) {
      const d = i * 0.036;
      this._noise({
        duration: 0.034,
        gain: 0.065,
        delay: d,
        filterType: 'bandpass',
        freq: 2300 + i * 160,
        endFreq: 3200 + i * 140,
        q: 1.5,
      });
      this._tone(340 + i * 38, {
        type: 'triangle',
        duration: 0.045,
        gain: 0.035,
        delay: d,
        endFreq: 490 + i * 44,
        pitchJitter: 0.03,
      });
    }
  }

  playSortWhoosh() {
    // Staggered papery riffle cascade
    for (let i = 0; i < 6; i++) {
      const d = i * 0.026;
      this._noise({
        duration: 0.03,
        gain: 0.07,
        delay: d,
        filterType: 'bandpass',
        freq: 2100 + i * 280,
        q: 1.9,
      });
      this._tone(360 + i * 74, {
        type: 'triangle',
        duration: 0.052,
        gain: 0.046,
        delay: d,
        endFreq: 440 + i * 86,
        pitchJitter: 0.03,
      });
    }
  }

  playCardDiscard() {
    // Airy downward cardstock swoosh + muted tuck
    this._noise({
      duration: 0.11,
      gain: 0.11,
      filterType: 'bandpass',
      freq: 2600,
      endFreq: 680,
      q: 1.1,
    });
    this._tone(320, {
      type: 'triangle',
      duration: 0.09,
      gain: 0.075,
      delay: 0.045,
      endFreq: 135,
      pitchJitter: 0.04,
    });
  }

  // ==================== RELICS & NAVIGATION ====================

  playRelicGrab() {
    // Faint metallic coin tick on drag start
    this._noise({
      duration: 0.018,
      gain: 0.05,
      filterType: 'highpass',
      freq: 4600,
    });
    this._tone(1680, {
      type: 'sine',
      duration: 0.055,
      gain: 0.05,
      attack: 0.002,
      endFreq: 1920,
      pitchJitter: 0.04,
    });
  }

  playRelicSwap() {
    // Crisp double-click magnetic latch
    this._noise({
      duration: 0.02,
      gain: 0.075,
      filterType: 'bandpass',
      freq: 3400,
      q: 2.2,
    });
    this._tone(520, {
      type: 'triangle',
      duration: 0.065,
      gain: 0.085,
      attack: 0.002,
      endFreq: 780,
      pitchJitter: 0.03,
    });
    this._noise({
      duration: 0.024,
      gain: 0.09,
      delay: 0.052,
      filterType: 'highpass',
      freq: 3900,
    });
    this._tone(880, {
      type: 'sine',
      duration: 0.095,
      gain: 0.095,
      delay: 0.05,
      attack: 0.002,
      endFreq: 1180,
      pitchJitter: 0.03,
    });
  }

  playButtonClick() {
    // Tight low-mid tactile arcade switch click
    this._noise({
      duration: 0.016,
      gain: 0.065,
      filterType: 'bandpass',
      freq: 2200,
      q: 1.8,
    });
    this._tone(310, {
      type: 'triangle',
      duration: 0.042,
      gain: 0.075,
      attack: 0.002,
      endFreq: 185,
      pitchJitter: 0.04,
    });
  }

  playMapEnter(nodeType = 'COMBAT') {
    const isHeavy = nodeType === 'BOSS' || nodeType === 'ELITE';
    if (isHeavy) {
      // Deeper resonant swell for Elite/Boss rooms
      this._tone(92, {
        type: 'sine',
        duration: 0.34,
        gain: 0.22,
        attack: 0.012,
        endFreq: 46,
      });
      this._tone(138.59, {
        type: 'sawtooth',
        duration: 0.28,
        gain: 0.09,
        delay: 0.02,
        filterFreq: 680,
        endFreq: 110,
      });
      this._noise({
        duration: 0.14,
        gain: 0.08,
        filterType: 'lowpass',
        freq: 920,
        endFreq: 240,
      });
    } else {
      // Grounded punchy pulse into normal room
      this._tone(165, {
        type: 'triangle',
        duration: 0.14,
        gain: 0.13,
        attack: 0.005,
        endFreq: 88,
        pitchJitter: 0.03,
      });
      this._tone(440, {
        type: 'sine',
        duration: 0.11,
        gain: 0.06,
        delay: 0.025,
        endFreq: 554.37,
        pitchJitter: 0.03,
      });
    }
  }

  // ==================== ESCALATING COMBAT SCORING ====================

  playScoreChip(step = this.comboStep) {
    const mul = comboPitchMultiplier(step);
    const baseFreq = 392.0 * mul;

    // Snappy ceramic poker-chip click
    this._noise({
      duration: 0.02,
      gain: 0.095,
      filterType: 'bandpass',
      freq: Math.min(7200, 3200 * (0.8 + mul * 0.25)),
      q: 3.0,
    });
    // Crisp rising harmonic ping
    this._tone(baseFreq, {
      type: 'triangle',
      duration: 0.13,
      gain: 0.11,
      attack: 0.003,
      endFreq: baseFreq * 1.04,
      pitchJitter: 0.015,
    });
    this._tone(baseFreq * 2, {
      type: 'sine',
      duration: 0.1,
      gain: 0.05,
      delay: 0.008,
      attack: 0.003,
    });
  }

  playRelicFlat(step = this.comboStep) {
    const mul = comboPitchMultiplier(step);
    const root = 329.63 * mul;
    // Chunky punchy chord pop stepping up in pitch
    this._noise({
      duration: 0.028,
      gain: 0.08,
      filterType: 'bandpass',
      freq: 2600,
      q: 2.0,
    });
    this._tone(root, {
      type: 'triangle',
      duration: 0.16,
      gain: 0.12,
      attack: 0.004,
    });
    this._tone(root * 1.25, {
      type: 'triangle',
      duration: 0.15,
      gain: 0.085,
      delay: 0.014,
    });
    this._tone(root * 1.5, {
      type: 'sine',
      duration: 0.16,
      gain: 0.07,
      delay: 0.026,
    });
  }

  playRelicMult(step = this.comboStep, shaderIntensity = 0.65) {
    const mul = comboPitchMultiplier(step);
    const punch = Math.min(1, Math.max(0.35, Number(shaderIntensity) || 0.65));
    const root = 349.23 * mul;

    // 1. Thick low-end sub thump
    this._tone(128, {
      type: 'sine',
      duration: 0.24,
      gain: 0.18 + punch * 0.11,
      attack: 0.004,
      endFreq: 38,
    });
    // 2. Slightly driven bright harmonic snap
    this._tone(root, {
      type: 'sawtooth',
      duration: 0.19,
      gain: 0.085 + punch * 0.045,
      delay: 0.012,
      filterFreq: 2600 + punch * 2200,
      drive: true,
    });
    this._tone(root * 1.5, {
      type: 'triangle',
      duration: 0.22,
      gain: 0.09,
      delay: 0.024,
    });
    // 3. Short airy sparkle tail
    this._noise({
      duration: 0.09,
      gain: 0.06 + punch * 0.04,
      delay: 0.02,
      filterType: 'highpass',
      freq: 4800,
    });
    this._tone(root * 3, {
      type: 'sine',
      duration: 0.18,
      gain: 0.045,
      delay: 0.036,
    });
  }

  // ==================== TACTICAL POKER-BATTLER CUES ====================

  playStrike(intensity = 0.6, isKill = false) {
    const power = Math.min(1, Math.max(0.3, Number(intensity) || 0.6));
    // Forward swipe
    this._noise({
      duration: 0.065,
      gain: 0.1,
      filterType: 'bandpass',
      freq: 950,
      endFreq: 3400,
      q: 1.2,
    });
    // Heavy layered impact thump
    this._tone(142, {
      type: 'sine',
      duration: 0.26,
      gain: 0.2 + power * 0.1,
      delay: 0.035,
      attack: 0.003,
      endFreq: 36,
    });
    this._tone(96, {
      type: 'sawtooth',
      duration: 0.17,
      gain: 0.08 + power * 0.05,
      delay: 0.035,
      filterFreq: 880 + power * 900,
      drive: true,
      endFreq: 44,
    });
    this._noise({
      duration: 0.08,
      gain: 0.11 + power * 0.05,
      delay: 0.035,
      filterType: 'bandpass',
      freq: 780,
      q: 0.9,
    });

    if (isKill) {
      // Crisp resonant shatter on enemy kill
      this._noise({
        duration: 0.16,
        gain: 0.12,
        delay: 0.07,
        filterType: 'highpass',
        freq: 3200,
      });
      this._tone(880, {
        type: 'triangle',
        duration: 0.24,
        gain: 0.09,
        delay: 0.07,
        endFreq: 1318.5,
      });
    }
  }

  playGuard() {
    // Pure resonant crystalline-steel shield lock chord (zero attack/damage thud)
    this._noise({
      duration: 0.03,
      gain: 0.065,
      filterType: 'highpass',
      freq: 4200,
    });
    const chord = [440, 659.25, 880, 1318.51];
    chord.forEach((f, idx) => {
      this._tone(f, {
        type: idx < 2 ? 'triangle' : 'sine',
        duration: 0.24,
        gain: idx === 0 ? 0.095 : 0.065,
        delay: idx * 0.02,
        attack: 0.004,
        filterFreq: 3600,
      });
    });
  }

  playHoldPush() {
    // Snug sliding-into-sleeve click
    this._noise({
      duration: 0.055,
      gain: 0.085,
      filterType: 'bandpass',
      freq: 2100,
      endFreq: 1100,
      q: 1.6,
    });
    this._tone(480, {
      type: 'triangle',
      duration: 0.07,
      gain: 0.075,
      delay: 0.02,
      endFreq: 280,
      pitchJitter: 0.03,
    });
  }

  playHoldPop() {
    // Tight rising pop back into hand
    this._noise({
      duration: 0.04,
      gain: 0.085,
      filterType: 'bandpass',
      freq: 1800,
      endFreq: 3600,
      q: 1.5,
    });
    this._tone(340, {
      type: 'triangle',
      duration: 0.085,
      gain: 0.085,
      endFreq: 740,
      pitchJitter: 0.03,
    });
  }

  playHeal() {
    // Warm ascending soft triad shimmer
    const triad = [523.25, 659.25, 783.99, 1046.5];
    triad.forEach((f, i) => {
      this._tone(f, {
        type: 'sine',
        duration: 0.26,
        gain: 0.075,
        delay: i * 0.052,
        attack: 0.012,
      });
    });
  }

  playGold() {
    // Crisp staggered metallic coin clinks
    [1318.51, 1760, 2093].forEach((f, i) => {
      this._tone(f, {
        type: 'sine',
        duration: 0.12,
        gain: 0.075,
        delay: i * 0.045,
        attack: 0.002,
        pitchJitter: 0.03,
      });
      this._tone(f * 2.02, {
        type: 'triangle',
        duration: 0.07,
        gain: 0.03,
        delay: i * 0.045,
        attack: 0.002,
      });
    });
  }

  playShopBuy() {
    this.playGold();
  }

  playCardPrune() {
    // Crisp paper-snip rip
    this._noise({
      duration: 0.045,
      gain: 0.11,
      filterType: 'highpass',
      freq: 3000,
    });
    this._noise({
      duration: 0.09,
      gain: 0.1,
      delay: 0.035,
      filterType: 'bandpass',
      freq: 2600,
      endFreq: 950,
      q: 1.4,
    });
    this._tone(620, {
      type: 'triangle',
      duration: 0.07,
      gain: 0.06,
      delay: 0.02,
      endFreq: 210,
    });
  }

  playEnemyHit() {
    // Weighty low thud when player HP drops
    this._tone(112, {
      type: 'sine',
      duration: 0.28,
      gain: 0.24,
      attack: 0.004,
      endFreq: 34,
    });
    this._tone(145, {
      type: 'sawtooth',
      duration: 0.18,
      gain: 0.1,
      filterFreq: 520,
      drive: true,
      endFreq: 58,
    });
    this._noise({
      duration: 0.09,
      gain: 0.12,
      filterType: 'lowpass',
      freq: 640,
    });
  }

  playShieldBlock() {
    // Sharp metallic deflection ring when Shield absorbs enemy hit
    this._noise({
      duration: 0.035,
      gain: 0.1,
      filterType: 'highpass',
      freq: 3600,
    });
    this._tone(740, {
      type: 'triangle',
      duration: 0.22,
      gain: 0.11,
      attack: 0.002,
      endFreq: 690,
      pitchJitter: 0.03,
    });
    this._tone(1520, {
      type: 'sine',
      duration: 0.25,
      gain: 0.075,
      attack: 0.002,
      endFreq: 1460,
      pitchJitter: 0.03,
    });
  }

  playWheelSpin() {
    // Rapid wooden/mechanical ratchet ticks settling onto a latch
    const times = [0, 0.035, 0.075, 0.125, 0.185, 0.26];
    times.forEach((d, idx) => {
      const isLatch = idx === times.length - 1;
      this._noise({
        duration: isLatch ? 0.035 : 0.016,
        gain: isLatch ? 0.11 : 0.065,
        delay: d,
        filterType: 'bandpass',
        freq: isLatch ? 1800 : 2800 + idx * 140,
        q: 2.6,
      });
      this._tone(isLatch ? 240 : 620 - idx * 35, {
        type: 'triangle',
        duration: isLatch ? 0.09 : 0.03,
        gain: isLatch ? 0.1 : 0.05,
        delay: d,
        endFreq: isLatch ? 150 : 480,
      });
    });
  }

  playGlitch() {
    // Brief gritty bit-crushed dissonant buzz
    this._tone(162, {
      type: 'sawtooth',
      duration: 0.14,
      gain: 0.095,
      drive: true,
      filterFreq: 1400,
      endFreq: 84,
      pitchJitter: 0.05,
    });
    this._tone(229, {
      type: 'square',
      duration: 0.11,
      gain: 0.06,
      delay: 0.02,
      drive: true,
      filterFreq: 1800,
      endFreq: 112,
      pitchJitter: 0.05,
    });
    this._noise({
      duration: 0.08,
      gain: 0.07,
      filterType: 'bandpass',
      freq: 1900,
      q: 4.0,
    });
  }

  playEventOpen() {
    // Moody curious two-note chime
    this._tone(440, { type: 'sine', duration: 0.24, gain: 0.085, attack: 0.01 });
    this._tone(523.25, { type: 'triangle', duration: 0.3, gain: 0.07, delay: 0.11, attack: 0.012 });
  }

  playTreasure() {
    // Sparkling upward arpeggio
    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    arp.forEach((f, i) => {
      this._tone(f, {
        type: 'triangle',
        duration: 0.22,
        gain: 0.085,
        delay: i * 0.055,
        attack: 0.004,
      });
      this._tone(f * 2, {
        type: 'sine',
        duration: 0.16,
        gain: 0.035,
        delay: i * 0.055 + 0.01,
      });
    });
  }

  playActAdvance() {
    this.playVictoryFanfare();
  }

  playVictoryFanfare() {
    // Vibrant celebratory synth-brass cadence
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const isLast = idx === notes.length - 1;
      const d = idx * 0.08;
      this._tone(n, {
        type: 'sawtooth',
        duration: isLast ? 0.56 : 0.18,
        gain: isLast ? 0.095 : 0.075,
        delay: d,
        filterFreq: isLast ? 3400 : 2200,
      });
      this._tone(n * 0.5, {
        type: 'triangle',
        duration: isLast ? 0.58 : 0.18,
        gain: 0.085,
        delay: d,
      });
    });
  }

  playGameOver() {
    // Dramatic slow downward tape-stop pitch drop + muffled cutoff sweep
    const ctx = this._ready();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.85;
    const freqs = [293.66, 349.23, 440.0];

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    lp.connect(env);
    env.connect(audioEngine.sfxGain);

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, f * 0.24), now + dur);
      osc.connect(lp);
      osc.start(now);
      osc.stop(now + dur + 0.03);
      osc.onended = () => {
        osc.disconnect();
      };
    });

    setTimeout(() => {
      lp.disconnect();
      env.disconnect();
    }, 950);
  }

  playBassThump(intensity = 0.6) {
    this.playStrike(intensity, false);
  }

  // ==================== EVENT DISPATCHER ====================

  playEventBeat(event, externalStep = null) {
    if (!event) return;
    if ((event.shaderIntensity || 0) >= 0.7) {
      bgmPlayer.pulseIntensity(event.shaderIntensity);
    }

    switch (event.type) {
      case 'HAND':
        this._tone(261.63, { type: 'triangle', duration: 0.14, gain: 0.085 });
        this._tone(392.0, { type: 'triangle', duration: 0.16, gain: 0.075, delay: 0.028 });
        break;
      case 'CARD': {
        const step = externalStep !== null ? externalStep : this.comboStep++;
        this.playScoreChip(step);
        break;
      }
      case 'CARD_DEBUFFED':
        this.playGlitch();
        break;
      case 'RELIC': {
        const step = externalStep !== null ? externalStep : this.comboStep++;
        if (event.op === 'X_MULT' || event.op === 'ADD_MULT') {
          this.playRelicMult(step, event.shaderIntensity || 0.7);
        } else {
          this.playRelicFlat(step);
        }
        break;
      }
      case 'RELIC_IDLE':
        this._tone(210, { type: 'sine', duration: 0.045, gain: 0.025 });
        break;
      case 'SCORE':
        // Subtle confirmation ping (STRIKE/GUARD/ENEMY_HIT play the main resolution cue)
        this._tone(523.25, { type: 'triangle', duration: 0.18, gain: 0.085 });
        this._tone(659.25, { type: 'sine', duration: 0.2, gain: 0.065, delay: 0.025 });
        break;
      case 'ENEMY_HIT':
        this.playStrike(Math.max(0.5, event.shaderIntensity || 0.6), false);
        break;
      case 'SHIELD_GAIN':
        this.playGuard();
        break;
      case 'HEAL':
      case 'CAMPFIRE_REST':
        this.playHeal();
        break;
      case 'GOLD_BONUS':
        this.playGold();
        break;
      case 'GLITCH_BURN':
        this.playGlitch();
        break;
      case 'HOLD_PUSH':
        this.playHoldPush();
        break;
      case 'HOLD_POP':
        this.playHoldPop();
        break;
      case 'DRAW':
      case 'RESHUFFLE':
        this.playCardDeal(4);
        break;
      case 'BLIND_CLEARED':
      case 'BOSS_DEFEATED':
        this.playStrike(0.95, true);
        this.playVictoryFanfare();
        break;
      case 'ACT_ADVANCE':
        this.playActAdvance();
        break;
      case 'BOSS_INTENT': {
        const hpLoss = Math.abs(Number(event.deltaScore || 0));
        const blocked = Number(event.deltaChips || 0);
        if (hpLoss > 0) {
          this.playEnemyHit();
        } else if (blocked > 0) {
          this.playShieldBlock();
        } else {
          this.playGlitch();
        }
        break;
      }
      case 'DEBUFF_ROTATE':
        this.playWheelSpin();
        break;
      case 'GAME_OVER':
        this.playGameOver();
        break;
      case 'PURCHASE':
        this.playShopBuy();
        break;
      case 'DECK_PRUNE':
        this.playCardPrune();
        break;
      case 'ENTER_EVENT':
        this.playEventOpen();
        break;
      case 'ENTER_TREASURE':
        this.playTreasure();
        break;
      case 'REWARD':
      case 'REWARD_CLAIM':
        this.playGold();
        break;
      case 'LEADERBOARD_INSERT':
        this._tone(587.33, { type: 'triangle', duration: 0.14, gain: 0.09 });
        this._tone(880, { type: 'triangle', duration: 0.22, gain: 0.09, delay: 0.07 });
        if ((event.shaderIntensity || 0) >= 0.7) {
          this._tone(1174.66, { type: 'sine', duration: 0.3, gain: 0.09, delay: 0.14 });
        }
        break;
      default:
        this._tone(420, { type: 'sine', duration: 0.055, gain: 0.035 });
    }
  }
}

export const soundSynth = new SoundSynth();
