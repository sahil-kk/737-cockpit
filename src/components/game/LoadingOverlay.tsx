"use client";

import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import type { LoadPhase } from '@/cockpit/CockpitScene';
import type { CrewSeat } from '@/camera/CockpitCamera';

const SEAT_LABEL: Record<CrewSeat, string> = {
  captain: "CAPTAIN'S SEAT", centre: 'CENTRE VIEW', fo: "FIRST OFFICER'S SEAT",
};

/** Shown while loading: things worth knowing before the cockpit appears. */
const TIPS = [
  'The aircraft starts cold and dark. Battery first, then the APU.',
  'Hold Alt to keep the view still while you work a switch.',
  'Shift-click steps a knob back or turns a switch off.',
  'The APU takes about a minute to start. Watch its EGT on the overhead.',
  'IRS alignment takes several minutes, so start it early.',
  'Open the Instructor Station (top left) to set off fires and faults.',
  'Type N4727W12218 into the CDU to give the IRS its position.',
  'Scroll the mouse wheel to zoom in on a panel.',
  'The GRAPHICS button (top right) switches to LOW on slower machines.',
];

/** Checklist rows: each shows done/active/pending as loading moves on. */
const STEPS: { phase: LoadPhase | 'assemble'; label: string }[] = [
  { phase: 'download', label: 'Download flight deck models' },
  { phase: 'assemble', label: 'Assemble panels' },
  { phase: 'compile', label: 'Prepare shaders' },
  { phase: 'warm', label: 'Warm up displays' },
];
const ORDER = ['download', 'assemble', 'compile', 'warm', 'ready'] as const;
/** The bar's ceiling while each step runs; it creeps toward it so it never stalls. */
const CEILING: Record<(typeof ORDER)[number], number> = { download: 70, assemble: 82, compile: 95, warm: 99, ready: 100 };

/** Full-screen loading screen, up until the cockpit is fully built, its shaders
 * are compiled and it has drawn a few frames. Nothing half-built shows. */
export function LoadingOverlay({ phase, seat }: { phase: LoadPhase; seat: CrewSeat }) {
  const { progress, loaded, total, active } = useProgress();
  const [gone, setGone] = useState(false);
  const [tip, setTip] = useState(0);
  const [shown, setShown] = useState(0);
  const target = useRef(0);
  const ready = phase === 'ready';

  // Downloads are done but React has not mounted the models yet: that is
  // parsing and assembling, not a stall.
  const step: (typeof ORDER)[number] =
    phase !== 'download' ? phase : !active && progress >= 100 && total > 0 ? 'assemble' : 'download';
  const stepIndex = ORDER.indexOf(step);
  const goal = step === 'download' ? Math.min(CEILING.download, progress * .7) : CEILING[step];
  useEffect(() => { target.current = goal; }, [goal]);

  useEffect(() => {
    const timer = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 4500);
    return () => clearInterval(timer);
  }, []);

  // Ease the bar toward its target and keep creeping inside a slow step.
  useEffect(() => {
    const timer = setInterval(() => setShown((value) => {
      const limit = target.current;
      if (value >= limit) return value;
      return Math.min(limit, value + Math.max(.15, (limit - value) * .08));
    }), 50);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setGone(true), 900);
    return () => clearTimeout(timer);
  }, [ready]);

  if (gone) return null;
  const pct = ready ? 100 : Math.floor(Math.min(99, shown));
  return (
    <div role="status" aria-live="polite"
      className={`absolute inset-0 z-50 overflow-hidden bg-[#06090b] transition-opacity duration-700 ${ready ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
      {/* The finished flight deck, dimmed, slowly drifting: shows what is coming. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/loading-cockpit.jpg" alt="" aria-hidden
        className="loading-drift absolute inset-0 h-full w-full object-cover opacity-35 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#06090b] via-[#06090b]/70 to-[#06090b]/30" />

      <div className="relative flex h-full flex-col items-center justify-center px-6 font-mono text-white">
        <div className="mb-1 text-[10px] tracking-[0.5em] text-amber-400/90">BOEING 737NG</div>
        <h1 className="mb-1 text-3xl font-semibold tracking-[0.25em] sm:text-4xl">FLIGHT DECK</h1>
        <div className="mb-10 text-xs tracking-[0.3em] text-white/50">{SEAT_LABEL[seat]}</div>

        <div className="w-full max-w-sm rounded-md border border-white/10 bg-black/50 p-5 backdrop-blur-sm">
          <div className="mb-3 flex items-center justify-between text-[10px] tracking-[0.3em] text-white/60">
            <span>PRE-FLIGHT</span>
            <span className="tabular-nums text-amber-400">{pct}%</span>
          </div>
          <ul className="mb-4 space-y-2 text-xs">
            {STEPS.map(({ phase: rowPhase, label }) => {
              const index = ORDER.indexOf(rowPhase);
              const state = index < stepIndex ? 'done' : index === stepIndex ? 'active' : 'pending';
              return (
                <li key={rowPhase} className={`flex items-center gap-3 ${state === 'pending' ? 'text-white/30' : 'text-white/90'}`}>
                  <span className="flex h-3.5 w-3.5 items-center justify-center">
                    {state === 'done' ? <span className="text-emerald-400">✓</span>
                      : state === 'active' ? <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                        : <span className="h-1.5 w-1.5 rounded-full bg-white/25" />}
                  </span>
                  <span className="flex-1">{label}</span>
                  {rowPhase === 'download' && total > 0 &&
                    <span className="tabular-nums text-white/40">{Math.min(loaded, total)}/{total}</span>}
                </li>
              );
            })}
          </ul>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full origin-left rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,.6)]"
              style={{ transform: `scaleX(${pct / 100})` }} />
          </div>
        </div>

        <p key={tip} className="loading-tip mt-8 max-w-sm text-center text-xs leading-relaxed text-white/60">
          <span className="text-amber-400/80">TIP · </span>{TIPS[tip]}
        </p>
      </div>
    </div>
  );
}
