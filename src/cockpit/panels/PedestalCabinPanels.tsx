"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore, type AircraftStore } from '@/store/aircraftStore';
import { FLIGHT_DECK_LOCK_DETENTS } from '@/simulation/AircraftState';
import { callLights, flightDeckDoorLights } from '@/simulation/systems/cabinSystems';
import { overheadOutputs } from '@/simulation/systems/overhead';
import dimensions from '@/cockpit/homebuilder-dimensions.json';
import { Legend, useFlash } from './AftOverhead';
import { nextControlValue, operateControl } from './controlBinding';
import { playControlSound } from './controlSound';
import { usePedestalPanel } from '@/cockpit/deckLighting';
import { FONT } from './aftPanelKit';
import { QUADRANT_LIFT } from './ThrottleQuadrant';
import { useTimeLighting } from '@/cockpit/timeOfDay';
import { RADIOS, RADIO_COARSE_CLICKS, formatAdf, formatComm, formatNav, stepStandby, type RadioUnit } from '@/simulation/systems/radios';
import { CARGO_DET_DETENTS, WXR_MODES, pedestalOutputs } from '@/simulation/systems/pedestal';

/* Aft (P8) electronic pedestal in the standard Boeing NG arrangement:
 * VHF COMM / NAV / ADF radios, two audio control panels, WX radar, ATC,
 * cargo fire, aileron/rudder trim, flight-deck door lock, lighting and EVAC.
 * Envelope from the homebuilder sheet (455 mm wide, three 146 mm DZUS
 * columns, deck 400 → 435 mm). Module faces are drawn to scale from typical
 * NG panels; airlines vary the exact arrangement. */

const pointer = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = 'default'; },
};
/** Flat pedestal modules: local +x = world −x (F/O side), local +y forward, local +z up. */
const FLAT: [number, number, number] = [-Math.PI / 2, 0, Math.PI];
const FORWARD_Z = -.515, AFT_Z = -1.05;
const COLUMN = .146;
const COL = { capt: .152, centre: 0, fo: -.152 };
const deckY = (z: number) => .382 + (FORWARD_Z - z) / (FORWARD_Z - AFT_Z) * (dimensions.avionicsAftHeight - dimensions.avionicsForwardHeight);

// Faceplate palette (Boeing light gull grey under cockpit lighting) and lettering.
// Kept darker than the base paint: the upward-facing pedestal otherwise reads
// lighter than the real Boeing grey under the overhead light.
const PLATE = '#63686b', INK = '#f3f3ee', KNOB = '#1d2023';
const PX = 8; // canvas pixels per millimetre

type Ctx = CanvasRenderingContext2D;
const text = (c: Ctx, s: string, x: number, y: number, base = 2.6, align: CanvasTextAlign = 'center', color = INK) => {
  // Real NG lightplate legends are ~3 mm Futura-style caps (Jost stands in).
  // Caps were ~0.93 x base in Arial; now 1.12 x base (Jost caps are 0.7 em).
  const size = base * 1.6;
  c.fillStyle = color; c.font = `600 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
  s.split('\n').forEach((line, i, all) => c.fillText(line, x, y + (i - (all.length - 1) / 2) * size * .95));
};
const rect = (c: Ctx, x: number, y: number, w: number, h: number, fill: string, stroke?: string) => {
  c.fillStyle = fill; c.fillRect(x, y, w, h);
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = .4; c.strokeRect(x, y, w, h); }
};
/** Seven-segment style readout window. */
const lcd = (c: Ctx, x: number, y: number, w: number, h: number, value: string, on: boolean, color = '#ffb347') => {
  rect(c, x - .8, y - .8, w + 1.6, h + 1.6, '#3a3f43');
  rect(c, x, y, w, h, '#0a0c0d');
  if (!on) return;
  c.fillStyle = color; c.font = `bold ${h * .72}px "Courier New", Courier, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(value, x + w / 2, y + h * .55);
};
/** Lit-legend push button drawn on the plate (the click target is a 3D hit box). */
const button = (c: Ctx, x: number, y: number, w: number, h: number, label: string, lit = '', call = false) => {
  rect(c, x, y, w, h, '#2c3034', '#121416');
  if (lit) rect(c, x + 1, y + 1, w - 2, h * .32, lit);
  text(c, label, x + w / 2, y + h * .62, Math.min(2.2, w / (label.length * .62)));
  if (call) { rect(c, x + 1, y + h * .82, w - 2, h * .14, '#8fd0ff'); }
};
/** A rotary's scale: tick marks and detent legends around (x, y). */
const dial = (c: Ctx, x: number, y: number, r: number, labels: string[], spread = 120, size = 2) => {
  labels.forEach((label, i) => {
    const a = THREE.MathUtils.degToRad(-spread / 2 + (labels.length > 1 ? i * spread / (labels.length - 1) : 0));
    c.strokeStyle = INK; c.lineWidth = .35;
    c.beginPath(); c.moveTo(x + Math.sin(a) * r, y - Math.cos(a) * r); c.lineTo(x + Math.sin(a) * (r + 1.6), y - Math.cos(a) * (r + 1.6)); c.stroke();
    text(c, label, x + Math.sin(a) * (r + 4.2), y - Math.cos(a) * (r + 3.6), size);
  });
};
const plate = (c: Ctx, w: number, h: number) => {
  rect(c, 0, 0, w, h, PLATE);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .5; c.strokeRect(.25, .25, w - .5, h - .5);
  for (const [x, y] of [[3.5, 3.5], [w - 3.5, 3.5], [3.5, h - 3.5], [w - 3.5, h - 3.5]]) {
    c.fillStyle = '#b4b8ba'; c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#4b5054'; c.lineWidth = .35; c.beginPath(); c.moveTo(x - 1.1, y + .5); c.lineTo(x + 1.1, y - .5); c.stroke();
  }
};

