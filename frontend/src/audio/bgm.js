import { audioEngine } from './audioEngine';

// Zero-404 local track probe: prefers .dat (avoids browser download managers), then .mp3, then .wav
const LOCAL_TRACK_MODULES = import.meta.glob('../assets/audio/bgm.{dat,mp3,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
});

function resolveLocalTrackUrl() {
  const entries = Object.entries(LOCAL_TRACK_MODULES);
  if (entries.length === 0) return null;
  const order = ['.dat', '.mp3', '.wav'];
  for (const ext of order) {
    const match = entries.find(([path]) => path.toLowerCase().endsWith(ext));
    if (match && typeof match[1] === 'string') return match[1];
  }
  return typeof entries[0][1] === 'string' ? entries[0][1] : null;
}

const LOCAL_TRACK_URL = resolveLocalTrackUrl();

// Original 4-bar 7/4 lounge-synth progression (Dm9 -> Bbmaj7#11 -> Gm9 -> Em7b5/A7b9)
// Frequencies in Hz (warm mid-register electric organ + deep sub-bass + upper arpeggio)
const PROGRESSION = [
  {
    root: 73.42, // D2
    fifth: 110.0, // A2
    chord: [146.83, 174.61, 220.0, 261.63, 329.63], // D3 F3 A3 C4 E4
    arp: [293.66, 349.23, 440.0, 523.25, 659.25, 587.33, 440.0],
  },
  {
    root: 58.27, // Bb1
    fifth: 87.31, // F2
    chord: [116.54, 174.61, 220.0, 293.66, 329.63], // Bb2 F3 A3 D4 E4
    arp: [233.08, 293.66, 349.23, 440.0, 659.25, 523.25, 440.0],
  },
  {
    root: 49.0, // G1
    fifth: 73.42, // D2
    chord: [146.83, 196.0, 233.08, 293.66, 349.23], // D3 G3 Bb3 D4 F4
    arp: [293.66, 392.0, 466.16, 587.33, 698.46, 587.33, 466.16],
  },
  {
    root: 55.0, // A1
    fifth: 82.41, // E2
    chord: [138.59, 196.0, 233.08, 277.18, 349.23], // C#3 G3 Bb3 C#4 F4
    arp: [277.18, 349.23, 440.0, 466.16, 554.37, 466.16, 392.0],
  },
];

// 7/4 bar = 14 eighth-note steps grouped 2 + 2 + 3 (4 + 4 + 6 eighth notes)
const STEPS_PER_BAR = 14;
const BASE_BPM = 90;
const LOOKAHEAD_MS = 32;
const SCHEDULE_AHEAD_SEC = 0.14;

const MOOD_TARGETS = {
  TITLE: { cutoff: 1400, intensity: 0.0, gain: 0.92, rate: 1.0 },
  MAP: { cutoff: 1450, intensity: 0.0, gain: 0.95, rate: 1.0 },
  COMBAT: { cutoff: 9500, intensity: 0.35, gain: 1.0, rate: 1.0 },
  ELITE: { cutoff: 13200, intensity: 0.85, gain: 1.02, rate: 1.015 },
  BOSS: { cutoff: 14500, intensity: 1.0, gain: 1.05, rate: 1.035 },
  SHOP: { cutoff: 820, intensity: 0.05, gain: 0.78, rate: 0.99 },
  CAMPFIRE: { cutoff: 760, intensity: 0.0, gain: 0.76, rate: 0.985 },
  EVENT: { cutoff: 920, intensity: 0.08, gain: 0.78, rate: 0.99 },
  REWARD: { cutoff: 2600, intensity: 0.16, gain: 0.9, rate: 1.0 },
  VICTORY: { cutoff: 5200, intensity: 0.25, gain: 0.88, rate: 1.0 },
  GAME_OVER: { cutoff: 640, intensity: 0.0, gain: 0.56, rate: 0.94 },
};

