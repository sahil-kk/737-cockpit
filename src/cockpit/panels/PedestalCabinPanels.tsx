"use client";

import { useEffect, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { FLIGHT_DECK_LOCK_DETENTS } from '@/simulation/AircraftState';
import { callLights, flightDeckDoorLights } from '@/simulation/systems/cabinSystems';
import dimensions from '@/cockpit/homebuilder-dimensions.json';
import { PEDESTAL_PLACEMENTS } from '@/cockpit/homebuilderPlacement';
import { Legend, useFlash } from './AftOverhead';
import { operateControl } from './controlBinding';
import { playControlSound } from './controlSound';

const pointer = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = 'default'; },
};
/** Pedestal panels lie flat: local +y points forward, local +z up. */
const FLAT: [number, number, number] = [-Math.PI / 2, 0, Math.PI];
const PANEL_GREY = '#454c52';

// Aft (avionics) pedestal from the homebuilder sheet: 455 mm wide, three
// 146 mm DZUS module columns, deck rising from 400 to 435 mm towards the aft end.
const FORWARD_Z = -.515, AFT_Z = -1.06;
const COLUMN = .147;
const COLUMNS = [.152, 0, -.152];
/** Deck height under a module at world z (panels sit 4 mm proud of it). */
const deckY = (z: number) => .382 + (FORWARD_Z - z) / (FORWARD_Z - AFT_Z) * (dimensions.avionicsAftHeight - dimensions.avionicsForwardHeight);

export const DOOR_PANEL_POSITION: [number, number, number] = [0, deckY(-.783) + .005, -.783];

/** Housing and rack of the aft pedestal, with blank cover plates in unused
 * module positions as on the aircraft. Geometry is a homebuilder-measured
 * envelope, not a Boeing drawing. */
function AftPedestalStructure() {
  const length = FORWARD_Z - AFT_Z;
  const slope = Math.atan((dimensions.avionicsAftHeight - dimensions.avionicsForwardHeight) / length);
  const centreZ = (FORWARD_Z + AFT_Z) / 2;
  const height = .38;
  // [x, z, width, depth] of empty module slots.
  const blanks: [number, number, number, number][] = [
    [.19, -.555, .075, .075], [-.19, -.555, .075, .075],
    ...COLUMNS.map(x => [x, -.632, COLUMN, .078] as [number, number, number, number]),
    [0, -.705, COLUMN, .065],
    [.152, -.783, COLUMN, .08], [-.152, -.783, COLUMN, .08],
    [0, -.86, COLUMN, .065],
    ...COLUMNS.map(x => [x, -.938, COLUMN, .08] as [number, number, number, number]),
  ];
  return <group name="AFT_PEDESTAL">
    <mesh position={[0, deckY(centreZ) - height / 2 - .001, centreZ]} rotation={[slope, 0, 0]}>
      <boxGeometry args={[dimensions.avionicsWidth, height, length]} />
      <meshStandardMaterial color="#2a2f33" roughness={.8} metalness={.1} />
    </mesh>
    {/* Side rails framing the module rack. */}
    {[1, -1].map(side => <mesh key={side} position={[side * (dimensions.avionicsWidth / 2 - .006), deckY(centreZ) + .006, centreZ]} rotation={[slope, 0, 0]}>
      <boxGeometry args={[.012, .014, length]} /><meshStandardMaterial color="#1c2023" roughness={.6} />
    </mesh>)}
    {blanks.map(([x, z, w, d], i) => <group key={i} position={[x, deckY(z) + .003, z]} rotation={FLAT}>
      <mesh><boxGeometry args={[w - .003, d - .003, .004]} /><meshStandardMaterial color={PANEL_GREY} roughness={.75} /></mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], j) =>
        <mesh key={j} position={[sx * (w / 2 - .008), sy * (d / 2 - .008), .0025]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[.0022, .0022, .001, 12]} /><meshStandardMaterial color="#8d9296" metalness={.6} roughness={.4} />
        </mesh>)}
    </group>)}
  </group>;
}