/** A DZUS module: drawn faceplate plus 3D hardware positioned in millimetres. */
function Module({ name, x, z, w = COLUMN * 1000, d, draw, signature, children }: {
  name: string; x: number; z: number; w?: number; d: number;
  draw: (c: Ctx, w: number, h: number) => void; signature: string; children?: ReactNode;
}) {
  const face = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * PX); canvas.height = Math.round(d * PX);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    return { canvas, texture };
  }, [w, d]);
  useEffect(() => () => face.texture.dispose(), [face]);
  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; });
  // Repaint once the panel font has loaded (the first paint may use a fallback).
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    let live = true;
    void document.fonts.load(`600 20px ${FONT}`).then(() => { if (live) setFontReady(true); }, () => undefined);
    return () => { live = false; };
  }, []);
  // eslint-disable-next-line react-hooks/immutability
  useEffect(() => {
    const c = face.canvas.getContext('2d');
    if (!c) return;
    c.setTransform(PX, 0, 0, PX, 0, 0);
    drawRef.current(c, w, d);
    // Three.js textures are imperative GPU resources, not React state.
    // eslint-disable-next-line react-hooks/immutability
    face.texture.needsUpdate = true;
  }, [face, signature, w, d, fontReady]);
  // Lightplate backlighting (PEDESTAL PANEL knob): the face texture doubles as
  // the emissive map, so white lettering glows and the grey plate barely does.
  const backlight = usePedestalPanel() * useTimeLighting().darkness * .55;
  return <group name={name} position={[x, deckY(z) + .003, z]} rotation={FLAT}>
    <mesh><boxGeometry args={[w / 1000 - .0015, d / 1000 - .0015, .004]} /><meshStandardMaterial color="#4c5154" roughness={.8} /></mesh>
    <mesh position={[0, 0, .00205]}>
      <planeGeometry args={[w / 1000 - .0015, d / 1000 - .0015]} />
      <meshStandardMaterial map={face.texture} roughness={.72} metalness={.05}
        emissive="#ffe4b8" emissiveMap={face.texture} emissiveIntensity={backlight} />
    </mesh>
    <group position={[-w / 2000, d / 2000, .002]} scale={[.001, -.001, .001]}>{children}</group>
  </group>;
}

type Step = (direction: 1 | -1, s: AircraftStore) => void;
const stepper = (step: Step) => (e: ThreeEvent<MouseEvent>) => {
  e.stopPropagation(); step(e.shiftKey ? -1 : 1, useAircraftStore.getState()); void playControlSound('rotary');
};
/** Knob in module millimetres (parent group flips y so +y is down the plate). */
function Knob({ at, r = 4.5, h = 6, color = KNOB, onStep, angle = 0, name }: {
  at: [number, number]; r?: number; h?: number; color?: string; onStep?: Step; angle?: number; name?: string;
}) {
  return <group position={[at[0], at[1], 0]} rotation={[0, 0, -angle]} name={name}>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, h / 2]} {...(onStep ? { ...pointer, onClick: stepper(onStep) } : {})}>
      <cylinderGeometry args={[r * .92, r, h, 28]} /><meshStandardMaterial color={color} roughness={.45} metalness={.15} />
    </mesh>
    <mesh position={[0, -r * .5, h + .05]}><boxGeometry args={[r * .16, r * .85, .2]} /><meshStandardMaterial color="#eeeeea" /></mesh>
  </group>;
}
/** Concentric frequency/code selector: outer ring and inner cap step separately. */
function Concentric({ at, outer, inner, name }: { at: [number, number]; outer: Step; inner: Step; name?: string }) {
  return <group position={[at[0], at[1], 0]}>
    <mesh name={name && `${name}_OUTER`} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 2.5]} {...pointer} onClick={stepper(outer)}>
      <cylinderGeometry args={[7.2, 7.6, 5, 32]} /><meshStandardMaterial color={KNOB} roughness={.5} />
    </mesh>
    <mesh name={name && `${name}_INNER`} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 6.5]} {...pointer} onClick={stepper(inner)}>
      <cylinderGeometry args={[4.2, 4.5, 8, 28]} /><meshStandardMaterial color="#25292c" roughness={.45} />
    </mesh>
  </group>;
}
/** Invisible click target over a drawn button or light. */
function Hit({ at, size, name, onClick, controlId }: { at: [number, number]; size: [number, number]; name?: string; controlId?: string;
  onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  return <mesh name={name} userData={controlId ? { controlId, controlType: 'push' } : undefined} position={[at[0], at[1], 1]} {...pointer}
    onClick={e => { e.stopPropagation(); onClick(e); void playControlSound('push'); }}>
    <boxGeometry args={[size[0], size[1], 2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>;
}
/** Emissive indicator bound to a lamp id (read by the live sequence audit). */
function Lamp({ at, size, id, on, color }: { at: [number, number]; size: [number, number]; id: string; on: boolean; color: string }) {
  return <mesh position={[at[0], at[1], .15]} userData={{ annunciator: id }}>
    <planeGeometry args={size} />
    <meshStandardMaterial color={on ? color : '#1b1f22'} emissive={on ? color : '#000000'} emissiveIntensity={on ? 1.2 : 0} />
  </mesh>;
}
/** Small toggle lever (static unless onStep given). */
function Toggle({ at, up = true, onClick }: { at: [number, number]; up?: boolean; onClick?: () => void }) {
  return <group position={[at[0], at[1], 0]}>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .6]}><cylinderGeometry args={[2.4, 2.6, 1.2, 20]} /><meshStandardMaterial color="#9da2a5" metalness={.6} roughness={.35} /></mesh>
    <mesh position={[0, up ? -2 : 2, 3.5]} rotation={[up ? .45 : -.45, 0, 0]} {...(onClick ? { ...pointer, onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick(); void playControlSound('toggle'); } } : {})}>
      <cylinderGeometry args={[.9, .9, 7, 12]} /><meshStandardMaterial color="#c9ccce" metalness={.7} roughness={.3} />
    </mesh>
  </group>;
}

