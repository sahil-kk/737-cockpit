"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { recorderStatus } from '@/simulation/systems/cabinSystems';
import { AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z, AFT_OVERHEAD_ROTATION_X } from './referenceOverheadPlacement';
import { operateControl, nextControlValue } from './controlBinding';
import { playControlSound } from './controlSound';
import { DARK_INK, Faceplate, IvoryKnob, Lamp, PLATE_LIGHT, ToggleLever, detents, hover, line, plate,
  roundRect, screw, text, type Ctx } from './aftPanelKit';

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

/** IRS mode selector detents, degrees clockwise from straight up:
 * OFF, ALIGN, NAV, ATT (the legend positions on the NG mode select unit). */
export const IRS_KNOB_DEG = [-70, -40, 40, 70] as const;
const IRS_KNOB_LABELS = ['OFF', 'ALIGN', 'NAV', 'ATT'] as const;
/** Mode select unit layout (146 x 95 mm, scaled from the NG unit artwork). */
const MSU_KNOB_X = { Left: 33.9, Right: 100.8 } as const;
const MSU_KNOB_Y = 79.5;
const MSU_LIGHT_X = { Left: [25.6, 53], Right: [92.1, 118.2] } as const;

function drawModeSelectUnit(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  screw(c, w / 2, 21.7);
  // Lower knob plate: the lighter grey insert with dark screenprint.
  roundRect(c, 2.4, 58.5, w - 4.8, h - 61, 1.2, PLATE_LIGHT, 'rgba(0,0,0,.45)');
  for (const side of ['Left', 'Right'] as const) {
    detents(c, MSU_KNOB_X[side], MSU_KNOB_Y, 10.4,
      IRS_KNOB_LABELS.map((label, i) => [label, IRS_KNOB_DEG[i]] as [string, number]), 2.6);
    screw(c, MSU_KNOB_X[side] + (side === 'Left' ? -24 : 24), MSU_KNOB_Y, 1.6);
  }
  text(c, 'L', 52.1, 91, 2.6, 'center', DARK_INK);
  text(c, 'IRS', 72.5, 91, 2.6, 'center', DARK_INK);
  text(c, 'R', 92.1, 91, 2.6, 'center', DARK_INK);
}

function ModeSelector({ side }: { side: 'Left' | 'Right' }) {
  const id = side === 'Left' ? 'irsLeft' : 'irsRight';
  const aircraft = useAircraftStore();
  const selected = aircraft.overhead.controls[id];
  const out = overheadOutputs(aircraft);
  const knob = useRef<THREE.Group>(null);
  // ALIGN flashes (2 Hz) when aligned without a valid CDU present position.
  const flashing = side === 'Left' ? out.irsAlignFlashLeft : out.irsAlignFlashRight;
  const phase = useFlash(flashing);
  const align = (side === 'Left' ? out.irsAlignLeft : out.irsAlignRight) && !flashing || flashing && phase;
  // ON DC: the IRS is selected on but running from its DC backup (no AC on its side).
  const onDc = selected > 0 && out.dc && !(side === 'Left' ? out.ac1 : out.ac2);
  useFrame((_, delta) => {
    if (knob.current) knob.current.rotation.z = THREE.MathUtils.damp(knob.current.rotation.z,
      THREE.MathUtils.degToRad(IRS_KNOB_DEG[selected] ?? 0), 16, delta);
  });
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const state = useAircraftStore.getState();
    operateControl(state, id, nextControlValue(state, id, state.overhead.controls[id], 1, event.shiftKey));
    void playControlSound('rotary');
  };
  const [x0, x1] = MSU_LIGHT_X[side];
  return <>
    <Lamp at={[x0, 35.6]} size={[22.6, 10.4]} label="ALIGN" color="white" on={align}
      name={`IRS_ALIGN_LEGEND_${side}`} />
    <Lamp at={[x1, 35.6]} size={[22.6, 10.4]} label="ON DC" color="amber" on={onDc} />
    <Lamp at={[x0, 49.1]} size={[22.6, 10.4]} label="FAULT" color="amber" on={false} />
    <Lamp at={[x1, 49.1]} size={[22.6, 10.4]} label="DC FAIL" color="amber" on={false} />
    <group name={`CTRL_${id}`} position={[MSU_KNOB_X[side], MSU_KNOB_Y, 0]}
      userData={{ controlId: id, controlType: 'rotary', minimum: 0, maximum: 3, step: 1 }} onClick={click} {...hover}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .6]}><cylinderGeometry args={[9.4, 9.6, 1.2, 40]} />
        <meshStandardMaterial color="#1c1f21" roughness={.5} /></mesh>
      <group ref={knob}><IvoryKnob radius={8} gripName={`IRS_GRIP_${side}`} /></group>
    </group>
  </>;
}

/** IRS mode select unit: GPS / ILS / GLS lights, per-IRS ALIGN, ON DC, FAULT,
 * DC FAIL, and the two OFF / ALIGN / NAV / ATT selectors on the lighter plate. */
function ModeSelectUnit() {
  return <Faceplate name="IRS_MODE_SELECT_UNIT" x={-72.5} y={-42} w={145} h={95} draw={drawModeSelectUnit}>
    {(['GPS', 'ILS', 'GLS'] as const).map((label, i) =>
      <Lamp key={label} at={[32.6 + i * 27.1, 9.8]} size={[21.7, 9.6]} label={label} color="amber" on={false} />)}
    <ModeSelector side="Left" /><ModeSelector side="Right" />
  </Faceplate>;
}