class BgmController {
  constructor() {
    this.running = false;
    this.sessionId = 0;
    this.mode = 'idle'; // 'idle' | 'local' | 'procedural'
    this.mood = {
      key: 'TITLE',
      modalOpen: false,
      cutoff: 1400,
      intensity: 0,
      gain: 0.92,
      rate: 1.0,
    };

    // Shared music-bus dynamic chain
    this.filterNode = null;
    this.phaseGainNode = null;
    this.duckGainNode = null;
    this.intensityGainNode = null;

    // Local file buffer state
    this.localDecoded = null;
    this.localLoadAttempted = false;
    this.localSource = null;

    // Procedural scheduler + tape wow + vinyl crackle state
    this.schedulerTimer = null;
    this.nextStepTime = 0;
    this.currentStep = 0;
    this.currentBar = 0;
    this.wowLfo = null;
    this.wowGain = null;
    this.crackleSource = null;
    this.crackleFilter = null;
    this.crackleGain = null;

    // Unsubscribe handles
    this.unsubUnlock = null;
    this.refCount = 0;
  }

  _ensureChain(ctx) {
    if (this.filterNode && this.filterNode.context === ctx) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.mood.cutoff, ctx.currentTime);
    filter.Q.setValueAtTime(0.85, ctx.currentTime);

    const phaseGain = ctx.createGain();
    phaseGain.gain.setValueAtTime(this._effectivePhaseGain(), ctx.currentTime);

    const duckGain = ctx.createGain();
    duckGain.gain.setValueAtTime(1.0, ctx.currentTime);

    const intensityGain = ctx.createGain();
    intensityGain.gain.setValueAtTime(this.mood.intensity, ctx.currentTime);

    // Subtle analog tape-wow LFO (detune modulator in cents)
    const wowLfo = ctx.createOscillator();
    wowLfo.type = 'sine';
    wowLfo.frequency.setValueAtTime(0.37, ctx.currentTime);
    const wowGain = ctx.createGain();
    wowGain.gain.setValueAtTime(4.5, ctx.currentTime);
    wowLfo.connect(wowGain);
    wowLfo.start();

    intensityGain.connect(filter);
    filter.connect(phaseGain);
    phaseGain.connect(duckGain);
    duckGain.connect(audioEngine.musicGain);