/** Lit legend lens over the plate, bound to a lamp id for the live audit. */
function LitLegend({ at, size, id, on, color, label, offColor = '#3b3f42' }: {
  at: [number, number]; size: [number, number]; id: string; on: boolean; color: string; label: string; offColor?: string;
}) {
  // size is a new array literal on every render: depend on its numbers, or
  // every store update would rebuild and re-upload this texture.
  const [width, height] = size;
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * 16); canvas.height = Math.round(height * 16);
    const c = canvas.getContext('2d')!;
    c.setTransform(16, 0, 0, 16, 0, 0);
    text(c, label, width / 2, height / 2, Math.min(2.4, height * .32, width / (Math.max(...label.split('\n').map(l => l.length)) * .75)), 'center', '#ffffff');
    const t = new THREE.CanvasTexture(canvas);
    // The module's child group mirrors y; keep the lettering upright.
    t.flipY = false;
    return t;
  }, [label, width, height]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <group position={[at[0], at[1], .12]}>
    <mesh><planeGeometry args={size} /><meshBasicMaterial color="#0b0d0e" /></mesh>
    <mesh position={[0, 0, .05]} userData={{ annunciator: id }}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={texture} emissiveMap={texture} transparent depthWrite={false}
        color={on ? color : offColor} emissive={on ? color : '#000000'} emissiveIntensity={on ? 1.3 : 0} />
    </mesh>
  </group>;
}

