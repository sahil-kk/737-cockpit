import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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

const SEAT_OPTIONS = [['captain', 'CPT'], ['centre', 'CTR'], ['fo', 'F/O']] as const;
const TIME_OPTIONS = TIMES_OF_DAY.map(t => [t, t.toUpperCase()] as const);
const GRAPHICS_OPTIONS = [['low', 'LOW'], ['high', 'HIGH']] as const;

/** Labelled segmented control for the cockpit top bar. */
function Segment<T extends string>({ label, options, value, onChange, title }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (next: T) => void; title?: string;
}) {
  return <div role="group" aria-label={label} title={title} className="flex items-center gap-1">
    <span className="hud-label px-1.5">{label}</span>
    {options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id}
      onClick={() => onChange(id)} className="hud-btn">{text}</button>)}
  </div>;
}
const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-white/10" />;

const HELP: [string, string[][]][] = [
  ['Look', [['Move mouse', 'Look around'], ['Hold Alt', 'Keep the view still'], ['Wheel', 'Zoom']]],
  ['Operate', [['Click', 'Operate a control'], ['Shift-click', 'Step it back / OFF'], ['Alt-wheel', 'Turn knobs and wheels']]],
  ['Fly controls', [['W S', 'Pitch'], ['A D', 'Roll'], ['Q E', 'Rudder'], ['Z X', 'Toe brakes'], ['PgUp PgDn', 'Wheel trim']]],
  ['Fire handles', [['Click', 'Pull when its warning is lit'], ['Shift-click', 'Override'], ['Alt-wheel', 'Discharge a bottle (pulled)']]],
  ['Yoke', [['Hold trim', 'Nose up (Shift: down)'], ['Ctrl', 'One trim switch only'], ['Red button', 'A/P disengage']]],
];

/** Controls reference: open on the first visit, then a ? button. */
function CockpitHelp() {
  const [open, setOpen] = useState(() => typeof window === 'undefined' || window.localStorage.getItem('cockpitHelpSeen') !== '1');
  const toggle = () => { setOpen(o => !o); window.localStorage.setItem('cockpitHelpSeen', '1'); };
  return <div className="absolute bottom-3 left-3 flex flex-col items-start gap-2 text-paper">
    {open && <section id="cockpit-help" aria-label="Cockpit controls" className="hud-panel w-[340px] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-base tracking-wide">Controls</h2>
        <button type="button" onClick={toggle} className="hud-btn text-muted" aria-label="Hide controls">Hide</button>
      </div>
      <dl className="space-y-3 text-[13px]">
        {HELP.map(([group, rows]) => <div key={group}>
          <dt className="hud-label mb-1">{group}</dt>
          {rows.map(([key, action]) => <dd key={key + action} className="flex justify-between gap-3 py-0.5">
            <span className="font-mono text-xs text-paper">{key}</span><span className="text-right text-muted">{action}</span></dd>)}
        </div>)}
      </dl>
    </section>}
    {!open && <button type="button" onClick={toggle} aria-expanded={open} aria-controls="cockpit-help"
      className="hud-panel hud-btn flex size-10 items-center justify-center text-base" aria-label="Show controls">?</button>}
  </div>;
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
  const setTime = (next: TimeOfDay) => {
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
      <CockpitHelp />
      <nav aria-label="Cockpit settings" className="hud-panel absolute right-3 top-3 flex items-center gap-1 p-1 text-paper">
        <Segment label="Seat" options={SEAT_OPTIONS} value={seat} onChange={onSelectView} />
        <Divider />
        <Segment label="Time" options={TIME_OPTIONS} value={time} onChange={setTime} />
        <Divider />
        <Segment label="Graphics" options={GRAPHICS_OPTIONS} value={quality} onChange={setQuality}
          title="HIGH adds sun shadows, ambient occlusion and glow; use LOW on slower machines" />
        <Divider />
        <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" title="Report a bug or an inaccuracy (opens GitHub)"
          className="hud-btn text-amber">Feedback</a>
        <Link href="/" className="hud-btn text-muted" title="Leave the flight deck">Exit</Link>
      </nav>
    </div>
  );
}
