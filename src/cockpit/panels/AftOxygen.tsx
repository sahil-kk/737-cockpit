"use client";

import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z, AFT_OVERHEAD_ROTATION_X } from './referenceOverheadPlacement';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { playControlSound } from './controlSound';
import { Faceplate, INK, Lamp, ToggleLever, hover, line, plate, roundRect, screw, text, type Ctx } from './aftPanelKit';

/** Crew oxygen gauge: 0–20 (PSI x 100) over 250° of arc, zero at lower left. */
const GAUGE = { x: 42.2, y: 43.8, sweep: 250, full: 2000 } as const;
const gaugeAngle = (psi: number) => -GAUGE.sweep / 2 + THREE.MathUtils.clamp(psi / GAUGE.full, 0, 1) * GAUGE.sweep;
/** PASS OXYGEN guard footprint (face mm), hinged along its top edge. */
const GUARD = { x: 118.6, top: 10.9, w: 16.5, h: 47.2 } as const;

function drawOxygenPanel(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  // Raised CREW OXYGEN title plate and the PASS OXYGEN section frame.
  roundRect(c, 13.2, 1.6, 57.6, 13.4, 1, '#6a6f72', 'rgba(0,0,0,.5)');
  text(c, 'CREW\nOXYGEN', 42, 8.3, 2.6);
  roundRect(c, 72, 1.6, 67.2, 70.6, 1.4, 'rgba(0,0,0,.08)', 'rgba(0,0,0,.55)');
  line(c, 71.2, 3, 71.2, 13.6, INK, .6);
  text(c, 'PASS OXYGEN', 102.3, 5.2, 2.7);
  text(c, 'NORMAL', 96.1, 26.2, 2.7); text(c, 'ON', 101.4, 45.7, 2.7);
  for (const [x, y] of [[20.2, 7.9], [66.4, 20.6], [79.6, 15.1], [22.4, 62.5], [68.6, 67.3]]) screw(c, x, y);
  // Gauge: bezel, black face, 0–20 scale, hub and captions.
  const { x, y } = GAUGE;
  c.fillStyle = '#1a1c1e'; c.beginPath(); c.arc(x, y, 26.4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3a3e41'; c.lineWidth = .8; c.stroke();
  c.fillStyle = '#08090a'; c.beginPath(); c.arc(x, y, 23, 0, Math.PI * 2); c.fill();
  for (let i = 0; i <= 20; i++) {
    const a = THREE.MathUtils.degToRad(gaugeAngle(i * 100));
    const major = i % 5 === 0, r0 = major ? 17.2 : 18.8;
    line(c, x + Math.sin(a) * r0, y - Math.cos(a) * r0, x + Math.sin(a) * 21.6, y - Math.cos(a) * 21.6, INK, major ? .9 : .55);
    if (major) text(c, String(i), x + Math.sin(a) * 13.4, y - Math.cos(a) * 13.4, 2.6);
  }
  c.fillStyle = '#16181a'; c.beginPath(); c.arc(x, y, 8.8, 0, Math.PI * 2); c.fill();
  text(c, 'OXY. PRESS.', x, 57.4, 1.9); text(c, 'PSI X 100', x, 61.2, 1.9);
}

/** 737NG aft overhead OXYGEN panel: crew oxygen pressure indicator, guarded
 * PASS OXYGEN switch (NORMAL / ON) and the PASS OXY ON light. Layout scaled
 * from the NG panel artwork to the 146 mm module width. The crew supply valve
 * is at the bottle (normally open), so it has no panel switch. */
function OxygenPanel() {
  const aircraft = useAircraftStore();
  const c = aircraft.overhead.controls;
  const out = overheadOutputs(aircraft);
  const needle = useRef<THREE.Group>(null);
  const guard = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const psi = useAircraftStore.getState().oxygen.crewBottlePsi;
    if (needle.current) needle.current.rotation.z = THREE.MathUtils.damp(needle.current.rotation.z,
      THREE.MathUtils.degToRad(gaugeAngle(psi)), 8, delta);
    // Guard swings out about its top hinge.
    if (guard.current) guard.current.rotation.x = THREE.MathUtils.damp(guard.current.rotation.x,
      useAircraftStore.getState().overhead.controls.passengerOxygenGuard ? 1.9 : 0, 16, delta);
  });
  const toggle = (id: 'passengerOxygen' | 'passengerOxygenGuard') => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const s = useAircraftStore.getState();
    if (id === 'passengerOxygen' && !s.overhead.controls.passengerOxygenGuard) return;
    s.setOverhead(id, s.overhead.controls[id] ? 0 : 1);
    void playControlSound('toggle');
  };
  return <Faceplate name="OXYGEN_PANEL" x={-77.5} y={142.5} w={145} h={75} draw={drawOxygenPanel}>
    <group ref={needle} position={[GAUGE.x, GAUGE.y, .4]}>
      <mesh position={[0, -9, .3]}><boxGeometry args={[1.2, 18, .4]} /><meshStandardMaterial color="#f2f1ea" roughness={.5} /></mesh>
    </group>
    <mesh position={[GAUGE.x, GAUGE.y, 1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[2.2, 2.2, 1, 20]} />
      <meshStandardMaterial color="#26292b" /></mesh>
    <group name="CTRL_passengerOxygen" position={[GUARD.x, 36, 0]}
      userData={{ controlId: 'passengerOxygen', controlType: 'toggle' }} onClick={toggle('passengerOxygen')} {...hover}>
      <ToggleLever up={!c.passengerOxygen} />
    </group>
    <group ref={guard} position={[GUARD.x, GUARD.top, 1]}>
      <mesh name="CTRL_passengerOxygenGuard" position={[0, GUARD.h / 2, 17]}
        userData={{ controlId: 'passengerOxygenGuard', controlType: 'guard' }} onClick={toggle('passengerOxygenGuard')} {...hover}>
        <boxGeometry args={[GUARD.w, GUARD.h, 1.4]} /><meshStandardMaterial color="#141516" roughness={.35} metalness={.2} />
      </mesh>
      {/* Side walls deep enough that the closed guard covers the lever (~15 mm tall). */}
      {[-1, 1].map(side => <mesh key={side} position={[side * (GUARD.w / 2 - .6), GUARD.h / 2, 8.6]}>
        <boxGeometry args={[1.2, GUARD.h, 17]} /><meshStandardMaterial color="#141516" roughness={.35} metalness={.2} /></mesh>)}
    </group>
    <Lamp at={[91, 61.2]} size={[22.7, 10.5]} label={'PASS OXY\nON'} color="amber"
      on={out.dc && aircraft.oxygen.passengerMasksDeployed} />
  </Faceplate>;
}

