import React from 'react';
import { motion } from 'framer-motion';
import { HelpCircle, ArrowRight } from 'lucide-react';
import { soundSynth } from '../audio/synth';

export function EventScreen({ event, onChoose, onLeave, busy }) {
  if (!event) return null;
  const choices = event.choices || [];

  return (
    <div className="h-full w-full flex items-center justify-center px-4 @md:px-8 py-4 overflow-y-auto slim-scroll">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-[700px] panel-arcade rounded-2xl p-6 flex flex-col gap-5"
        data-testid="event-screen"
      >
        <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
          <div className="w-11 h-11 rounded-xl bg-[#082c42] border-2 border-[#38bdf8] border-b-[4px] border-b-[#075985] flex items-center justify-center text-[#7dd3fc] shrink-0">
            <HelpCircle className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#f6f1e7] tracking-wide">
            {event.title}
          </h2>
        </div>

        <p className="text-sm text-[#cbd5e1] leading-relaxed">{event.flavor}</p>

        {event.resolved ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl bg-[#082c42]/75 border-2 border-[#38bdf8]/60 px-4 py-3.5 text-sm text-[#e0f2fe] font-semibold"
          >
            {event.resolutionText}
          </motion.div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {choices.map((choice, i) => (
              <button
                key={choice.id}
                type="button"
                disabled={busy}
                onClick={() => {
                  soundSynth.playButtonClick();
                  onChoose(i);
                }}
                className="btn-chunky text-left rounded-xl px-4 py-3.5 bg-[#0a1120] hover:bg-[#101c33] border-2 border-white/14 hover:border-[#38bdf8] border-b-[4px] border-b-black flex items-center justify-between gap-3 cursor-pointer disabled:opacity-40"
              >
                <div className="min-w-0">
                  <div className="font-display font-bold text-base text-[#f6f1e7]">
                    {choice.label}
                  </div>
                  <div className="text-xs text-[#9aa8bf] mt-0.5">{choice.description}</div>
                </div>
                <span className="shrink-0 text-[11px] font-mono-num font-bold px-2.5 py-1 rounded-lg bg-[#082c42] border border-[#38bdf8]/45 text-[#7dd3fc]">
                  {choice.outcomeHint}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              soundSynth.playButtonClick();
              onLeave();
            }}
            className={`btn-chunky h-10 px-5 rounded-xl text-sm font-display font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 ${
              event.resolved ? 'btn-guard text-white' : 'btn-slate-chip text-[#cbd5e1]'
            }`}
          >
            {event.resolved ? 'Continue' : 'Leave'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
}