/** Flight-deck door lock module: UNLKD / AUTO / DENY (DENY springs back to AUTO). */
function DoorLockPanel() {
  const aircraft = useAircraftStore();
  const lights = flightDeckDoorLights(aircraft);
  const selection = aircraft.overhead.controls.flightDeckLock;
  const knob = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (knob.current) knob.current.rotation.z = THREE.MathUtils.damp(knob.current.rotation.z, (1 - selection) * .7, 18, delta);
  });
  useEffect(() => {
    const release = () => { const s = useAircraftStore.getState(); if (s.overhead.controls.flightDeckLock === 2) operateControl(s, 'flightDeckLock', 1); };
    window.addEventListener('pointerup', release); window.addEventListener('blur', release);
    return () => { window.removeEventListener('pointerup', release); window.removeEventListener('blur', release); };
  }, []);
  const phase = useFlash(lights.autoUnlockFlashing);
  const flash = lights.autoUnlock && phase;
  return <group name="FLIGHT_DECK_DOOR_PANEL" position={DOOR_PANEL_POSITION} rotation={FLAT}>
    <mesh><boxGeometry args={[COLUMN - .003, .077, .006]} /><meshStandardMaterial color={PANEL_GREY} roughness={.75} /></mesh>
    <Legend text="FLIGHT DECK DOOR" position={[0, .029, .004]} width={.07} />
    <group position={[-.035, -.004, .004]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.011, .011, .004, 24]} /><meshStandardMaterial color="#15191b" /></mesh>
      <group ref={knob} name="CTRL_flightDeckLock" userData={{controlId: 'flightDeckLock', controlType: 'rotary', minimum: 0, maximum: 2}} {...pointer}
        onPointerDown={e => { e.stopPropagation(); if (e.button !== 0) return;
          const s = useAircraftStore.getState();
          // Click steps toward UNLKD; Shift-click holds DENY (spring-loaded back to AUTO).
          operateControl(s, 'flightDeckLock', e.shiftKey ? 2 : s.overhead.controls.flightDeckLock === 0 ? 1 : 0);
          void playControlSound('rotary'); }}>
        <mesh position={[0, .004, .005]}><boxGeometry args={[.006, .018, .008]} /><meshStandardMaterial color="#dad9cd" /></mesh>
      </group>
      {/* UNLKD left, AUTO top, DENY right, clear of the knob. */}
      {FLIGHT_DECK_LOCK_DETENTS.map((label, i) => <Legend key={label} text={label} width={.02}
        position={[(i - 1) * .027, i === 1 ? .019 : .008, 0]} />)}
    </group>
    <Legend text="LOCK FAIL" position={[.035, .010, .004]} width={.034} warning="DOOR_LOCK_FAIL" lit={lights.lockFail} />
    <Legend text="AUTO UNLK" position={[.035, -.006, .004]} width={.034} warning="DOOR_AUTO_UNLK" lit={flash} />
    <Legend text="OPEN" position={[.035, -.022, .004]} width={.034} warning="DOOR_OPEN" lit={lights.open} />
  </group>;
}

/** Interphone CALL lights on the captain's audio control panel, as on the
 * aircraft; clicking one answers (selects) that interphone. */
function CallLights() {
  const aircraft = useAircraftStore();
  const lights = callLights(aircraft);
  const [x, y, z] = PEDESTAL_PLACEMENTS.audio.position;
  return <group name="CALL_LIGHTS" position={[x, y + .006, z]} rotation={FLAT}>
    {([['cabin', 'CAB CALL', .042], ['ground', 'GND CALL', .061]] as const).map(([from, label, lx]) =>
      <group key={from} position={[lx, -.019, 0]}>
        <mesh name={`CTRL_call_${from}`} userData={{controlId: `call_${from}`, controlType: 'push'}} {...pointer}
          onClick={e => { e.stopPropagation(); useAircraftStore.getState().acknowledgeCall(from); void playControlSound('push'); }}>
          <boxGeometry args={[.016, .009, .003]} />
          <meshStandardMaterial color={lights[from] ? '#3d8bff' : '#10161e'} emissive={lights[from] ? '#3d8bff' : '#000000'} emissiveIntensity={1} />
        </mesh>
        <Legend text={label} position={[0, 0, .002]} width={.014} />
      </group>)}
  </group>;
}

export function PedestalCabinPanels() {
  return <><AftPedestalStructure /><DoorLockPanel /><CallLights /></>;
}
