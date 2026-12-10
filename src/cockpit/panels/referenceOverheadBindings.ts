import * as THREE from 'three';
import type { AircraftState } from '@/simulation/AircraftState';
import { DOOR_IDS } from '@/simulation/AircraftState';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { electricalPower, aircraftElectricalState } from '@/simulation/systems/electrical';
import { doorLights, recorderStatus } from '@/simulation/systems/cabinSystems';

const TOGGLE = THREE.MathUtils.degToRad(15.5);
const deg = THREE.MathUtils.degToRad;
const spread = (count: number, half: number) =>
  Array.from({ length: count }, (_, i) => deg(-half + (2 * half * i) / (count - 1)));

/** Reference-overhead hardware that was authored as inert geometry and is now
 * bound to modeled systems at load time. Node names come from
 * build_reference_overhead.py; the GLB itself is unchanged. */
const TOGGLES: Record<string, { id: string; detents?: number[] }> = {
  CAB_UTIL: { id: 'cabUtil' }, IFE_PASS: { id: 'ifePass' },
  WINDOW_HEAT_2: { id: 'windowHeat3' }, WINDOW_HEAT_3: { id: 'windowHeat4' },
  PROBE_HEAT_FO: { id: 'probeHeat2' }, RECIRC_0: { id: 'recircFanL' }, RECIRC_1: { id: 'recircFanR' },
  ALTERNATE_FLAPS_LEVER: { id: 'altFlapsPosition', detents: [-TOGGLE, 0, TOGGLE] },
};
const ROCKERS: Record<string, { id: string; detents: number[] }> = {
  SPOILER_A: { id: 'spoilerA', detents: [0, TOGGLE] }, SPOILER_B: { id: 'spoilerB', detents: [0, TOGGLE] },
  // Red guards: raised (value 1) exposes the switch beneath.
  ALTERNATE_FLAPS: { id: 'altFlapsArm', detents: [0, -1.1] },
  GEN_DISCONNECT_1: { id: 'driveGuard1', detents: [0, -1.1] },
  GEN_DISCONNECT_2: { id: 'driveGuard2', detents: [0, -1.1] },
};
/** The guarded IDG disconnect switch sits in the recess beneath each red guard. */
const RECESSES: Record<string, string> = { GEN_DISCONNECT_1: 'DRIVE_DISCONNECT_1', GEN_DISCONNECT_2: 'DRIVE_DISCONNECT_2' };
const PUSHES: Record<string, string> = {
  ATTEND_CALL: 'attendCall', GROUND_CALL: 'groundCall', PROBE_TAT_TEST: 'tatTest',
};
/** Electrical meter selector detents follow the authored label ring (-130° + n·43.3°). */
const METER_DETENTS = Array.from({ length: 7 }, (_, i) => deg(130 - i * 43.333));
const SELECTORS: Record<string, { id: string; detents?: number[]; range?: [number, number] }> = {
  GEN_1: { id: 'dcMeter', detents: METER_DETENTS }, GEN_2: { id: 'acMeter', detents: METER_DETENTS },
  DISPLAYS: { id: 'displaysSource', detents: spread(3, 45) },
  ELEC_WIPER: { id: 'wiperLeft', detents: spread(4, 60) }, RIGHT_WIPER: { id: 'wiperRight', detents: spread(4, 60) },
  AIR_TEMP_SEL: { id: 'airTempSource', detents: spread(5, 80) },
  CIRCUIT_BRIGHT: { id: 'circuitBreakerLight', detents: spread(2, 60) },
  CAB_ZONE_0: { id: 'cabZoneCont', range: [18, 30] }, CAB_ZONE_1: { id: 'cabZoneAft', range: [18, 30] },
};
/** Lamp id → [placard name, colour]. Amber placards light their stencil; others the lens. */
const LAMPS: [string, string, 'amber' | 'blue' | 'green'][] = [
  ...DOOR_IDS.map((door, i) => [`DOOR_${door}`, `DOOR_WARNING_${i}`, 'amber'] as [string, string, 'amber']),
  ['DRIVE_1', 'DRIVE_1', 'amber'], ['DRIVE_2', 'DRIVE_2', 'amber'],
  ['SOURCE_OFF_1', 'SOURCE_OFF_1', 'amber'], ['SOURCE_OFF_2', 'SOURCE_OFF_2', 'amber'],
  ['TR_UNIT', 'ELECTRICAL_1', 'amber'], ['ELEC', 'ELECTRICAL_2', 'amber'],
  ['APU_LOW_OIL', 'APU_STATUS_1', 'amber'], ['APU_FAULT', 'APU_STATUS_2', 'amber'],
  ...[0, 1, 2, 3].map(i => [`WINDOW_OVERHEAT_${i}`, `WINDOW_OVERHEAT_${i}`, 'amber'] as [string, string, 'amber']),
  ...(['L', 'R'] as const).flatMap(side => [0, 1, 2, 3].map(i =>
    [`PROBE_${side}_${i}`, `PROBE_WARNING_${side}_${i}`, 'amber'] as [string, string, 'amber'])),
  ['DUAL_BLEED', 'DUAL_BLEED', 'amber'], ['RAM_DOOR_L', 'RAM_DOOR_L', 'blue'], ['RAM_DOOR_R', 'RAM_DOOR_R', 'blue'],
  ['WING_VALVE_L', 'WING_ANTI_ICE_PNEUMATIC_L', 'blue'], ['WING_VALVE_R', 'WING_ANTI_ICE_PNEUMATIC_R', 'blue'],
  ['COOLING_SUPPLY_OFF', 'COOLING_SUPPLY_OFF', 'blue'], ['COOLING_EXHAUST_OFF', 'COOLING_EXHAUST_OFF', 'blue'],
  ['GRD_POWER_AVAILABLE', 'GRD_POWER_AVAILABLE', 'blue'],
];