    this.filterNode = filter;
    this.phaseGainNode = phaseGain;
    this.duckGainNode = duckGain;
    this.intensityGainNode = intensityGain;
    this.wowLfo = wowLfo;
    this.wowGain = wowGain;
  }

  _effectivePhaseGain() {
    const modalMul = this.mood.modalOpen ? 0.68 : 1.0;
    return Math.max(0.0001, this.mood.gain * modalMul);
  }

  _applyMoodRamps() {
    const ctx = audioEngine.ctx;
    if (!ctx || !this.filterNode || !this.phaseGainNode || !this.intensityGainNode) return;
    const now = ctx.currentTime;

    this.filterNode.frequency.setTargetAtTime(this.mood.cutoff, now, 0.28);
    this.phaseGainNode.gain.setTargetAtTime(this._effectivePhaseGain(), now, 0.22);
    this.intensityGainNode.gain.setTargetAtTime(this.mood.intensity, now, 0.35);

    if (this.localSource) {
      this.localSource.playbackRate.setTargetAtTime(this.mood.rate, now, 0.35);
    }
  }

  setMood({ phase = 'NO_GAME', isElite = false, isBoss = false, modalOpen = false } = {}) {
    let key = 'TITLE';
    if (phase === 'COMBAT') {
      key = isBoss ? 'BOSS' : isElite ? 'ELITE' : 'COMBAT';
    } else if (MOOD_TARGETS[phase]) {
      key = phase;
    } else if (phase === 'NO_GAME') {
      key = 'TITLE';
    }
    const target = MOOD_TARGETS[key] || MOOD_TARGETS.TITLE;
    this.mood = {
      key,
      modalOpen: Boolean(modalOpen),
      cutoff: target.cutoff,
      intensity: target.intensity,
      gain: target.gain,
      rate: target.rate,
    };
    this._applyMoodRamps();
  }

  pulseIntensity(shaderIntensity = 0) {
    const ctx = audioEngine.ctx;
    if (!ctx || !this.running || !this.duckGainNode || !this.filterNode) return;
    if (shaderIntensity < 0.7) return;

    const now = ctx.currentTime;
    const dip = Math.max(0.48, 0.68 - (shaderIntensity - 0.7) * 0.45);
    this.duckGainNode.gain.cancelScheduledValues(now);
    this.duckGainNode.gain.setTargetAtTime(dip, now, 0.015);
    this.duckGainNode.gain.setTargetAtTime(1.0, now + 0.14, 0.12);

    // Subtle filter swell as impact resolves
    const swellCutoff = Math.min(16500, this.mood.cutoff * 1.22 + 900);
    this.filterNode.frequency.setTargetAtTime(swellCutoff, now + 0.08, 0.06);
    this.filterNode.frequency.setTargetAtTime(this.mood.cutoff, now + 0.28, 0.24);
  }

  // Mount lifecycle (StrictMode-safe via refCount + single active sessionId)
  mount() {
    this.refCount += 1;
    if (!this.unsubUnlock) {
      this.unsubUnlock = audioEngine.onUnlock((ctx) => {
        if (this.refCount > 0 && !this.running) {
          this._start(ctx);
        }
      });
    }
    return () => {
      this.refCount = Math.max(0, this.refCount - 1);
      if (this.refCount === 0) {
        this.stop();
        if (this.unsubUnlock) {
          this.unsubUnlock();
          this.unsubUnlock = null;
        }
      }
    };
  }

  async _start(ctx) {
    if (!ctx || this.running) return;
    this.running = true;
    const mySession = ++this.sessionId;
    this._ensureChain(ctx);
    this._applyMoodRamps();

    // Try zero-404 local track override first if bundled by Vite glob
    if (LOCAL_TRACK_URL && !this.localLoadAttempted) {
      this.localLoadAttempted = true;
      try {
        const res = await fetch(LOCAL_TRACK_URL);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          this.localDecoded = await ctx.decodeAudioData(buf);
        }
      } catch {
        this.localDecoded = null;
      }
    }

    if (!this.running || this.sessionId !== mySession) return;

    if (this.localDecoded) {
      this._startLocalLoop(ctx);
    } else {
      this._startProcedural(ctx);
    }
  }

  _startLocalLoop(ctx) {
    this._stopSourcesOnly();
    this.mode = 'local';
    const src = ctx.createBufferSource();
    src.buffer = this.localDecoded;
    src.loop = true;
    src.playbackRate.setValueAtTime(this.mood.rate, ctx.currentTime);
    src.connect(this.filterNode);
    src.start(ctx.currentTime + 0.02);
    this.localSource = src;
  }

  _startProcedural(ctx) {
    this._stopSourcesOnly();
    this.mode = 'procedural';
    this.currentStep = 0;
    this.currentBar = 0;
    this.nextStepTime = ctx.currentTime + 0.06;

    // Ultra-subtle filtered vinyl crackle bed
    const crackleBuf = audioEngine.getCrackleBuffer();
    if (crackleBuf) {
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = crackleBuf;
      cSrc.loop = true;
      const cFilter = ctx.createBiquadFilter();
      cFilter.type = 'bandpass';
      cFilter.frequency.setValueAtTime(2700, ctx.currentTime);
      cFilter.Q.setValueAtTime(1.1, ctx.currentTime);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.02, ctx.currentTime);
      cSrc.connect(cFilter);
      cFilter.connect(cGain);
      cGain.connect(this.phaseGainNode);
      cSrc.start(ctx.currentTime);
      this.crackleSource = cSrc;
      this.crackleFilter = cFilter;
      this.crackleGain = cGain;
    }

    // Lookahead Web Audio scheduler (never fires audio on raw setInterval timing)
    this.schedulerTimer = window.setInterval(() => {
      this._schedulerTick();
    }, LOOKAHEAD_MS);
  }

  _schedulerTick() {
    const ctx = audioEngine.ctx;
    if (!this.running || !ctx || ctx.state !== 'running') return;

    // Prevent catch-up flood after tab resume or debugger pause
    if (this.nextStepTime < ctx.currentTime - 0.2) {
      this.nextStepTime = ctx.currentTime + 0.04;
    }

    const eighthDur = (60 / (BASE_BPM * this.mood.rate)) / 2;
    while (this.nextStepTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this._scheduleStep(ctx, this.currentBar, this.currentStep, this.nextStepTime, eighthDur);
      this.nextStepTime += eighthDur;
      this.currentStep += 1;
      if (this.currentStep >= STEPS_PER_BAR) {
        this.currentStep = 0;
        this.currentBar = (this.currentBar + 1) % PROGRESSION.length;
      }
    }
  }

  _scheduleStep(ctx, barIdx, step, time, stepDur) {
    const chordObj = PROGRESSION[barIdx];

    // 7/4 grouping: 2 + 2 + 3 quarters -> eighth steps 0..3 | 4..7 | 8..13
    // 1. Warm Rhodes / Electric Organ chord pad on beat 1 (step 0) and gentle restrike on beat 5 (step 8)
    if (step === 0) {
      this._triggerOrganChord(ctx, chordObj.chord, time, stepDur * 7.6, 0.052);
    } else if (step === 8) {
      // Soft upper voicing shimmer on the 3-beat tail
      this._triggerOrganChord(ctx, chordObj.chord.slice(1), time, stepDur * 5.8, 0.038);
    }

    // 2. Round detuned sub-bass walking root/fifth on the 2+2+3 pulses
    if (step === 0) {
      this._triggerBass(ctx, chordObj.root, time, stepDur * 3.4, 0.17);
    } else if (step === 4) {
      this._triggerBass(ctx, chordObj.fifth, time, stepDur * 3.2, 0.13);
    } else if (step === 8) {
      this._triggerBass(ctx, chordObj.root * 1.5, time, stepDur * 2.6, 0.12);
    } else if (step === 11) {
      this._triggerBass(ctx, chordObj.fifth * 0.998, time, stepDur * 2.5, 0.11);
    }

    // 3. Crisp faint brush-shaker pulse accenting 7/4 groove (steps 0, 2, 4, 6, 8, 10, 12, + ghost 13)
    if (step % 2 === 0 || step === 13) {
      const accent = step === 0 || step === 4 || step === 8 ? 0.022 : step === 13 ? 0.01 : 0.013;
      this._triggerShaker(ctx, time, accent, step === 8 ? 6400 : 5200);
    }

    // 4. Intensity-gated harmonic arpeggio & tension pulse (smoothly audible in Combat/Elite/Boss)
    if (this.mood.intensity > 0.03) {
      const arpNote = chordObj.arp[step % chordObj.arp.length];
      if (step === 0 || step === 3 || step === 6 || step === 8 || step === 10 || step === 12) {
        this._triggerIntensityPluck(ctx, arpNote, time, stepDur * 1.65, step === 0 || step === 8 ? 0.055 : 0.038);
      }
      // Extra pulsing sub-octave kick-thump on beats 1, 3, 5 in Elite/Boss rooms
      if (this.mood.intensity >= 0.7 && (step === 0 || step === 4 || step === 8)) {
        this._triggerTensionPulse(ctx, chordObj.root, time, stepDur * 1.2);
      }
    }
  }

  _triggerOrganChord(ctx, freqs, time, dur, peakGain) {
    const perNote = peakGain / Math.max(1, freqs.length);
    for (let i = 0; i < freqs.length; i++) {
      const freq = freqs[i];
      const stagger = i * 0.011;
      const t = time + stagger;

      // Primary warm triangle + soft detuned sine
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq, t);
      oscB.frequency.setValueAtTime(freq * 1.0028, t);

      // Gentle FM bell transient on attack
      const fmOsc = ctx.createOscillator();
      const fmGain = ctx.createGain();
      fmOsc.type = 'sine';
      fmOsc.frequency.setValueAtTime(freq * 2, t);
      fmGain.gain.setValueAtTime(freq * 0.45, t);
      fmGain.gain.exponentialRampToValueAtTime(0.01, t + 0.09);
      fmOsc.connect(fmGain);
      fmGain.connect(oscB.frequency);

      if (this.wowGain) {
        this.wowGain.connect(oscA.detune);
        this.wowGain.connect(oscB.detune);
      }

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(perNote, t + 0.035);
      env.gain.exponentialRampToValueAtTime(perNote * 0.55, t + dur * 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      oscA.connect(env);
      oscB.connect(env);
      env.connect(this.filterNode);

      const stopAt = t + dur + 0.03;
      oscA.start(t);
      oscB.start(t);
      fmOsc.start(t);
      oscA.stop(stopAt);
      oscB.stop(stopAt);
      fmOsc.stop(t + 0.12);

      oscA.onended = () => {
        if (this.wowGain) {
          try {
            this.wowGain.disconnect(oscA.detune);
            this.wowGain.disconnect(oscB.detune);
          } catch {
            // Already disconnected
          }
        }
        oscA.disconnect();
        oscB.disconnect();
        fmOsc.disconnect();
        fmGain.disconnect();
        env.disconnect();
      };
    }
  }

  _triggerBass(ctx, freq, time, dur, peakGain) {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq * 0.5, time);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, time);
    lp.frequency.exponentialRampToValueAtTime(160, time + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    sub.connect(lp);
    lp.connect(env);
    env.connect(this.filterNode);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.02);
    sub.stop(time + dur + 0.02);
    osc.onended = () => {
      osc.disconnect();
      sub.disconnect();
      lp.disconnect();
      env.disconnect();
    };
  }

  _triggerShaker(ctx, time, peakGain, centerFreq) {
    const noiseBuf = audioEngine.getNoiseBuffer();
    if (!noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const offset = Math.random() * 0.7;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(centerFreq, time);
    hp.Q.setValueAtTime(2.6, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.filterNode);

    src.start(time, offset, 0.065);
    src.onended = () => {
      src.disconnect();
      hp.disconnect();
      env.disconnect();
    };
  }

  _triggerIntensityPluck(ctx, freq, time, dur, peakGain) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freq * 4.5, time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.1), time + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.intensityGainNode);

    osc.start(time);
    osc.stop(time + dur + 0.02);
    osc.onended = () => {
      osc.disconnect();
      lp.disconnect();
      env.disconnect();
    };
  }

  _triggerTensionPulse(ctx, rootFreq, time, dur) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(46, rootFreq * 1.4), time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, rootFreq * 0.65), time + 0.14);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.11, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.18, dur));

    osc.connect(env);
    env.connect(this.intensityGainNode);

    osc.start(time);
    osc.stop(time + 0.2);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  _stopSourcesOnly() {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.localSource) {
      try {
        this.localSource.stop();
        this.localSource.disconnect();
      } catch {
        // Already stopped
      }
      this.localSource = null;
    }
    if (this.crackleSource) {
      try {
        this.crackleSource.stop();
        this.crackleSource.disconnect();
      } catch {
        // Already stopped
      }
      this.crackleSource = null;
    }
    if (this.crackleFilter) {
      this.crackleFilter.disconnect();
      this.crackleFilter = null;
    }
    if (this.crackleGain) {
      this.crackleGain.disconnect();
      this.crackleGain = null;
    }
  }

  stop() {
    this.running = false;
    this.sessionId += 1;
    this.mode = 'idle';
    this._stopSourcesOnly();
  }

  getDebugState() {
    return {
      running: this.running,
      mode: this.mode,
      moodKey: this.mood.key,
      modalOpen: this.mood.modalOpen,
      hasSchedulerTimer: this.schedulerTimer !== null,
      hasLocalSource: this.localSource !== null,
      refCount: this.refCount,
      localTrackUrl: LOCAL_TRACK_URL,
    };
  }
}

export const bgmPlayer = new BgmController();
