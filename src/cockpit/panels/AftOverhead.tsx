"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { IRS_MODES, irsAlignmentSeconds, overheadOutputs } from '@/simulation/systems/overhead';
import { recorderStatus } from '@/simulation/systems/cabinSystems';
import dimensions from '@/cockpit/homebuilder-dimensions.json';
import { operateControl, nextControlValue } from './controlBinding';
import { playControlSound } from './controlSound';

/** 2 Hz flashing phase for annunciators that flash; steady (true) when inactive. */
export function useFlash(active: boolean) {
  const [phase, setPhase] = useState(true);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setPhase(p => !p), 250);
    return () => { clearInterval(timer); setPhase(true); };
  }, [active]);
  return phase;
}

export function Legend({ text, position, width = .075, lit = false, warning }: {
  text: string; position: [number, number, number]; width?: number; lit?: boolean; warning?: string;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.font = 'bold 48px monospace';
    canvas.width = Math.ceil(ctx.measureText(text).width) + 12;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, 32);
    return new THREE.CanvasTexture(canvas);
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  const w = Math.min(width, text.length * .0034 + .002);
  const h = w * 64 / texture.image.width;
  const color = lit ? '#ffbd43' : '#24282a';
  return <group position={position}>
    {warning && <>
      <mesh position={[0,0,-.0004]}><planeGeometry args={[w+.003,h+.003]}/><meshBasicMaterial color="#080a0b"/></mesh>
      {[-1,1].flatMap(sign => [
        <mesh key={`h${sign}`} position={[0,sign*(h+.002)/2,0]}><planeGeometry args={[w+.002,.00025]}/><meshBasicMaterial color={color}/></mesh>,
        <mesh key={`v${sign}`} position={[sign*(w+.002)/2,0,0]}><planeGeometry args={[.00025,h+.002]}/><meshBasicMaterial color={color}/></mesh>,
      ])}
    </>}
    <mesh name={warning ? `IRS_ALIGN_LEGEND_${warning}` : undefined}>
      <planeGeometry args={[w,h]} />
      <meshBasicMaterial map={texture} color={warning ? color : '#e2e5df'} transparent depthWrite={false} />
    </mesh>
  </group>;
}

function IrsSelector({ side, x }: {side: 'Left' | 'Right'; x: number}) {
  const id = side === 'Left' ? 'irsLeft' : 'irsRight';
  const aircraft = useAircraftStore();
  const selected = aircraft.overhead.controls[id];
  const out = overheadOutputs(aircraft);
  const knob = useRef<THREE.Group>(null);
  // ALIGN flashes (2 Hz) when aligned without a valid CDU present position.
  const flashing = side === 'Left' ? out.irsAlignFlashLeft : out.irsAlignFlashRight;
  const phase = useFlash(flashing);
  const align = (side === 'Left' ? out.irsAlignLeft : out.irsAlignRight) && !flashing || flashing && phase;
  useFrame((_, delta) => {
    if (knob.current) knob.current.rotation.z = THREE.MathUtils.damp(knob.current.rotation.z,
      -selected * Math.PI / 4, 16, delta);
  });
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const state = useAircraftStore.getState();
    operateControl(state, id, nextControlValue(state, id, state.overhead.controls[id], 1, event.shiftKey));
    void playControlSound('rotary');
  };
  return <group position={[x, -.008, 0]}>
    <Legend text={`${side === 'Left' ? 'L' : 'R'} IRS`} position={[0, -.048, .006]} width={.045} />
    <mesh name={`IRS_ALIGN_${side}`} position={[0, .058, .005]} userData={{annunciator: `IRS_ALIGN_${side}`}}>
      <boxGeometry args={[.046, .017, .003]} />
      <meshStandardMaterial color="#080a0b" />
    </mesh>
    <Legend text="ALIGN" position={[0, .058, .007]} width={.037} lit={align} warning={side} />
    {IRS_MODES.map((mode, index) => {
      const angle = index * Math.PI / 4;
      return <Legend key={mode} text={mode} width={.031}
        position={[Math.sin(angle) * .046, Math.cos(angle) * .039, .006]} />;
    })}
    <group name={`CTRL_${id}`} userData={{controlId: id, controlType: 'rotary', minimum: 0, maximum: 3, step: 1}}
      onClick={click} onPointerOver={e => {e.stopPropagation(); document.body.style.cursor = 'pointer';}}
      onPointerOut={() => {document.body.style.cursor = 'default';}}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.018, .018, .008, 32]} /><meshStandardMaterial color="#121617" /></mesh>
      <group ref={knob}>
        <mesh name={`IRS_GRIP_${side}`} position={[0, .008, .012]}><boxGeometry args={[.010, .032, .013]} /><meshStandardMaterial color="#dad9cd" /></mesh>
        <mesh position={[0, .020, .020]}><boxGeometry args={[.002, .009, .001]} /><meshBasicMaterial color="#171b1b" /></mesh>
      </group>
    </group>
  </group>;
}

