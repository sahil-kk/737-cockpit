"use client";

import { useEffect, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { FLIGHT_DECK_LOCK_DETENTS } from '@/simulation/AircraftState';
import { callLights, flightDeckDoorLights } from '@/simulation/systems/cabinSystems';
import { Legend, useFlash } from './AftOverhead';
import { operateControl } from './controlBinding';
import { playControlSound } from './controlSound';

const pointer = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = 'default'; },
};
/** Provisional placements in the aft pedestal and the gap between the radio
 * and audio rows; sizes are not from a calibrated pedestal reference. */
export const DOOR_PANEL_POSITION: [number, number, number] = [0, .434, -1.078];
export const CALL_PANEL_POSITION: [number, number, number] = [.15, .414, -.783];

/** Flight-deck door lock: UNLKD / AUTO / DENY (DENY springs back to AUTO). */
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
  return <group name="FLIGHT_DECK_DOOR_PANEL" position={DOOR_PANEL_POSITION} rotation={[-Math.PI / 2, 0, Math.PI]}>
    <mesh><boxGeometry args={[.16, .05, .006]} /><meshStandardMaterial color="#1a1f22" roughness={.72} /></mesh>
    <Legend text="FLIGHT DECK DOOR" position={[0, .019, .004]} width={.07} />
    <group position={[-.045, -.002, .004]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.011, .011, .004, 24]} /><meshStandardMaterial color="#101415" /></mesh>
      <group ref={knob} name="CTRL_flightDeckLock" userData={{controlId: 'flightDeckLock', controlType: 'rotary', minimum: 0, maximum: 2}} {...pointer}
        onPointerDown={e => { e.stopPropagation(); if (e.button !== 0) return;
          const s = useAircraftStore.getState();
          // Click steps toward UNLKD; Shift-click holds DENY (spring-loaded back to AUTO).
          operateControl(s, 'flightDeckLock', e.shiftKey ? 2 : s.overhead.controls.flightDeckLock === 0 ? 1 : 0);
          void playControlSound('rotary'); }}>
        <mesh position={[0, .004, .005]}><boxGeometry args={[.006, .018, .008]} /><meshStandardMaterial color="#dad9cd" /></mesh>
      </group>
      {FLIGHT_DECK_LOCK_DETENTS.map((label, i) => <Legend key={label} text={label} width={.022}
        position={[Math.sin((i - 1) * -.7) * .02, Math.cos((i - 1) * .7) * .017 - .004, 0]} />)}
    </group>
    <Legend text="LOCK FAIL" position={[.02, .004, .004]} width={.032} warning="DOOR_LOCK_FAIL" lit={lights.lockFail} />
    <Legend text="AUTO UNLK" position={[.02, -.012, .004]} width={.032} warning="DOOR_AUTO_UNLK" lit={flash} />
    <Legend text="OPEN" position={[.062, -.004, .004]} width={.022} warning="DOOR_OPEN" lit={lights.open} />
  </group>;
}

/** Incoming interphone CALL lights; clicking one acknowledges (selects that interphone). */
function CallPanel() {
  const aircraft = useAircraftStore();
  const lights = callLights(aircraft);
  return <group name="CALL_PANEL" position={CALL_PANEL_POSITION} rotation={[-Math.PI / 2, 0, Math.PI]}>
    <mesh><boxGeometry args={[.147, .03, .006]} /><meshStandardMaterial color="#1a1f22" roughness={.72} /></mesh>
    <Legend text="INTERPHONE" position={[-.05, 0, .004]} width={.04} />
    {([['cabin', 'CAB CALL', .0], ['ground', 'GND CALL', .045]] as const).map(([from, label, x]) =>
      <group key={from} position={[x, 0, .004]}>
        <mesh name={`CTRL_call_${from}`} userData={{controlId: `call_${from}`, controlType: 'push'}} {...pointer}
          onClick={e => { e.stopPropagation(); useAircraftStore.getState().acknowledgeCall(from); void playControlSound('push'); }}>
          <boxGeometry args={[.034, .014, .003]} />
          <meshStandardMaterial color={lights[from] ? '#3d8bff' : '#0e1622'} emissive={lights[from] ? '#3d8bff' : '#000000'} emissiveIntensity={1} />
        </mesh>
        <Legend text={label} position={[0, 0, .002]} width={.03} />
      </group>)}
  </group>;
}

export function PedestalCabinPanels() {
  return <><DoorLockPanel /><CallPanel /></>;
}
