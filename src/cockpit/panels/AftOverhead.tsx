"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { recorderStatus } from '@/simulation/systems/cabinSystems';
import { leDeviceLights } from '@/simulation/systems/leDevices';
import { AFT_OVERHEAD_LENGTH, AFT_OVERHEAD_WIDTH, AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z, AFT_OVERHEAD_ROTATION_X } from './referenceOverheadPlacement';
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
  return <Faceplate name="IRS_MODE_SELECT_UNIT" x={-77.5} y={52} w={145} h={95} draw={drawModeSelectUnit}>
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
  return <Faceplate name="IRS_DISPLAY_UNIT" x={-77.5} y={140.5} w={145} h={79} draw={drawDisplayUnit}>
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
  return <Faceplate name="FLIGHT_RECORDER_MODULE" x={77.5} y={145.5} w={145} h={69} draw={drawRecorderModule}>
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

/** LE DEVICES annunciator: a planform with, per wing, the slats (TRANSIT /
 * EXT / FULL EXT) outboard and the Krueger flaps (TRANSIT / FULL EXT) inboard. */
const LE_COLUMNS = [...[1, 2, 3, 4].map(n => ({ kind: 'slat' as const, n })), { kind: 'flap' as const, n: 1 }, { kind: 'flap' as const, n: 2 },
  { kind: 'flap' as const, n: 3 }, { kind: 'flap' as const, n: 4 }, ...[5, 6, 7, 8].map(n => ({ kind: 'slat' as const, n }))];
const leX = (i: number) => 9 + i * 11.4 + (i >= 6 ? 4 : 0);
const leTop = (i: number) => 36 + Math.abs(i - 5.5) * 2.2;
const LE_LAMP: [number, number] = [10, 4.4];

function drawLeDevices(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  text(c, 'LE DEVICES', w / 2, 8, 2.8, 'center', undefined, 600);
  // Fuselage and swept leading edges behind the lamp columns.
  c.strokeStyle = '#eceee9'; c.lineWidth = .5; c.beginPath(); c.roundRect(w / 2 - 3.2, 13, 6.4, h - 30, 3.2); c.stroke();
  for (const side of [-1, 1]) {
    line(c, w / 2 + side * 3.4, 22, w / 2 + side * 70, 22 + 5.5 * 2.2, '#eceee9', .5);
  }
  LE_COLUMNS.forEach((col, i) => {
    const x = leX(i), top = leTop(i);
    text(c, String(col.n), x, top - 4.5, 2.1);
    const rows = col.kind === 'slat' ? 3 : 2;
    c.fillStyle = '#1c1f21'; c.fillRect(x - 6, top - 1, 12, rows * 5.6 + 1.4);
  });
  text(c, 'SLATS', 27, h - 10, 2.2); text(c, 'FLAPS', w / 2, h - 10, 2.2); text(c, 'SLATS', w - 27, h - 10, 2.2);
  for (const sx of [1, -1]) line(c, sx > 0 ? 6 : w - 50, h - 15, sx > 0 ? 50 : w - 6, h - 15, '#eceee9', .4);
  line(c, 51, h - 15, w - 51, h - 15, '#eceee9', .4);
}

function LeDevicesPanel() {
  const lights = leDeviceLights(useAircraftStore());
  return <Faceplate name="LE_DEVICES_PANEL" x={77.5} y={-15} w={145} h={110} draw={drawLeDevices}>
    {LE_COLUMNS.map((col, i) => {
      const light = col.kind === 'slat' ? lights.slats[col.n - 1] : lights.flaps[col.n - 1];
      const x = leX(i), top = leTop(i) + LE_LAMP[1] / 2;
      const rows: [string, 'amber' | 'green', boolean][] = col.kind === 'slat'
        ? [['TRANSIT', 'amber', light.transit], ['EXT', 'green', light.extended], ['FULL EXT', 'green', light.fullExtended]]
        : [['TRANSIT', 'amber', light.transit], ['FULL EXT', 'green', light.fullExtended]];
      return rows.map(([label, color, on], r) => <Lamp key={`${i}-${r}`} name={`LE_${col.kind.toUpperCase()}_${col.n}_${label.replace(' ', '_')}`}
        at={[x, top + r * 5.6]} size={LE_LAMP} label={label} color={color} on={on} />);
    })}
  </Faceplate>;
}

/** The aft overhead tray behind the modules: panel-grey DZUS rails between
 * and around the columns, like the forward overhead's frame. */
export function AftOverheadTray() {
  return <group name="AFT_OVERHEAD_TRAY" position={[0, AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z]}
    rotation={[AFT_OVERHEAD_ROTATION_X, 0, Math.PI]}>
    <mesh><boxGeometry args={[AFT_OVERHEAD_WIDTH, AFT_OVERHEAD_LENGTH, .008]} />
      <meshStandardMaterial color="#3b4043" roughness={.8} /></mesh>
  </group>;
}