export function bindReferenceHardware(root: THREE.Object3D) {
  const find = (name: string) => root.getObjectByName(name);
  for (const [name, { id, detents }] of Object.entries(TOGGLES)) {
    const node = find('STATIC_TOGGLE_' + name);
    if (node) Object.assign(node.userData, { controlId: id, controlType: 'toggle', detentAngles: detents ?? [-TOGGLE, TOGGLE],
      ...(detents ? { minimum: 0, maximum: detents.length - 1, step: 1 } : {}) });
  }
  // Both APU GEN switches are spring-loaded to neutral like GEN 1/2: ON
  // connects the APU generator to that switch's transfer bus, OFF disconnects
  // it, and the bus state is shown by the APU GEN OFF BUS / SOURCE OFF lights.
  for (const [name, id] of [['CTRL_APU_GENERATOR', 'APU_GENERATOR'], ['STATIC_TOGGLE_APU_2_BUS', 'APU_GENERATOR_2']] as const) {
    const node = find(name);
    if (!node) continue;
    delete node.userData.detentAngles; delete node.userData.detentLabels;
    Object.assign(node.userData, { controlId: id, controlType: 'generatorCommand',
      commandAngles: [-TOGGLE, 0, TOGGLE], commandLabels: ['OFF', 'NEUTRAL', 'ON'] });
  }
  for (const [name, { id, detents }] of Object.entries(ROCKERS)) {
    const node = find('STATIC_ROCKER_' + name);
    if (!node) continue;
    // The thin edge highlight is a sibling; carry it with the rocker.
    const edge = find('STATIC_ROCKER_EDGE_' + name);
    if (edge) node.attach(edge);
    Object.assign(node.userData, { controlId: id, controlType: detents[1] < 0 ? 'guard' : 'rocker', detentAngles: detents });
    const recess = RECESSES[name] && find('STATIC_RECESS_' + name);
    if (recess) Object.assign(recess.userData, { controlId: RECESSES[name], controlType: 'momentaryCommand' });
  }
  for (const [name, id] of Object.entries(PUSHES)) {
    const cap = find('STATIC_PUSH_CAP_' + name);
    if (cap) Object.assign(cap.userData, { controlId: id, controlType: 'momentary', baseZ: cap.position.z });
  }
  // Window-heat PWR TEST: spring-loaded toggle held toward the lower legend.
  const windowTest = find('STATIC_TOGGLE_WINDOW_FWD_TEST');
  if (windowTest) Object.assign(windowTest.userData, { controlId: 'windowOverheatTest', controlType: 'momentary',
    momentaryTilt: TOGGLE, baseRotation: windowTest.rotation.x });
  for (const [name, id] of [['RECORDER_TEST_LENS', 'cvrTest'], ['RECORDER_ERASE_LENS', 'cvrErase']] as const) {
    const lens = find(name);
    if (lens) Object.assign(lens.userData, { controlId: id, controlType: 'momentary', baseZ: lens.position.z });
  }
  const testLens = find('RECORDER_TEST_LENS');
  if (testLens) Object.assign(testLens.userData, { annunciator: 'CVR_TEST', annunciatorColor: 'green' });
  for (const [name, { id, detents, range }] of Object.entries(SELECTORS)) {
    const grip = find('STATIC_SELECTOR_GRIP_' + name), index = find('STATIC_SELECTOR_INDEX_' + name);
    if (!grip) continue;
    if (index) grip.attach(index);
    Object.assign(grip.userData, detents
      ? { controlId: id, controlType: 'selectorPaddle', detentAngles: detents, minimum: 0, maximum: detents.length - 1, step: 1,
          baseRotation: grip.rotation.z }
      : { controlId: id, controlType: 'rotary', minimum: range![0], maximum: range![1], step: 1 });
  }
  const navPivot = find('STATIC_NAV_PIVOT_CONTROL_PANEL');
  if (navPivot) {
    navPivot.userData.baseX = navPivot.position.x;
    Object.assign(navPivot.userData, { controlId: 'controlPanelSource', controlType: 'stripHorizontal',
      detentAngles: [-.55, 0, .55], minimum: 0, maximum: 2, step: 1 });
  }
  for (const [lamp, placard, colour] of LAMPS) {
    const lens = find('STATIC_LENS_' + placard);
    if (lens) Object.assign(lens.userData, { annunciator: lamp, annunciatorColor: colour === 'blue' ? undefined : colour });
    if (colour !== 'amber') continue;
    const text = find('STATIC_TEXT_' + placard);
    if (text) text.userData.annunciatorText = lamp;
    for (let k = 0; k < 4; k++) {
      const border = find(`STATIC_BORDER_${placard}_${k}`);
      if (border) border.userData.annunciatorText = lamp;
    }
  }
  const windowOn = [0, 1, 2, 3].map(i => find('WINDOW_ON_LENS_' + i));
  windowOn.forEach((lens, i) => lens && Object.assign(lens.userData, { annunciator: `WINDOW_ON_${i}`, annunciatorColor: 'green' }));
}

