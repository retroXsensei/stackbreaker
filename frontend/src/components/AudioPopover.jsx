import React, { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX, ChevronDown, Music, Sparkles } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { soundSynth } from '../audio/synth';

const subscribeAudio = (cb) => audioEngine.subscribe(cb);
const getAudioSnapshot = () => audioEngine.getSnapshot();

export const AudioPopover = memo(function AudioPopover() {
  const settings = useSyncExternalStore(subscribeAudio, getAudioSnapshot, getAudioSnapshot);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const isGlobalMuted = settings.globalMuted;
  const isAllSilent = isGlobalMuted || (settings.musicMuted && settings.sfxMuted);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        close();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, close]);

  const musicPct = Math.round(settings.musicVolume * 100);
  const sfxPct = Math.round(settings.sfxVolume * 100);

  return (
    <div ref={rootRef} className="relative flex items-center shrink-0">
      {/* Compact Split Pill: Single-Click Global Mute + Tiny Attached Chevron */}
      <div className="h-8 rounded-lg bg-white/[0.05] border border-white/10 inline-flex items-center overflow-hidden">
        <button
          type="button"
          data-testid="audio-mute-toggle"
          onClick={() => {
            audioEngine.unlock();
            const nextMuted = !isGlobalMuted;
            audioEngine.setGlobalMuted(nextMuted);
            if (!nextMuted) soundSynth.playButtonClick();
          }}
          title={isAllSilent ? 'Unmute Audio' : 'Mute Audio'}
          aria-label={isAllSilent ? 'Unmute audio' : 'Mute audio'}
          aria-pressed={isAllSilent}
          className="btn-tactile h-full w-7 hover:bg-white/[0.1] flex items-center justify-center cursor-pointer"
        >
          {isAllSilent ? (
            <VolumeX className="w-3.5 h-3.5 text-[#ff2e5b]" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#10e58a]" />
          )}
        </button>

        <button
          type="button"
          data-testid="audio-mixer-toggle"
          onClick={() => {
            audioEngine.unlock();
            soundSynth.playButtonClick();
            setOpen((v) => !v);
          }}
          title="Audio Mixer (Music & SFX)"
          aria-label="Open audio mixer"
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`h-full w-4 border-l border-white/10 hover:bg-white/[0.12] flex items-center justify-center text-[#9aa8bf] hover:text-[#f6f1e7] cursor-pointer transition-colors ${
            open ? 'bg-white/[0.12] text-[#22d3ee]' : ''
          }`}
        >
          <ChevronDown
            className={`w-3 h-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Origin-Aware Compact Floating Audio Popover */}
      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="Audio Mixer"
            data-testid="audio-popover"
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: 'top right' }}
            className="absolute right-0 top-full mt-2 z-50 w-[236px] rounded-xl bg-[#0b101e]/98 border border-white/18 border-b-[3px] border-b-black p-3 shadow-[0_14px_34px_rgba(0,0,0,0.78)] backdrop-blur-xl flex flex-col gap-2.5"
          >
            {/* Music Bus Row */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="audio-music-mute"
                aria-label={settings.musicMuted ? 'Unmute music' : 'Mute music'}
                aria-pressed={settings.musicMuted}
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.setMusicMuted(!settings.musicMuted);
                }}
                className={`btn-tactile w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                  settings.musicMuted || isGlobalMuted
                    ? 'bg-[#380b18] border-[#ff2e5b]/50 text-[#fda4af]'
                    : 'bg-[#082c42] border-[#22d3ee]/45 text-[#67e8f9]'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-display font-bold text-[#f6f1e7]">Music</span>
                  <span className="font-mono-num text-[#9aa8bf]">
                    {settings.musicMuted || isGlobalMuted ? 'MUTE' : `${musicPct}%`}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="audio-music-slider"
                  aria-label="Music volume"
                  min={0}
                  max={100}
                  step={1}
                  value={musicPct}
                  onChange={(e) => {
                    audioEngine.unlock();
                    if (isGlobalMuted) audioEngine.setGlobalMuted(false);
                    audioEngine.setMusicVolume(Number(e.target.value) / 100);
                  }}
                  className="w-full h-1.5 accent-[#22d3ee] cursor-pointer bg-white/10 rounded-lg"
                />
              </div>
            </div>

            {/* SFX Bus Row */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="audio-sfx-mute"
                aria-label={settings.sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
                aria-pressed={settings.sfxMuted}
                onClick={() => {
                  audioEngine.unlock();
                  const next = !settings.sfxMuted;
                  audioEngine.setSfxMuted(next);
                  if (!next && !isGlobalMuted) soundSynth.playButtonClick();
                }}
                className={`btn-tactile w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                  settings.sfxMuted || isGlobalMuted
                    ? 'bg-[#380b18] border-[#ff2e5b]/50 text-[#fda4af]'
                    : 'bg-[#052e16] border-[#10e58a]/45 text-[#6ee7b7]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-display font-bold text-[#f6f1e7]">SFX</span>
                  <span className="font-mono-num text-[#9aa8bf]">
                    {settings.sfxMuted || isGlobalMuted ? 'MUTE' : `${sfxPct}%`}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="audio-sfx-slider"
                  aria-label="SFX volume"
                  min={0}
                  max={100}
                  step={1}
                  value={sfxPct}
                  onChange={(e) => {
                    audioEngine.unlock();
                    if (isGlobalMuted) audioEngine.setGlobalMuted(false);
                    audioEngine.setSfxVolume(Number(e.target.value) / 100);
                  }}
                  onPointerUp={() => soundSynth.playCardClick(true)}
                  className="w-full h-1.5 accent-[#10e58a] cursor-pointer bg-white/10 rounded-lg"
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
});