function drawEltPanel(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  text(c, 'ELT', 40, 12, 2.8, 'center', INK, 600);
  text(c, 'ON', 58, 34, 2.3, 'left'); text(c, 'ARMED', 58, 56, 2.3, 'left');
  text(c, 'ELT', 108, 24, 2.4);
}

/** Emergency locator transmitter: guarded ON / ARMED switch (shown ARMED) and
 * its amber light. Fitted to many NGs; not modelled, visual only. */
function EltPanel() {
  return <Faceplate name="ELT_PANEL" x={-77.5} y={57} w={145} h={94} draw={drawEltPanel}>
    <group position={[40, 45, 0]}><ToggleLever up={false} /></group>
    {[-1, 1].map(side => <mesh key={side} position={[40 + side * 7.5, 45, 6]}>
      <boxGeometry args={[1.4, 22, 12]} /><meshStandardMaterial color="#9b1c17" roughness={.5} /></mesh>)}
    <Lamp at={[108, 38]} size={[22, 10]} label="ELT" color="amber" on={false} />
  </Faceplate>;
}

/** F/O-side aft overhead: OXYGEN panel and blank DZUS plates. */
export function AftOxygen() {
  return <group name="AFT_OXYGEN_PANEL" position={[-.155, AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z]}
    rotation={[AFT_OVERHEAD_ROTATION_X, 0, Math.PI]}>
    <group position={[0, 0, .004]}>
      <OxygenPanel />
      <EltPanel />
      {[[-77.5, -38, 94], [-77.5, -133, 94],
        [77.5, 135.5, 89], [77.5, 45.5, 89], [77.5, -44.5, 89], [77.5, -134.5, 89]].map(([x, y, h]) =>
        <Faceplate key={`${x}${y}`} name="AFT_BLANK_PLATE" x={x} y={y} w={145} h={h} draw={(c, w, hh) => plate(c, w, hh)} />)}
    </group>
  </group>;
}