/** IRS subsection on the existing PDF-constrained aft tray. The subsection
 * footprint is provisional; tray endpoint placement is dimension-derived. */
function FlightRecorder({ x }: { x: number }) {
  const aircraft = useAircraftStore();
  const test = aircraft.overhead.controls.flightRecorderTest;
  const off = recorderStatus(aircraft).flightRecorderOff;
  return <group position={[x, 0, .005]}>
    <Legend text="FLIGHT" position={[0, .052, .001]} width={.03} />
    <Legend text="RECORDER" position={[0, .043, .001]} width={.036} />
    <Legend text="OFF" position={[0, .027, .002]} width={.018} warning="FLT_REC" lit={off} />
    <mesh name="CTRL_flightRecorderTest" userData={{controlId: 'flightRecorderTest', controlType: 'toggle'}}
      rotation={[test ? -15.5 * Math.PI / 180 : 15.5 * Math.PI / 180, 0, 0]} position={[0, .002, .004]}
      onClick={e => { e.stopPropagation(); const st = useAircraftStore.getState();
        operateControl(st, 'flightRecorderTest', st.overhead.controls.flightRecorderTest ? 0 : 1); void playControlSound('toggle'); }}
      onPointerOver={e => {e.stopPropagation(); document.body.style.cursor = 'pointer';}}
      onPointerOut={() => {document.body.style.cursor = 'default';}}>
      <boxGeometry args={[.007, .026, .01]} /><meshStandardMaterial color="#d5d4c8" />
    </mesh>
    <Legend text="TEST / NORM" position={[0, -.022, .001]} width={.04} />
  </group>;
}

export function AftOverhead() {
  const aircraft = useAircraftStore();
  const seconds = irsAlignmentSeconds(aircraft);
  const note = aircraft.environment.irsFastAlign ? 'INSTRUCTOR FAST ALIGN 60s'
    : Number.isFinite(seconds) ? `ALIGN ~${(seconds / 60).toFixed(1)} MIN · ENTER POS ON CDU` : 'LATITUDE TOO HIGH TO ALIGN';
  const a = dimensions.aftOverhead;
  const rise = a.aftHeight - a.forwardHeight;
  const run = Math.sqrt(a.length ** 2 - rise ** 2);
  return <group name="AFT_IRS_PANEL" position={[.16, (a.aftHeight + a.forwardHeight) / 2 - .012,
    -(dimensions.bulkheadSetback - run / 2)]} rotation={[Math.PI / 2 + Math.atan2(rise, run), 0, Math.PI]}>
    <mesh><boxGeometry args={[.29, .18, .008]} /><meshStandardMaterial color="#515b61" roughness={.8} /></mesh>
    <Legend text="INERTIAL REFERENCE SYSTEM" position={[0, .078, .006]} width={.24} />
    <IrsSelector side="Left" x={-.087} /><IrsSelector side="Right" x={.037} />
    <FlightRecorder x={.118} />
    <Legend text={note} position={[0, -.073, .006]} width={.26} />
  </group>;
}