function drawEnginePanel(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  text(c, 'ENGINE', w / 2, 8, 2.8, 'center', undefined, 600);
  line(c, w / 2, 14, w / 2, h - 8, '#eceee9', .5);
  for (const [x, n] of [[w * .25, '1'], [w * .75, '2']] as const) {
    text(c, n, x, 17, 2.6);
    text(c, 'EEC', x, 64, 2.4);
    text(c, 'ALTERNATE ACTION', x, 82, 1.7);
  }
}

/** ENGINE panel (NG aft overhead): per engine, REVERSER and ENGINE CONTROL
 * lights over the EEC alternate-action switch (ON = normal mode, ALTN lit
 * amber in alternate). EEC modes and reverser/control faults are not modelled
 * beyond the switch and its legends. */
function EnginePanel() {
  const aircraft = useAircraftStore();
  const out = overheadOutputs(aircraft);
  const c = aircraft.overhead.controls;
  return <Faceplate name="ENGINE_PANEL" x={-77.5} y={-41} w={145} h={89} draw={drawEnginePanel}>
    {([[36.25, 'eec1'], [108.75, 'eec2']] as const).map(([x, id]) => <group key={id}>
      <Lamp at={[x, 27]} size={[24, 8]} label="REVERSER" color="amber" on={false} />
      <Lamp at={[x, 38]} size={[24, 9]} label={'ENGINE\nCONTROL'} color="amber" on={false} />
      <group name={`CTRL_${id}`} position={[x, 54, 0]} userData={{ controlId: id, controlType: 'button' }} {...hover}
        onClick={e => { e.stopPropagation(); const st = useAircraftStore.getState();
          operateControl(st, id, st.overhead.controls[id] ? 0 : 1); void playControlSound('toggle'); }}>
        <Lamp at={[0, -2.6]} size={[16, 5.2]} label="ON" color="green" on={out.dc && !!c[id]} />
        <Lamp at={[0, 2.6]} size={[16, 5.2]} label="ALTN" color="amber" on={out.dc && !c[id]} />
      </group>
    </group>)}
  </Faceplate>;
}

function drawInterphonePanel(c: Ctx, w: number, h: number) {
  plate(c, w, h);
  text(c, 'SERVICE\nINTERPHONE', 36, 13, 2.4);
  text(c, 'ON', 52, 30, 2.3, 'left'); text(c, 'OFF', 52, 52, 2.3, 'left');
  line(c, 72, 8, 72, h - 8, '#eceee9', .5);
  text(c, 'PSEU', 108, 13, 2.4);
}

/** SERVICE INTERPHONE switch and the PSEU light (proximity switch electronics
 * unit fault; not modelled, so it stays dark). */
function InterphonePanel() {
  const on = useAircraftStore(s => s.overhead.controls.serviceInterphone);
  return <Faceplate name="SERVICE_INTERPHONE_PANEL" x={77.5} y={75.5} w={145} h={69} draw={drawInterphonePanel}>
    <group name="CTRL_serviceInterphone" position={[36, 41, 0]} userData={{ controlId: 'serviceInterphone', controlType: 'toggle' }} {...hover}
      onClick={e => { e.stopPropagation(); const st = useAircraftStore.getState();
        operateControl(st, 'serviceInterphone', st.overhead.controls.serviceInterphone ? 0 : 1); void playControlSound('toggle'); }}>
      <ToggleLever up={!!on} />
    </group>
    <Lamp at={[108, 34]} size={[22, 10]} label="PSEU" color="amber" on={false} />
  </Faceplate>;
}

/** Captain-side aft overhead, aft to forward: IRS display unit over the mode
 * select unit (outboard); flight recorder / warning test module, LE DEVICES
 * annunciator and blank DZUS plates (inboard). */
export function AftOverhead() {
  return <group name="AFT_IRS_PANEL" position={[.155, AFT_OVERHEAD_POSITION_Y, AFT_OVERHEAD_POSITION_Z]}
    rotation={[AFT_OVERHEAD_ROTATION_X, 0, Math.PI]}>
    <group position={[0, 0, .004]}>
      <DisplayUnit />
      <ModeSelectUnit />
      <EnginePanel />
      <Faceplate name="AFT_BLANK_PLATE" x={-77.5} y={-133} w={145} h={93} draw={(c, w, h) => plate(c, w, h)} />
      <RecorderModule />
      <InterphonePanel />
      <LeDevicesPanel />
      <Faceplate name="AFT_BLANK_PLATE" x={77.5} y={-125} w={145} h={108} draw={(c, w, h) => plate(c, w, h)} />
    </group>
  </group>;
}