function drawDisplayUnit(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  // Data window: left and right readouts with N/S and E/W sign cells.
  roundRect(c, 10, 8, w - 20, 17, 1, '#0b0d0e', '#2b2f32');
  for (const x of [13, 75]) { roundRect(c, x, 11, 7, 11, .6, '#121516'); roundRect(c, x + 8, 11, 49, 11, .6, '#121516'); }
  text(c, 'DSPL SEL', 24, 31.5, 2.3);
  detents(c, 24, 50, 8.6, [['TEST', -100], ['TK/GS', -50], ['PPOS', 0], ['WIND', 50], ['HDG/STS', 100]], 2, '#eceee9');
  text(c, 'SYS DSPL', 56, 31.5, 2.3);
  text(c, 'L', 51.5, 50, 2.5); text(c, 'R', 60.5, 50, 2.5);
  text(c, 'BRT', 56, 66.5, 2);
  // Keypad: 1 2(N) 3 / 4(W) 5 6(E) / 7 8(S) 9 / ENT 0 CLR.
  const keys = [['1', '2\nN', '3'], ['4\nW', '5', '6\nE'], ['7', '8\nS', '9'], ['ENT', '0', 'CLR']];
  keys.forEach((row, r) => row.forEach((k, col) => {
    const x = 78 + col * 19.5, y = 30 + r * 11.6;
    roundRect(c, x, y, 16, 9.4, 1, '#26292c', '#121415');
    text(c, k, x + 8, y + 4.9, k.length > 2 && !k.includes('\n') ? 2.1 : k.includes('\n') ? 1.9 : 2.5);
  }));
}

/** IRS display unit (ISDU): data window, DSPL SEL, SYS DSPL L/R, brightness and
 * keypad. Present-position entry is done on the CDU here, so it is not live. */
function DisplayUnit() {
  return <Faceplate name="IRS_DISPLAY_UNIT" x={-72.5} y={50} w={145} h={79} draw={drawDisplayUnit}>
    <group position={[24, 50, 0]} rotation={[0, 0, 0]}><IvoryKnob radius={6} /></group>
    <group position={[56, 50, 0]} rotation={[0, 0, Math.PI / 2]}><ToggleLever up={false} /></group>
    <group position={[56, 59, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 2.5]}><cylinderGeometry args={[3, 3.2, 5, 24]} />
        <meshStandardMaterial color="#1d2022" roughness={.45} /></mesh></group>
  </Faceplate>;
}

function drawRecorderModule(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  text(c, 'FLIGHT\nRECORDER', 34, 11.5, 2.5);
  text(c, 'TEST', 50, 39, 2.4); text(c, 'NORMAL', 52.5, 55, 2.4);
  line(c, 71, 8, 71, h - 8, '#eceee9', .5);
  text(c, 'MACH AIRSPEED\nWARNING', 108, 11, 2.3);
  text(c, 'STALL WARNING', 108, 41, 2.3);
  for (const y of [27, 55]) for (const [x, label] of [[95, '1'], [121, '2']] as const) {
    c.fillStyle = '#17191b'; c.beginPath(); c.arc(x, y, 4.6, 0, Math.PI * 2); c.fill();
    text(c, 'TEST', x, y - 8.4, 1.9); text(c, label, x + 7.6, y, 2.2);
  }
}

/** Flight recorder TEST / NORMAL with its OFF light, and the Mach / stall
 * warning test buttons (not modelled: they do not sound the warnings). */
function RecorderModule() {
  const aircraft = useAircraftStore();
  const test = aircraft.overhead.controls.flightRecorderTest;
  const off = recorderStatus(aircraft).flightRecorderOff;
  return <Faceplate name="FLIGHT_RECORDER_MODULE" x={72.5} y={55} w={145} h={69} draw={drawRecorderModule}>
    <Lamp at={[34, 27]} size={[17, 8.6]} label="OFF" color="amber" on={off} />
    <group name="CTRL_flightRecorderTest" position={[34, 47, 0]}
      userData={{ controlId: 'flightRecorderTest', controlType: 'toggle' }} {...hover}
      onClick={e => { e.stopPropagation(); const st = useAircraftStore.getState();
        operateControl(st, 'flightRecorderTest', st.overhead.controls.flightRecorderTest ? 0 : 1); void playControlSound('toggle'); }}>
      <ToggleLever up={!!test} />
    </group>
    {[27, 55].flatMap(y => [95, 121].map(x => <mesh key={`${x}-${y}`} position={[x, y, 1.6]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[3.6, 3.8, 3.2, 24]} /><meshStandardMaterial color="#202325" roughness={.45} /></mesh>))}
  </Faceplate>;
}

/** Captain-side aft overhead: IRS display unit over the mode select unit, and
 * the flight recorder / warning test module over a blank DZUS plate. */
export function AftOverhead() {
  return <group name="AFT_IRS_PANEL" position={[.16, AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z]}
    rotation={[AFT_OVERHEAD_ROTATION_X, 0, Math.PI]}>
    <mesh><boxGeometry args={[.29, .18, .008]} /><meshStandardMaterial color="#1a1d1f" roughness={.85} /></mesh>
    <group position={[0, 0, .004]}>
      <DisplayUnit />
      <ModeSelectUnit />
      <RecorderModule />
      <Faceplate name="AFT_BLANK_PLATE" x={72.5} y={-35} w={145} h={109} draw={(c, w, h) => plate(c, w, h)} />
    </group>
  </group>;
}
