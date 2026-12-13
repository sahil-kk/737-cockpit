import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CockpitCamera, type CrewSeat } from "@/camera/CockpitCamera";
import { Cockpit } from "@/cockpit/Cockpit";
import { PilotKeyboard } from "@/cockpit/PilotKeyboard";
import { AircraftSound } from '@/cockpit/audio/AircraftSound';
import { InstructorStation } from '@/components/game/InstructorStation';
import { LoadingOverlay } from '@/components/game/LoadingOverlay';
import { CockpitGraphics, type GraphicsQuality } from '@/cockpit/CockpitGraphics';
import { SurfaceWear } from '@/cockpit/SurfaceWear';
import { TIMES_OF_DAY, TimeContext, type TimeOfDay } from '@/cockpit/timeOfDay';
import { ISSUES_URL } from '@/components/site/Disclaimer';
import { applyNightLightingDefaults } from '@/cockpit/deckLighting';

export type LoadPhase = 'download' | 'compile' | 'warm' | 'ready';

/** Mounts only once every model in the scene's Suspense boundary has loaded
 * and been parsed. Then compiles every shader up front (otherwise the first
 * frames stall while hundreds of materials compile) and renders a few frames
 * so textures and the shadow map are uploaded before the overlay lifts. */
function Ready({ onPhase }: { onPhase: (phase: LoadPhase) => void }) {
  const { gl, scene, camera } = useThree();
  const frames = useRef(-1);
  useEffect(() => {
    let cancelled = false;
    onPhase('compile');
    gl.compileAsync(scene, camera)
      .catch(() => undefined)
      .then(() => { if (!cancelled) { frames.current = 0; onPhase('warm'); } });
    return () => { cancelled = true; };
  }, [gl, scene, camera, onPhase]);
  useFrame(() => {
    if (frames.current < 0) return;
    frames.current += 1;
    if (frames.current === 4) onPhase('ready');
  });
  return null;
}

export function CockpitScene({ seat, onSelectView }: {
  seat: CrewSeat;
  onSelectView: (seat: CrewSeat) => void;
}) {
  const [phase, setPhase] = useState<LoadPhase>('download');
  const onPhase = useCallback((next: LoadPhase) => setPhase(next), []);
  // Remembered per browser so a slow machine stays on LOW.
  const [quality, setQualityState] = useState<GraphicsQuality>(() =>
    typeof window !== 'undefined' && window.localStorage.getItem('graphicsQuality') === 'low' ? 'low' : 'high');
  const [time, setTimeState] = useState<TimeOfDay>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('timeOfDay') : null;
    return TIMES_OF_DAY.includes(saved as TimeOfDay) ? saved as TimeOfDay : 'day';
  });
  const cycleTime = () => {
    const next = TIMES_OF_DAY[(TIMES_OF_DAY.indexOf(time) + 1) % TIMES_OF_DAY.length];
    setTimeState(next);
    window.localStorage.setItem('timeOfDay', next);
    applyNightLightingDefaults(next);
  };
  // A session that opens at night (saved TIME) gets the same starting lights.
  useEffect(() => { applyNightLightingDefaults(time); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setQuality = (next: GraphicsQuality) => {
    setQualityState(next);
    window.localStorage.setItem('graphicsQuality', next);
  };
  return (
    <div className="relative h-screen w-screen bg-black">
      <PilotKeyboard />
      <Canvas shadows camera={{ fov: 60, near: 0.01, far: 3000 }} dpr={[1, 1.5]}>
        <TimeContext.Provider value={time}>
          <CockpitCamera seat={seat} />
          <CockpitGraphics quality={quality} />
          <Suspense fallback={null}>
            <Cockpit />
            <SurfaceWear />
            <Ready onPhase={onPhase} />
          </Suspense>
        </TimeContext.Provider>
      </Canvas>
      <LoadingOverlay phase={phase} seat={seat} />
      <AircraftSound />
      <InstructorStation />
      <aside className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/70 px-3 py-2 text-xs text-white">
        Move to look · Hold Alt to operate controls · Wheel to zoom · Shift-click to decrease<br />
        W/S pitch · A/D roll · Q/E rudder · Z/X toe brakes · PgUp/PgDn captain wheel trim (both split switches)
        <br />FIRE handle: click pulls when its warning is lit, Shift-click = OVERRIDE · pulled: Alt-wheel discharges a bottle
        <br />Yoke trim switches: hold = nose up, Shift = nose down, Ctrl = one switch only · red button = A/P disengage
      </aside>
      <nav aria-label="Cockpit view" className="absolute right-3 top-3 flex gap-1 rounded bg-black/70 p-1 text-xs text-white">
        {([['captain', 'CAPTAIN'], ['centre', 'CENTRE'], ['fo', 'FIRST OFFICER']] as const).map(([view, label]) => (
          <button key={view} type="button" onClick={() => onSelectView(view)}
            aria-pressed={seat === view}
            className={`rounded px-3 py-2 font-mono ${seat === view ? 'bg-blue-600' : 'hover:bg-slate-700'}`}>
            {label}
          </button>
        ))}
        <button type="button" onClick={cycleTime} title="Time of day: day, dusk, night"
          className="ml-2 rounded px-3 py-2 font-mono hover:bg-slate-700">
          TIME {time.toUpperCase()}
        </button>
        <button type="button" onClick={() => setQuality(quality === 'high' ? 'low' : 'high')}
          aria-pressed={quality === 'high'} title="Shadows, ambient occlusion and glow (turn off if slow)"
          className="rounded px-3 py-2 font-mono hover:bg-slate-700">
          GRAPHICS {quality === 'high' ? 'HIGH' : 'LOW'}
        </button>
        <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer"
          title="Beta: report a bug or an inaccuracy (opens GitHub)"
          className="ml-2 rounded px-3 py-2 font-mono text-amber-300 hover:bg-slate-700">
          BETA · FEEDBACK
        </a>
      </nav>
    </div>
  );
}
