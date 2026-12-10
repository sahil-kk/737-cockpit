import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { CockpitCamera, type CrewSeat } from "@/camera/CockpitCamera";
import { Cockpit } from "@/cockpit/Cockpit";
import { PilotKeyboard } from "@/cockpit/PilotKeyboard";
import { AircraftSound } from '@/cockpit/audio/AircraftSound';
import { InstructorStation } from '@/components/game/InstructorStation';
import { LoadingOverlay } from '@/components/game/LoadingOverlay';
import { CockpitGraphics, type GraphicsQuality } from '@/cockpit/CockpitGraphics';

/** Mounts only once every model in its Suspense boundary has loaded; reports
 * after the first rendered frame so the overlay never reveals a blank canvas. */
function Ready({ onReady }: { onReady: () => void }) {
  const done = useRef(false);
  useFrame(() => { if (!done.current) { done.current = true; onReady(); } });
  return null;
}

export function CockpitScene({ seat, onSelectView }: {
  seat: CrewSeat;
  onSelectView: (seat: CrewSeat) => void;
}) {
  const [ready, setReady] = useState(false);
  // Remembered per browser so a slow machine stays on LOW.
  const [quality, setQualityState] = useState<GraphicsQuality>(() =>
    typeof window !== 'undefined' && window.localStorage.getItem('graphicsQuality') === 'low' ? 'low' : 'high');
  const setQuality = (next: GraphicsQuality) => {
    setQualityState(next);
    window.localStorage.setItem('graphicsQuality', next);
  };
  return (
    <div className="relative h-screen w-screen bg-black">
      <PilotKeyboard />
      <Canvas shadows camera={{ fov: 60, near: 0.01, far: 3000 }} dpr={[1, 1.5]}>
        <color attach="background" args={["#829aa6"]} />
        <CockpitCamera seat={seat} />
        <CockpitGraphics quality={quality} />
        <Suspense fallback={null}>
          <Cockpit />
          <Ready onReady={() => setReady(true)} />
        </Suspense>
      </Canvas>
      <LoadingOverlay ready={ready} />
      <AircraftSound />
      <InstructorStation />
      <aside className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/70 px-3 py-2 text-xs text-white">
        Move to look · Hold Alt to operate controls · Wheel to zoom · Shift-click to decrease<br />
        W/S pitch · A/D roll · Q/E rudder · Z/X toe brakes · PgUp/PgDn captain wheel trim (both split switches)
        <br />FIRE handle: click pulls when its warning is lit, Shift-click = OVERRIDE · pulled: Alt-wheel discharges a bottle
        <br />Yoke trim switches: hold = nose up, Shift = nose down, Ctrl = one switch only · red button = A/P disengage
      </aside>
      <nav aria-label="Cockpit view" className="absolute right-3 top-3 flex gap-1 rounded bg-black/70 p-1 text-xs text-white">
        {([['captain', 'CAPTAIN'], ['centre', 'CENTRE (DEV)'], ['fo', 'FIRST OFFICER']] as const).map(([view, label]) => (
          <button key={view} type="button" onClick={() => onSelectView(view)}
            aria-pressed={seat === view}
            className={`rounded px-3 py-2 font-mono ${seat === view ? 'bg-blue-600' : 'hover:bg-slate-700'}`}>
            {label}
          </button>
        ))}
        <button type="button" onClick={() => setQuality(quality === 'high' ? 'low' : 'high')}
          aria-pressed={quality === 'high'} title="Shadows, ambient occlusion and glow (turn off if slow)"
          className="ml-2 rounded px-3 py-2 font-mono hover:bg-slate-700">
          GRAPHICS {quality === 'high' ? 'HIGH' : 'LOW'}
        </button>
      </nav>
    </div>
  );
}