/** Push button / guard that holds while pressed and releases anywhere. */
function useHold(id: string) {
  useEffect(() => {
    const release = () => { const s = useAircraftStore.getState(); if (s.overhead.controls[id as keyof typeof s.overhead.controls]) operateControl(s, id, 0); };
    window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('blur', release);
    return () => { window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('blur', release); };
  }, [id]);
}
function HoldHit({ at, size, name, controlId }: { at: [number, number]; size: [number, number]; name: string; controlId: string }) {
  useHold(controlId);
  return <mesh name={name} userData={{ controlId, controlType: 'momentary' }} position={[at[0], at[1], 1]} {...pointer}
    onPointerDown={e => { e.stopPropagation(); if (e.button !== 0) return; operateControl(useAircraftStore.getState(), controlId, 1); void playControlSound('push'); }}>
    <boxGeometry args={[size[0], size[1], 2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>;
}

const controlSetter = (id: string) => (dir: 1 | -1, st: AircraftStore) =>
  operateControl(st, id, nextControlValue(st, id, st.overhead.controls[id as keyof typeof st.overhead.controls], 1, dir < 0));

/** Frequency head shared by VHF COMM, VHF NAV and ADF: active/standby
 * windows, transfer switch and concentric standby tuner. */
function RadioHeadPanel({ title, x, z, unit, format, color = '#ffb347', children, extra }: {
  title: string; x: number; z: number; unit: RadioUnit; format: (v: number) => string; color?: string;
  children?: ReactNode; extra?: (c: Ctx) => void;
}) {
  const radio = RADIOS[unit];
  const on = useAircraftStore(s => overheadOutputs(s).dc);
  const active = useAircraftStore(s => s.overhead.controls[radio.active]);
  const standby = useAircraftStore(s => s.overhead.controls[radio.standby]);
  const sig = useAircraftStore(s => extra ? JSON.stringify([s.overhead.controls.adfMode, s.overhead.controls.adfTone]) : '');
  const tune = (clicks: number): Step => (dir, s) => operateControl(s, radio.standby,
    stepStandby(radio, s.overhead.controls[radio.standby], dir * clicks));
  return <Module name={`PEDESTAL_${title.replaceAll(' ', '_')}`} x={x} z={z} d={60} signature={`${on}${active}${standby}${sig}`} draw={(c, w, h) => {
    plate(c, w, h);
    text(c, 'ACTIVE', 33, 7.5, 2.2); text(c, 'STANDBY', 113, 7.5, 2.2);
    lcd(c, 9, 11, 48, 15, format(active), on, color); lcd(c, 89, 11, 48, 15, format(standby), on, color);
    text(c, 'TFR', 73, 9, 2.2);
    text(c, title, 73, 53, 2.8);
    extra?.(c);
  }}>
    <Toggle at={[73, 19]} />
    <Hit at={[73, 19]} size={[10, 12]} name={`CTRL_radioSwap_${unit}`} controlId={`radioSwap:${unit}`}
      onClick={() => operateControl(useAircraftStore.getState(), `radioSwap:${unit}`, 1)} />
    <Concentric at={[115, 41]} name={`CTRL_${radio.standby}`} outer={tune(RADIO_COARSE_CLICKS[unit])} inner={tune(1)} />
    {children}
  </Module>;
}

function CommPanel({ title, x, z, unit }: { title: string; x: number; z: number; unit: RadioUnit }) {
  return <RadioHeadPanel title={title} x={x} z={z} unit={unit} format={formatComm} color="#7dffb0"
    extra={c => { button(c, 9, 38, 16, 9, 'TEST'); text(c, 'MHz', 106, 52, 1.9); text(c, 'kHz', 124, 52, 1.9); }} />;
}

function NavPanel({ title, x, z, unit }: { title: string; x: number; z: number; unit: RadioUnit }) {
  return <RadioHeadPanel title={title} x={x} z={z} unit={unit} format={formatNav} extra={c => button(c, 9, 38, 16, 9, 'TEST')} />;
}

/** ADF head: ANT / ADF mode and BFO TONE switches; tuning only, no bearing. */
function AdfPanel({ x, z }: { x: number; z: number }) {
  const mode = useAircraftStore(s => s.overhead.controls.adfMode);
  const tone = useAircraftStore(s => s.overhead.controls.adfTone);
  const flip = (id: 'adfMode' | 'adfTone') => () => { const s = useAircraftStore.getState(); operateControl(s, id, s.overhead.controls[id] ? 0 : 1); };
  return <RadioHeadPanel title="ADF" x={x} z={z} unit="adf" format={formatAdf} extra={c => {
    text(c, 'ADF', 22, 32, 1.9); text(c, 'ANT', 22, 49, 1.9);
    text(c, 'TONE', 48, 32, 1.9); text(c, 'OFF', 48, 49, 1.9);
  }}>
    <Toggle at={[22, 40]} up={!!mode} /><Toggle at={[48, 40]} up={!!tone} />
    <Hit at={[22, 40]} size={[10, 12]} name="CTRL_adfMode" controlId="adfMode" onClick={flip('adfMode')} />
    <Hit at={[48, 40]} size={[10, 12]} name="CTRL_adfTone" controlId="adfTone" onClick={flip('adfTone')} />
  </RadioHeadPanel>;
}

const MIC = ['VHF 1', 'VHF 2', 'VHF 3', 'HF 1', 'HF 2', 'FLT', 'SVC', 'PA', 'SAT 1', 'SAT 2'];
const RECEIVERS = ['NAV 1', 'NAV 2', 'ADF 1', 'ADF 2', 'MKR', 'SPKR'];

/** Audio control panel: mic selectors with CALL lights, receiver volume rows.
 * Each seat has its own VHF 1 mic select and speaker; CALL lights show on both. */
function AudioControlPanel({ x, z, seat, title }: { x: number; z: number; seat: 'captain' | 'fo'; title: string }) {
  const s = useAircraftStore();
  const out = overheadOutputs(s);
  const ped = pedestalOutputs(s);
  const calls = callLights(s);
  const fo = seat === 'fo';
  const transmit = fo ? ped.foTransmit : out.radioTransmit, speaker = fo ? ped.foSpeaker : out.speaker;
  const transmitId = fo ? 'foTransmit' : 'radioTransmit', speakerId = fo ? 'foSpeaker' : 'speaker';
  const current = (id: string, st: AircraftStore) => id === 'radioTransmit' ? st.audio.radioTransmitOn
    : id === 'speaker' ? st.audio.speakerOn : !!st.overhead.controls[id as 'foTransmit' | 'foSpeaker'];
  const sig = `${out.dc}${transmit}${speaker}${calls.cabin}${calls.ground}`;
  const pitch = 13.6, x0 = 5;
  return <Module name={`PEDESTAL_${title.replaceAll(' ', '_').replaceAll('/', '')}`} x={x} z={z} d={116} signature={sig} draw={(c, w, h) => {
    plate(c, w, h);
    MIC.forEach((label, i) => button(c, x0 + i * pitch, 6, 12, 13, label, '', out.dc && (label === 'SVC' && calls.cabin || label === 'FLT' && calls.ground)));
    MIC.forEach((label, i) => text(c, label, x0 + 6 + i * pitch, 42, 1.8));
    RECEIVERS.forEach((label, i) => text(c, label, 12 + i * 17, 70, 1.9));
    text(c, 'V   B   R', 115, 54, 2); text(c, 'ALT', 122, 82, 1.8); text(c, 'NORM', 122, 101, 1.8);
    text(c, 'MASK', 30, 84, 1.8); text(c, 'BOOM', 30, 101, 1.8); text(c, 'R/T', 72, 84, 1.8); text(c, 'I/C', 72, 101, 1.8);
    text(c, title, 73, 111, 2.4);
  }}>
    {MIC.map((_, i) => <Knob key={i} at={[x0 + 6 + i * pitch, 32]} r={4} h={5} />)}
    {RECEIVERS.map((_, i) => <Knob key={i} at={[12 + i * 17, 60]} r={4.6} h={5.5} color={i === 5 ? '#2b2f33' : KNOB} />)}
    <Knob at={[115, 64]} r={5} h={6} />
    <Toggle at={[30, 92]} /><Toggle at={[72, 92]} /><Toggle at={[122, 92]} />
    <Lamp at={[x0 + 6, 7.5]} size={[10, 3]} id={transmitId} on={transmit} color="#9bf3ff" />
    <Hit at={[x0 + 6, 12.5]} size={[12, 13]} name={`CTRL_${transmitId}`} controlId={transmitId}
      onClick={() => { const st = useAircraftStore.getState(); operateControl(st, transmitId, current(transmitId, st) ? 0 : 1); }} />
    <Lamp at={[97, 52]} size={[5, 2]} id={speakerId} on={speaker} color="#9bf3ff" />
    <Hit at={[97, 60]} size={[10, 10]} name={`CTRL_${speakerId}`} controlId={speakerId}
      onClick={() => { const st = useAircraftStore.getState(); operateControl(st, speakerId, current(speakerId, st) ? 0 : 1); }} />
    {([['ground', 5], ['cabin', 6]] as const).map(([from, i]) =>
      <Hit key={from} at={[x0 + 6 + i * pitch, 12.5]} size={[12, 13]} name={`CTRL_call_${from}${fo ? '_fo' : ''}`} controlId={`call_${from}`}
        onClick={() => useAircraftStore.getState().acknowledgeCall(from)} />)}
  </Module>;
}

const XPDR_MODES = ['TEST', 'STBY', 'ALT\nRPTG\nOFF', 'XPNDR', 'TA\nONLY', 'TA/RA'];
function AtcPanel({ x, z }: { x: number; z: number }) {
  const s = useAircraftStore();
  const out = overheadOutputs(s);
  const { digits, mode } = s.transponder;
  const code = digits.join('');
  const digit = (n: 1 | 2 | 3 | 4): Step => (dir, st) => {
    const id = `xpdr${n}`;
    operateControl(st, id, nextControlValue(st, id, st.transponder.digits[n - 1], 1, dir < 0));
  };
  return <Module name="PEDESTAL_ATC" x={x} z={z} d={58} signature={`${out.dc}${code}${mode}${out.transponder}`} draw={(c, w, h) => {
    plate(c, w, h);
    lcd(c, 51, 5, 44, 15, code, out.dc, '#ffcf6b');
    text(c, 'ATC FAIL', 24, 9, 1.9); rect(c, 15, 12, 18, 5, '#2b1a12', '#111');
    text(c, 'IDENT', 120, 7, 1.9); button(c, 112, 10, 16, 8, 'ID');
    dial(c, 73, 39, 8, XPDR_MODES, 200, 1.5);
    // Two-position selectors thrown sideways: transponder 1/2 and altitude source 1/2.
    text(c, 'ATC', 24, 55, 1.9); text(c, '1', 17, 48, 1.9); text(c, '2', 31, 48, 1.9);
    text(c, 'ALT SOURCE', 124, 55, 1.7); text(c, '1', 117, 48, 1.9); text(c, '2', 131, 48, 1.9);
    text(c, 'ATC', 73, 54, 2.6);
  }}>
    {([['xpdrAtc', 24], ['xpdrAltSource', 124]] as const).map(([id, u]) =>
      <group key={id} position={[u, 48, 0]} rotation={[0, 0, Math.PI / 2]}>
        <Toggle at={[0, 0]} up={!s.overhead.controls[id]}
          onClick={() => { const st = useAircraftStore.getState(); operateControl(st, id, st.overhead.controls[id] ? 0 : 1); }} />
      </group>)}
    <Lamp at={[100, 12.5]} size={[3, 3]} id="transponder" on={out.transponder} color="#ffcf6b" />
    <Concentric at={[22, 34]} outer={digit(1)} inner={digit(2)} />
    <Concentric at={[124, 34]} outer={digit(3)} inner={digit(4)} />
    <Knob at={[73, 39]} r={5.5} h={7} name="CTRL_xpdrMode" angle={THREE.MathUtils.degToRad(-100 + mode * 40)}
      onStep={(dir, st) => operateControl(st, 'xpdrMode', nextControlValue(st, 'xpdrMode', st.transponder.mode, 1, dir < 0))} />
  </Module>;
}

/** Weather radar control: mode push buttons, antenna tilt and gain. The
 * selections are stored; no radar returns are drawn on the NDs. */
function WeatherRadarPanel({ x, z }: { x: number; z: number }) {
  const s = useAircraftStore();
  const ped = pedestalOutputs(s);
  const { wxrTilt, wxrGain } = s.overhead.controls;
  return <Module name="PEDESTAL_WXR" x={x} z={z} d={58} signature={`${ped.dc}${wxrTilt}`} draw={(c, w, h) => {
    plate(c, w, h);
    text(c, 'TILT', 18, 22, 2); dial(c, 18, 38, 8, ['15 UP', '0', '15 DN'], 160, 1.6);
    text(c, 'GAIN', 128, 22, 2); dial(c, 128, 38, 8, ['MIN', 'CAL', 'MAX'], 160, 1.6);
    if (ped.dc) text(c, `${Math.abs(wxrTilt)}° ${wxrTilt > 0 ? 'UP' : wxrTilt < 0 ? 'DN' : ''}`, 73, 36, 2.2, 'center', '#7dffb0');
    text(c, 'WXR', 73, 52, 2.8);
  }}>
    {WXR_MODES.map((label, i) => <group key={label}>
      <LitLegend at={[44 + i * 19, 11]} size={[16, 10]} id={`wxr_${label}`} on={ped.wxrMode === label} color="#d8f6ff" label={label} />
      <Hit at={[44 + i * 19, 11]} size={[16, 10]} name={`CTRL_wxrMode_${i}`} controlId="wxrMode"
        onClick={() => operateControl(useAircraftStore.getState(), 'wxrMode', i)} />
    </group>)}
    <Knob at={[18, 38]} r={5.5} h={6} name="CTRL_wxrTilt" angle={THREE.MathUtils.degToRad(-wxrTilt / 15 * 80)} onStep={controlSetter('wxrTilt')} />
    <Knob at={[128, 38]} r={5.5} h={6} name="CTRL_wxrGain" angle={THREE.MathUtils.degToRad(-80 + wxrGain * 16)} onStep={controlSetter('wxrGain')} />
  </Module>;
}

/** Cargo fire module: DET SELECT, TEST, FWD/AFT ARM (red warning + white
 * ARMED), guarded DISCH and DETECTOR FAULT. */
function CargoFirePanel({ x, z }: { x: number; z: number }) {
  const s = useAircraftStore();
  const ped = pedestalOutputs(s);
  const { cargoDetFwd, cargoDetAft } = s.overhead.controls;
  const [guardOpen, setGuardOpen] = useState(false);
  const arm = (id: 'cargoArmFwd' | 'cargoArmAft') => () => { const st = useAircraftStore.getState(); operateControl(st, id, st.overhead.controls[id] ? 0 : 1); };
  return <Module name="PEDESTAL_CARGO_FIRE" x={x} z={z} d={64} signature="static" draw={(c, w, h) => {
    plate(c, w, h);
    text(c, 'DET SELECT', 30, 6, 2);
    dial(c, 18, 20, 5, [...CARGO_DET_DETENTS], 120, 1.7); dial(c, 42, 20, 5, [...CARGO_DET_DETENTS], 120, 1.7);
    text(c, 'FWD', 18, 30, 1.8); text(c, 'AFT', 42, 30, 1.8);
    text(c, 'CARGO FIRE', 73, 57, 2.6);
  }}>
    <Knob at={[18, 20]} r={3.4} h={5} name="CTRL_cargoDetFwd" angle={THREE.MathUtils.degToRad(-60 + cargoDetFwd * 60)} onStep={controlSetter('cargoDetFwd')} />
    <Knob at={[42, 20]} r={3.4} h={5} name="CTRL_cargoDetAft" angle={THREE.MathUtils.degToRad(-60 + cargoDetAft * 60)} onStep={controlSetter('cargoDetAft')} />
    <LitLegend at={[70, 11]} size={[16, 10]} id="cargoTest" on={!!s.overhead.controls.cargoFireTest && ped.dc} color="#ffffff" label="TEST" />
    <HoldHit at={[70, 11]} size={[16, 10]} name="CTRL_cargoFireTest" controlId="cargoFireTest" />
    {(['Fwd', 'Aft'] as const).map((zone, i) => <group key={zone}>
      <LitLegend at={[97 + i * 26, 9.5]} size={[22, 7]} id={`cargoWarning${zone}`} on={ped[`cargoWarning${zone}`]} color="#ff3b30" label={zone.toUpperCase()} />
      <LitLegend at={[97 + i * 26, 16]} size={[22, 5]} id={`cargoArmed${zone}`} on={ped[`cargoArmed${zone}`]} color="#ffffff" label="ARMED" />
      <Hit at={[97 + i * 26, 12]} size={[22, 12]} name={`CTRL_cargoArm${zone}`} controlId={`cargoArm${zone}`} onClick={arm(`cargoArm${zone}`)} />
    </group>)}
    <LitLegend at={[70, 31]} size={[16, 10]} id="cargoDetectorFault" on={ped.cargoDetectorFault} color="#ffb000" label={'DETECTOR\nFAULT'} />
    <LitLegend at={[110, 31]} size={[48, 10]} id="cargoDischarged" on={ped.cargoDischarged} color="#ffb000" label="DISCH" />
    {/* Red guard: first click lifts it, a click on the exposed switch discharges and the guard closes. */}
    <group position={[110, 26, 0]} rotation={[guardOpen ? -1.1 : 0, 0, 0]}>
      <mesh name="CTRL_cargoDischargeGuard" position={[0, 5, 3]} {...pointer}
        onClick={e => { e.stopPropagation(); setGuardOpen(!guardOpen); void playControlSound('toggle'); }}>
        <boxGeometry args={[50, 12, 2]} /><meshStandardMaterial color="#b3241f" roughness={.5} transparent opacity={.55} />
      </mesh>
    </group>
    {guardOpen && <Hit at={[110, 31]} size={[48, 10]} name="CTRL_cargoDischarge" controlId="cargoDischarge"
      onClick={() => { operateControl(useAircraftStore.getState(), 'cargoDischarge', 1); setGuardOpen(false); }} />}
  </Module>;
}

/** Aileron trim (two spring-loaded switches moved together) and rudder trim. */
function TrimPanel({ x, z }: { x: number; z: number }) {
  const rudder = useAircraftStore(s => s.overhead.controls.rudderTrim);
  const aileron = useAircraftStore(s => s.overhead.controls.aileronTrim);
  const on = useAircraftStore(s => overheadOutputs(s).dc);
  const aileronStep = (direction: number) => () => {
    const st = useAircraftStore.getState();
    operateControl(st, 'aileronTrim', THREE.MathUtils.clamp(st.overhead.controls.aileronTrim + direction, -10, 10));
  };
  return <Module name="PEDESTAL_TRIM" x={x} z={z} d={64} signature={`${rudder}${aileron}${on}`} draw={(c, w, h) => {
    plate(c, w, h);
    // Rudder trim indicator: units scale with needle.
    rect(c, 58, 4, 80, 14, '#0e1011', '#2a2e31');
    for (let u = -16; u <= 16; u += 2) {
      const px = 98 + u * 2.2; c.strokeStyle = INK; c.lineWidth = .3;
      c.beginPath(); c.moveTo(px, 5); c.lineTo(px, u % 4 === 0 ? 9 : 7.5); c.stroke();
    }
    text(c, 'L    RUDDER    R', 98, 14.5, 1.7);
    if (on) { const px = 98 + rudder * 2.2 * 1.6; c.fillStyle = '#ffffff'; c.fillRect(px - .4, 5, .8, 7); }
    text(c, 'NOSE\nLEFT', 78, 40, 1.8); text(c, 'NOSE\nRIGHT', 118, 40, 1.8);
    text(c, 'RUDDER', 98, 57, 2.4);
    text(c, 'LEFT\nWING\nDOWN', 9, 36, 1.5); text(c, 'RIGHT\nWING\nDOWN', 48, 36, 1.5);
    text(c, 'AILERON', 28, 57, 2.4);
    text(c, `${aileron > 0 ? 'R' : aileron < 0 ? 'L' : ''} ${Math.abs(aileron)}`, 28, 22, 1.8);
  }}>
    <Toggle at={[23, 36]} /><Toggle at={[33, 36]} />
    <Hit at={[23, 36]} size={[8, 14]} name="CTRL_aileronTrimLeft" controlId="aileronTrim" onClick={aileronStep(-1)} />
    <Hit at={[33, 36]} size={[8, 14]} name="CTRL_aileronTrimRight" controlId="aileronTrim" onClick={aileronStep(1)} />
    <Knob at={[98, 38]} r={8} h={8} name="CTRL_rudderTrim" angle={rudder * .08}
      onStep={(dir, st) => operateControl(st, 'rudderTrim', nextControlValue(st, 'rudderTrim', st.overhead.controls.rudderTrim, 1, dir < 0))} />
  </Module>;
}

const PEDESTAL_LIGHTS = [['FLOOD', 'pedFlood'], ['PANEL', 'pedPanel'], ['AFT ELEC', 'aftElecLight']] as const;
/** Pedestal FLOOD (light over the pedestal) and PANEL (lettering backlight)
 * dimmers; AFT ELEC is stored only. */
function LightingPanel({ x, z }: { x: number; z: number }) {
  const c = useAircraftStore(s => s.overhead.controls);
  return <Module name="PEDESTAL_LIGHTING" x={x} z={z} d={64} signature="static" draw={(ctx, w, h) => {
    plate(ctx, w, h);
    PEDESTAL_LIGHTS.forEach(([label], i) => { text(ctx, label, 25 + i * 48, 8, 2); dial(ctx, 25 + i * 48, 28, 8, ['OFF', 'BRT'], 200, 1.6); });
    text(ctx, 'PEDESTAL LIGHTS', 73, 56, 2.4);
  }}>
    {PEDESTAL_LIGHTS.map(([, id], i) => <Knob key={id} at={[25 + i * 48, 28]} r={5.5} h={6} color="#d8d6cc" name={`CTRL_${id}`}
      angle={THREE.MathUtils.degToRad(-100 + c[id] * 20)} onStep={controlSetter(id)} />)}
  </Module>;
}

/** EVAC command (guarded), flashing EVAC light and HORN SHUTOFF. */
function EvacPanel({ x, z }: { x: number; z: number }) {
  const s = useAircraftStore();
  const ped = pedestalOutputs(s);
  const command = !!s.overhead.controls.evacCommand;
  const phase = useFlash(ped.evacLight);
  const toggle = () => { const st = useAircraftStore.getState(); operateControl(st, 'evacCommand', st.overhead.controls.evacCommand ? 0 : 1); };
  return <Module name="PEDESTAL_EVAC" x={x} z={z} d={64} signature="static" draw={(c) => {
    plate(c, COLUMN * 1000, 64);
    text(c, 'COMMAND', 73, 8, 2); text(c, 'OFF      ON', 73, 30, 1.8);
    text(c, 'EVAC', 73, 56, 2.6);
  }}>
    <LitLegend at={[31, 14]} size={[26, 12]} id="evacLight" on={ped.evacLight && phase} color="#ff3b30" label="EVAC" />
    <LitLegend at={[117, 14]} size={[26, 12]} id="evacHornShutoff" on={ped.dc && !!s.overhead.controls.evacHornShutoff} color="#ffffff" label={'HORN\nSHUTOFF'} />
    <Hit at={[117, 14]} size={[26, 12]} name="CTRL_evacHornShutoff" controlId="evacHornShutoff"
      onClick={() => operateControl(useAircraftStore.getState(), 'evacHornShutoff', 1)} />
    <group position={[73, 20, 0]} rotation={[command ? -1.1 : 0, 0, 0]}>
      <mesh name="CTRL_evacCommand" userData={{ controlId: 'evacCommand', controlType: 'guardedSwitch' }} position={[0, 0, 4]} {...pointer}
        onClick={e => { e.stopPropagation(); toggle(); void playControlSound('toggle'); }}>
        <boxGeometry args={[12, 10, 8]} /><meshStandardMaterial color="#b3241f" roughness={.5} transparent opacity={command ? .6 : 1} />
      </mesh>
    </group>
    <Toggle at={[73, 20]} up={command} />
  </Module>;
}

/** Blank cover plate for an unused DZUS position. */
function Blank({ x, z, d }: { x: number; z: number; d: number }) {
  return <Module name="PEDESTAL_BLANK" x={x} z={z} d={d} signature="static" draw={(c, w, h) => plate(c, w, h)} />;
}

/** Flight-deck door lock: UNLKD / AUTO / DENY (DENY springs back to AUTO). */
function DoorLockPanel({ x, z }: { x: number; z: number }) {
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
  return <group name="FLIGHT_DECK_DOOR_PANEL" position={[x, deckY(z) + .005, z]} rotation={FLAT}>
    <mesh><boxGeometry args={[COLUMN - .0015, .0625, .006]} /><meshStandardMaterial color={PLATE} roughness={.75} /></mesh>
    <Legend text="FLIGHT DECK DOOR" position={[0, -.025, .004]} width={.046} />
    <group position={[-.035, -.002, .004]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.011, .011, .004, 24]} /><meshStandardMaterial color="#15191b" /></mesh>
      <group ref={knob} name="CTRL_flightDeckLock" userData={{controlId: 'flightDeckLock', controlType: 'rotary', minimum: 0, maximum: 2}} {...pointer}
        onPointerDown={e => { e.stopPropagation(); if (e.button !== 0) return;
          const s = useAircraftStore.getState();
          // Click steps toward UNLKD; Shift-click holds DENY (spring-loaded back to AUTO).
          operateControl(s, 'flightDeckLock', e.shiftKey ? 2 : s.overhead.controls.flightDeckLock === 0 ? 1 : 0);
          void playControlSound('rotary'); }}>
        <mesh position={[0, .004, .005]}><boxGeometry args={[.006, .018, .008]} /><meshStandardMaterial color="#dad9cd" /></mesh>
      </group>
      {FLIGHT_DECK_LOCK_DETENTS.map((label, i) => <Legend key={label} text={label} width={.013}
        position={[(i - 1) * .025, i === 1 ? .017 : .007, 0]} />)}
    </group>
    <Legend text="LOCK FAIL" position={[.038, .016, .004]} width={.028} warning="DOOR_LOCK_FAIL" lit={lights.lockFail} />
    <Legend text="AUTO UNLK" position={[.038, .002, .004]} width={.028} warning="DOOR_AUTO_UNLK" lit={flash} />
    <Legend text="OPEN" position={[.038, -.012, .004]} width={.02} warning="DOOR_OPEN" lit={lights.open} />
  </group>;
}

/** Parking brake lever and red light on the captain's side of the quadrant. */
function ParkingBrake() {
  const set = useAircraftStore(s => s.overhead.controls.parkingBrake);
  const lit = useAircraftStore(s => overheadOutputs(s).parkingBrake);
  const lever = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (lever.current) lever.current.rotation.x = THREE.MathUtils.damp(lever.current.rotation.x, set ? -.55 : 0, 14, delta);
  });
  // Sits on the quadrant deck, so it rises with the quadrant (QUADRANT_LIFT).
  return <group name="PARKING_BRAKE" position={[.118, .48 + QUADRANT_LIFT, -.492]}>
    <mesh><boxGeometry args={[.03, .012, .04]} /><meshStandardMaterial color="#3a3f43" roughness={.7} /></mesh>
    <group ref={lever} position={[0, .006, .01]} name="CTRL_parkingBrake" userData={{ controlId: 'parkingBrake', controlType: 'lever' }} {...pointer}
      onClick={e => { e.stopPropagation(); const st = useAircraftStore.getState(); operateControl(st, 'parkingBrake', st.overhead.controls.parkingBrake ? 0 : 1); void playControlSound('toggle'); }}>
      <mesh position={[0, .004, -.012]}><boxGeometry args={[.016, .006, .03]} /><meshStandardMaterial color="#202326" roughness={.5} /></mesh>
      <mesh position={[0, .008, -.028]}><boxGeometry args={[.022, .01, .008]} /><meshStandardMaterial color="#e4e2d8" roughness={.5} /></mesh>
    </group>
    <mesh position={[0, .0065, .016]} rotation={[-Math.PI / 2, 0, 0]} userData={{ annunciator: 'parkingBrake' }}>
      <planeGeometry args={[.016, .006]} />
      <meshStandardMaterial color={lit ? '#ff3b30' : '#3a1210'} emissive={lit ? '#ff3b30' : '#000000'} emissiveIntensity={lit ? 1.4 : 0} />
    </mesh>
    <Legend text="PARKING BRAKE" position={[0, .0066, .0255]} width={.03} />
  </group>;
}

