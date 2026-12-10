import { Canvas } from "@react-three/fiber";
import { CockpitCamera, type CrewSeat } from "@/camera/CockpitCamera";
import { Cockpit } from "@/cockpit/Cockpit";
import { PilotKeyboard } from "@/cockpit/PilotKeyboard";
import { AircraftSound } from '@/cockpit/audio/AircraftSound';
import { InstructorStation } from '@/components/game/InstructorStation';

export function CockpitScene({ seat, onSelectView }: {
  seat: CrewSeat;
  onSelectView: (seat: CrewSeat) => void;
}) {
  return (
    <div className="relative h-screen w-screen bg-black">
      <PilotKeyboard />
      <Canvas camera={{ fov: 60, near: 0.01, far: 100 }}>
        <color attach="background" args={["#829aa6"]} />
        <CockpitCamera seat={seat} />
        <Cockpit />
      </Canvas>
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
      </nav>
    </div>
  );
}