/** Lamp states for the newly bound reference annunciators. */
export function referenceLamps(aircraft: AircraftState): Record<string, boolean> {
  const out = overheadOutputs(aircraft);
  const e = aircraftElectricalState(aircraft);
  const power = electricalPower(e);
  const c = aircraft.overhead.controls;
  const dc = out.dc;
  const doors = doorLights(aircraft);
  const windowTest = dc && !!c.windowOverheatTest;
  const windowHeat = [c.windowHeat3 && out.ac1, c.windowHeat1 && out.ac1, c.windowHeat2 && out.ac2, c.windowHeat4 && out.ac2];
  const apuAir = e.apuPhase === 'running' && !!c.apuBleed && !c.fireApu;
  return {
    ...Object.fromEntries(DOOR_IDS.map(door => [`DOOR_${door}`, doors[door]])),
    // DRIVE: IDG low oil pressure (engine not running or drive disconnected).
    DRIVE_1: dc && (!e.engineGeneratorAvailable[0] || e.engineDriveDisconnected[0]),
    DRIVE_2: dc && (!e.engineGeneratorAvailable[1] || e.engineDriveDisconnected[1]),
    // SOURCE OFF: the transfer bus is not on a source selected for it.
    SOURCE_OFF_1: dc && (power.transferSources[0] === null || power.transferSources[0] === 'GEN2'),
    SOURCE_OFF_2: dc && (power.transferSources[1] === null || power.transferSources[1] === 'GEN1'),
    TR_UNIT: dc && power.ac && !power.tr.every(Boolean),
    ELEC: dc && power.ac && (!power.dcBus1 || !power.dcBus2),
    APU_LOW_OIL: dc && e.apuPhase === 'starting',
    APU_FAULT: dc && e.apuFault,
    ...Object.fromEntries([0, 1, 2, 3].map(i => [`WINDOW_OVERHEAT_${i}`, windowTest])),
    ...Object.fromEntries([0, 1, 2, 3].map(i => [`WINDOW_ON_${i}`, !windowTest && !!windowHeat[i]])),
    ...Object.fromEntries([0, 1, 2, 3].map(i => [`PROBE_L_${i}`, dc && !(out.ac && c.probeHeat)])),
    ...Object.fromEntries([0, 1, 2, 3].map(i => [`PROBE_R_${i}`, dc && !(out.ac && c.probeHeat2)])),
    DUAL_BLEED: dc && apuAir && (!!c.bleed1 && out.engine1 || !!c.bleed2 && out.engine2),
    // On the ground the ram-air inlet doors stay fully open.
    RAM_DOOR_L: dc, RAM_DOOR_R: dc,
    WING_VALVE_L: out.wingIce, WING_VALVE_R: out.wingIce,
    COOLING_SUPPLY_OFF: dc && !power.ac1, COOLING_EXHAUST_OFF: dc && !power.ac2,
    // Powered by the ground cart itself: lit whenever external power is plugged in.
    GRD_POWER_AVAILABLE: aircraft.electrical.groundPowerAvailable,
    CVR_TEST: recorderStatus(aircraft).cvrTestLight,
  };
}