/** Housing beneath the module rack. */
function Housing() {
  const length = FORWARD_Z - AFT_Z;
  const slope = Math.atan((dimensions.avionicsAftHeight - dimensions.avionicsForwardHeight) / length);
  const centreZ = (FORWARD_Z + AFT_Z) / 2, height = .38;
  return <group name="AFT_PEDESTAL">
    <mesh position={[0, deckY(centreZ) - height / 2 - .001, centreZ]} rotation={[slope, 0, 0]}>
      <boxGeometry args={[dimensions.avionicsWidth, height, length]} /><meshStandardMaterial color="#2a2f33" roughness={.8} metalness={.1} />
    </mesh>
    {[1, -1].map(side => <mesh key={side} position={[side * (dimensions.avionicsWidth / 2 - .004), deckY(centreZ) + .005, centreZ]} rotation={[slope, 0, 0]}>
      <boxGeometry args={[.008, .012, length]} /><meshStandardMaterial color="#1c2023" roughness={.6} />
    </mesh>)}
  </group>;
}

export function PedestalCabinPanels() {
  return <>
    <Housing />
    <ParkingBrake />
    {/* Row 1 is the engine/APU fire panel (FirePanel). */}
    <CommPanel title="VHF COMM 1" x={COL.capt} z={-.628} unit="com1" />
    <AdfPanel x={COL.centre} z={-.628} />
    <CommPanel title="VHF COMM 2" x={COL.fo} z={-.628} unit="com2" />
    <NavPanel title="NAV 1" x={COL.capt} z={-.690} unit="nav1" />
    <CommPanel title="VHF COMM 3" x={COL.centre} z={-.690} unit="com3" />
    <NavPanel title="NAV 2" x={COL.fo} z={-.690} unit="nav2" />
    <AudioControlPanel title="CAPT AUDIO" x={COL.capt} z={-.781} seat="captain" />
    <WeatherRadarPanel x={COL.centre} z={-.752} />
    <AtcPanel x={COL.centre} z={-.811} />
    <AudioControlPanel title="F/O AUDIO" x={COL.fo} z={-.781} seat="fo" />
    <CargoFirePanel x={COL.capt} z={-.875} />
    <TrimPanel x={COL.centre} z={-.875} />
    <DoorLockPanel x={COL.fo} z={-.875} />
    <LightingPanel x={COL.capt} z={-.941} />
    <EvacPanel x={COL.centre} z={-.941} />
    <Blank x={COL.fo} z={-.941} d={64} />
    {[COL.capt, COL.centre, COL.fo].map(x => <Blank key={x} x={x} z={-1.007} d={64} />)}
  </>;
}
