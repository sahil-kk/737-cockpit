import type { AircraftState } from '../AircraftState';
import { aircraftElectricalState, electricalPower } from './electrical';
import { engineFeedTank } from './fuel';
import { radioRanges } from './radios';
import { transponderReplying } from './transponder';

export const OVERHEAD_DEFAULTS = {
  hydEng1: 0, hydEng2: 0, hydElec1: 0, hydElec2: 0,
  bleed1: 0, bleed2: 0, apuBleed: 0, isolation: 1, pack1: 0, pack2: 0,
  cabinTemp: 22, trimAir: 0, cabinAltitude: 0, landingAltitude: 0, outflow: 50,
  pressMode: 0, engineIce1: 0, engineIce2: 0, wingIce: 0,
  windowHeat1: 0, windowHeat2: 0, probeHeat: 0,
  landingLights: 0, taxiLight: 0, navigationLights: 0, strobe: 0, logoLight: 0,
  start1: 0, start2: 0, fuel1: 0, fuel2: 0,
  runwayTurnoffLeft: 0, runwayTurnoffRight: 0, taxiMode: 0,
  positionLightMode: 0, ignitionSelector: 1, apuSelector: 0,
  flightControlA: 1, flightControlB: 1, yawDamper: 0,
  // Crew oxygen shutoff valve at the bottle: normally open (no panel switch on the NG).
  oxygen: 1, passengerOxygen: 0, irsLeft: 0, irsRight: 0,
  fire1: 0, fire2: 0, fireApu: 0, fireTest: 0,
  selectedSpeed: 250, selectedHeading: 0, selectedAltitude: 10000, verticalSpeed: 0,
  courseLeft: 0, courseRight: 0,
  autopilot: 0, autothrottle: 0, flightDirector: 0, flightDirectorFo: 0,
  baroLeft: 1013, baroRight: 1013, baroStandby: 1013, rangeLeft: 40, rangeRight: 40,
  comActive: 118000, comStandby: 121500, navActive: 11000, navStandby: 11390,
  radioTransmit: 0, speaker: 0,
  xpdr1: 1, xpdr2: 2, xpdr3: 0, xpdr4: 0, xpdrMode: 1,
  // ATC 1/2 transponder select and ALT SOURCE 1/2 (air data source): 0 = 1, 1 = 2.
  xpdrAtc: 0, xpdrAltSource: 0,
  parkingBrake: 1, rudderTrim: 0, aileronTrim: 0, stabilizerTrim: 5,
  recircFanL: 0, recircFanR: 0, trimAirSwitch: 0,
  windowHeat3: 0, windowHeat4: 0,
  emerExitLights: 0, noSmoking: 0, fastenBelts: 0,
  positionLights: 0, antiCollision: 0, wingLight: 0, wheelWellLight: 0,
  domeWhite: 0, crossfeed: 0, engineStart: 0,
  vhfNav: 1, irsSource: 1, fmcSource: 1, fmc: 0, ovhtTest: 0,
  landingLightL: 0, landingLightR: 0, apuLight: 0,
  equipSupply: 0, equipExhaust: 0,
  hdgSel: 0, levelChange: 0, lnav: 0, vnav: 0, altHld: 0, vorLoc: 0, app: 0, vs: 0,
  // MCP bank-angle limit selector (outer ring of HDG knob): 10-30 degrees in 5s.
  bankLimit: 25,
  n1: 0, speed: 0, cmdB: 0, cwsA: 0, cwsB: 0,
  reverse1: 0, reverse2: 0, trimMainCutout: 0, trimAutopilotCutout: 0, electricTrim: 0,
  passengerOxygenGuard: 0,
  // Electrical meter selectors, galley/IFE load switches and guarded IDG disconnects.
  dcMeter: 2, acMeter: 3, cabUtil: 1, ifePass: 1, driveGuard1: 0, driveGuard2: 0,
  probeHeat2: 0,
  // Fire detection: OVHT DET selectors A / NORMAL / B, test (1 OVHT/FIRE, 2 FAULT/INOP),
  // bell cutout, handle override and extinguisher squib test (1 / 2).
  ovhtDet1: 1, ovhtDet2: 1, fireBellCutout: 0, fireOverride: 0, extTest: 0,
  // Recorders and calls.
  cvrTest: 0, cvrErase: 0, flightRecorderTest: 0, attendCall: 0, groundCall: 0,
  // Flight-deck door lock selector UNLKD / AUTO / DENY.
  flightDeckLock: 1,
  // Other overhead selections that have no downstream model beyond annunciation.
  wiperLeft: 0, wiperRight: 0, displaysSource: 1, circuitBreakerLight: 0,
  airTempSource: 0, cabZoneCont: 22, cabZoneAft: 22, controlPanelSource: 1,
  spoilerA: 1, spoilerB: 1, altFlapsArm: 0, altFlapsPosition: 1,
  windowOverheatTest: 0, tatTest: 0,
  // Aft pedestal: VHF COMM 2/3, NAV 2 and ADF heads (see radios.ts for units),
  // ADF ANT/ADF mode and BFO tone.
  com2Active: 121900, com2Standby: 124350, com3Active: 131550, com3Standby: 129125,
  nav2Active: 11330, nav2Standby: 10970, adfActive: 3520, adfStandby: 12500, adfMode: 1, adfTone: 0,
  // Weather radar: mode 0 TEST / 1 WX / 2 WX/T / 3 MAP, antenna tilt (deg), gain 0–10 (5 = CAL).
  wxrMode: 1, wxrTilt: 0, wxrGain: 5,
  // Cargo fire: DET SELECT A / NORM / B, ARM push-switches, TEST (held).
  cargoDetFwd: 1, cargoDetAft: 1, cargoArmFwd: 0, cargoArmAft: 0, cargoFireTest: 0,
  // First officer's audio control panel: VHF 1 mic select and speaker.
  foTransmit: 0, foSpeaker: 0,
  // EVAC command switch and horn shutoff (latched until the command is cancelled).
  evacCommand: 0, evacHornShutoff: 0,
  // Pedestal lighting: flood, panel and aft electronic panel dimmers (0–10).
  pedFlood: 0, pedPanel: 6, aftElecLight: 6,
  // Aft overhead: EEC 1/2 alternate-action switches (1 ON = normal mode,
  // 0 ALTN) and the SERVICE INTERPHONE switch.
  eec1: 1, eec2: 1, serviceInterphone: 0,
} satisfies Record<string, number>;
export type OverheadControl = keyof typeof OVERHEAD_DEFAULTS;
export const IRS_MODES = ['OFF', 'ALIGN', 'NAV', 'ATT'] as const;
/** Instructor fast-align time. */
export const IRS_ALIGNMENT_SECONDS = 60;
/** Gyrocompass alignment cannot complete beyond this latitude. */
export const IRS_MAX_ALIGN_LATITUDE = 78.25;
/** Latitude-dependent alignment: about 5 min at the equator rising to 17 min
 * at 78.25° (about 10 min at mid latitudes). Training approximation of the
 * published range, not a certified ADIRU schedule. */
export function irsAlignmentSeconds(aircraft: AircraftState): number {
  if (aircraft.environment.irsFastAlign) return IRS_ALIGNMENT_SECONDS;
  const latitude = Math.abs(aircraft.environment.latitude);
  if (!(latitude <= IRS_MAX_ALIGN_LATITUDE)) return Infinity;
  return 300 + 720 * (latitude / IRS_MAX_ALIGN_LATITUDE) ** 2;
}
/** Entered present position must agree with the IRS-sensed position (1° box). */
export function irsPositionValid(aircraft: AircraftState): boolean {
  const entered = aircraft.environment.irsEnteredPosition;
  if (!entered) return false;
  const lon = Math.abs(((entered.longitude - aircraft.environment.longitude + 540) % 360) - 180);
  return Math.abs(entered.latitude - aircraft.environment.latitude) <= 1 && lon <= 1;
}
/** Selection arbitration only. Route tracking/flight guidance and dual-channel
 * approach modes require aircraft feedback that this ground cockpit lacks. */
export const MCP_MODE_GROUPS: readonly (readonly OverheadControl[])[] = [
  ['hdgSel','lnav','vorLoc','app'], ['levelChange','vnav','altHld','vs'], ['n1','speed'],
  ['autopilot','cmdB','cwsA','cwsB'],
];
/** Cold-engine EGT, °C: ambient (no outside-air model). */
export const ENGINE_AMBIENT_EGT = 20;
export interface OverheadState {
  controls: typeof OVERHEAD_DEFAULTS;
  n2: [number, number];
  /** Exhaust gas temperature, °C (see stepEgt). */
  egt: [number, number];
  irsElapsed: [number, number];
  reverserPosition: [number, number];
  cabinAltitudeFt: number;
  cabinTemperatureC: number;
}
export const initialOverheadState: OverheadState = {
  controls: { ...OVERHEAD_DEFAULTS }, n2: [0, 0], egt: [ENGINE_AMBIENT_EGT, ENGINE_AMBIENT_EGT], irsElapsed: [0, 0], reverserPosition: [0, 0],
  cabinAltitudeFt: 0, cabinTemperatureC: 20,
};

// NG ground-start switch returns to OFF when the starter cuts out.
export const ENGINE_STARTER_CUTOUT_N2 = 56;
const IRS_MAX_ALIGN_SECONDS_CAP = 3600;
/** Split control-wheel trim: a wheel commands only when its ARM and CONTROL
 * switches agree; the captain's wheel has priority over the first officer's. */
export function yokeTrimCommand(controls: AircraftState['flightControls']): number {
  for (const [arm, control] of [controls.yokeTrim.captain, controls.yokeTrim.fo]) {
    if (arm !== 0 && arm === control) return arm;
  }
  return 0;
}
/** N2 %/s: starter motoring, post-light-off acceleration and unfired coast-down. */
export const ENGINE_STARTER_ACCEL = 1.25;
export const ENGINE_LIGHTOFF_ACCEL = 1.4;
export const ENGINE_COASTDOWN_RATE = 1.5;

/** Representative CFM56-7 ground EGT, °C (by eye, not engine data): ambient when
 * cold, a light-off peak near 650 that falls back to about 400 at idle, and up
 * to 850 at full thrust. A burning engine follows in seconds; after fuel cut-off it cools over about a minute. */
export const ENGINE_IDLE_EGT = 400;
const EGT_START_PEAK = 650;
const EGT_HEAT_SECONDS = 2.5; // time constant while burning fuel
const EGT_COOL_SECONDS = 25; // time constant after fuel cut-off

/** N1 %, following N2 along a simple spool curve: about 5% while the starter
 * motors the engine to 25% N2, 22% at 60% N2 idle, 100% at full thrust. */
export function engineN1(n2: number): number {
  if (n2 <= 0) return 0;
  if (n2 <= 25) return n2 * .2;
  if (n2 <= 60) return 5 + (n2 - 25) * 17 / 35;
  return 22 + (n2 - 60) * 1.95;
}

function stepEgt(egt: number, n2: number, firing: boolean, throttle: number, delta: number): number {
  const target = !firing ? ENGINE_AMBIENT_EGT
    : n2 < 55 ? EGT_START_PEAK - (EGT_START_PEAK - ENGINE_IDLE_EGT) * Math.max(0, n2 - 20) / 35
    : ENGINE_IDLE_EGT + throttle * 4.5;
  const next = egt + (target - egt) * (1 - Math.exp(-delta / (firing ? EGT_HEAT_SECONDS : EGT_COOL_SECONDS)));
  // Settle exactly, so a steady engine leaves the store unchanged.
  return Math.abs(target - next) < .05 ? target : next;
}
export function setOverheadControl(state: OverheadState, id: OverheadControl, value: number): OverheadState {
  if (!Number.isFinite(value)) return state;
  const ranges: Partial<Record<OverheadControl, [number, number]>> = {
    start1: [0, 3], start2: [0, 3], taxiMode: [0, 2], positionLightMode: [0, 2],
    irsLeft: [0, 3], irsRight: [0, 3], bankLimit: [10, 30],
    ignitionSelector: [0, 2], apuSelector: [0, 2],
    pack1: [0, 2], pack2: [0, 2], isolation: [0, 2],
    emerExitLights: [0, 2], noSmoking: [0, 2], fastenBelts: [0, 2],
    vhfNav: [0, 2], irsSource: [0, 2], fmcSource: [0, 2],
    cabinTemp: [18, 30], landingAltitude: [0, 14000], outflow: [0, 100], cabinAltitude: [0, 40000],
    selectedSpeed: [100, 400], selectedHeading: [0, 359], selectedAltitude: [0, 41000], verticalSpeed: [-6000, 6000],
    courseLeft: [0, 359], courseRight: [0, 359],
    baroLeft: [950, 1050], baroRight: [950, 1050], baroStandby: [950, 1050],
    rangeLeft: [5, 640], rangeRight: [5, 640],
    ...radioRanges(),
    wxrMode: [0, 3], wxrTilt: [-15, 15], wxrGain: [0, 10], cargoDetFwd: [0, 2], cargoDetAft: [0, 2],
    pedFlood: [0, 10], pedPanel: [0, 10], aftElecLight: [0, 10], domeWhite: [0, 2],
    xpdr1: [0, 7], xpdr2: [0, 7], xpdr3: [0, 7], xpdr4: [0, 7], xpdrMode: [0, 5],
    rudderTrim: [-10, 10], aileronTrim: [-10, 10], stabilizerTrim: [0, 15],
    electricTrim: [-1, 1],
    dcMeter: [0, 6], acMeter: [0, 6], ovhtDet1: [0, 2], ovhtDet2: [0, 2], fireTest: [0, 2], extTest: [0, 2],
    flightDeckLock: [0, 2], wiperLeft: [0, 3], wiperRight: [0, 3], displaysSource: [0, 2],
    airTempSource: [0, 4], cabZoneCont: [18, 30], controlPanelSource: [0, 2], cabZoneAft: [18, 30], altFlapsPosition: [0, 2],
  };
  const discrete = !ranges[id] || ['start1', 'start2', 'taxiMode', 'positionLightMode',
    'ignitionSelector', 'apuSelector', 'pack1', 'pack2', 'isolation',
    'emerExitLights', 'noSmoking', 'fastenBelts', 'vhfNav', 'irsSource', 'fmcSource',
    'xpdr1', 'xpdr2', 'xpdr3', 'xpdr4', 'xpdrMode', 'irsLeft', 'irsRight', 'electricTrim',
    'dcMeter', 'acMeter', 'ovhtDet1', 'ovhtDet2', 'fireTest', 'extTest', 'flightDeckLock', 'wiperLeft', 'wiperRight',
    'displaysSource', 'airTempSource', 'altFlapsPosition', 'controlPanelSource',
    'wxrMode', 'wxrTilt', 'wxrGain', 'cargoDetFwd', 'cargoDetAft', 'pedFlood', 'pedPanel', 'aftElecLight', 'domeWhite'].includes(id);
  if (discrete && !Number.isInteger(value)) return state;
  const [min, max] = ranges[id] ?? [0, 1];
  const controls = { ...state.controls, [id]: Math.max(min, Math.min(max, value)) };
  if (controls[id]) {
    const group = MCP_MODE_GROUPS.find(group => group.includes(id));
    for (const peer of group ?? []) if (peer !== id) controls[peer] = 0;
  }
  if (id === 'autothrottle' && !controls.autothrottle) controls.n1 = controls.speed = 0;
  if (id === 'passengerOxygenGuard' && !controls.passengerOxygenGuard) controls.passengerOxygen = 0;
  // HORN SHUTOFF only silences the current evacuation command.
  if (id === 'evacCommand' && !controls.evacCommand) controls.evacHornShutoff = 0;
  if (id === 'evacHornShutoff' && !controls.evacCommand) controls.evacHornShutoff = 0;
  const irsElapsed: [number, number] = [...state.irsElapsed];
  if (id === 'irsLeft' || id === 'irsRight') {
    const index = id === 'irsLeft' ? 0 : 1;
    // OFF/ATT invalidate navigation immediately; returning from ATT needs alignment.
    if (controls[id] === 0 || controls[id] === 3 || state.controls[id] === 3) irsElapsed[index] = 0;
  }
  return { ...state, controls, irsElapsed };
}

/** Deliberately simplified ground-operations model; no flight dynamics. */
export function overheadOutputs(aircraft: AircraftState) {
  const c = aircraft.overhead.controls;
  const e = aircraftElectricalState(aircraft);
  const engine1 = aircraft.overhead.n2[0] >= 55 && !c.fire1;
  const engine2 = aircraft.overhead.n2[1] >= 55 && !c.fire2;
  const { ac, ac1, ac2, dc, transferSources } = electricalPower(e);
  const apuAir = e.apuPhase === 'running' && !!c.apuBleed && !c.fireApu;
  const leftAir = apuAir || (engine1 && !!c.bleed1);
  const rightAir = engine2 && !!c.bleed2;
  // CLOSE / AUTO / OPEN. AUTO opens when a bleed or pack is selected OFF.
  const isolationOpen = c.isolation === 2 || (c.isolation === 1 &&
    (!c.bleed1 || !c.bleed2 || !c.pack1 || !c.pack2));
  const air1 = leftAir || (isolationOpen && rightAir);
  const air2 = rightAir || (isolationOpen && leftAir);
  const hydA = (engine1 && !!c.hydEng1) || (ac2 && !!c.hydElec1);
  const hydB = (engine2 && !!c.hydEng2) || (ac1 && !!c.hydElec2);
  const anyFlightDirector = ac && !!(c.flightDirector || c.flightDirectorFo);
  const alignTime = irsAlignmentSeconds(aircraft);
  const positionValid = irsPositionValid(aircraft);
  const aligned = [0, 1].map(i => aircraft.overhead.irsElapsed[i] >= alignTime);
  const irsLeft = ac1 && c.irsLeft === 2 && aligned[0] && positionValid;
  const irsRight = ac2 && c.irsRight === 2 && aligned[1] && positionValid;
  const autopilotEngaged = !!(c.autopilot || c.cmdB || c.cwsA || c.cwsB);
  return {
    ac, ac1, ac2, dc, transferSources, engine1, engine2, air1, air2, hydA, hydB,
    hydPressureA: hydA ? 3000 : 0, hydPressureB: hydB ? 3000 : 0,
    ductPressure: air1 || air2 ? 35 : 0,
    pack1: ac1 && air1 && !!c.pack1, pack2: ac2 && air2 && !!c.pack2,
    trimAir: ac && !!c.trimAir && (air1 || air2),
    engineIce1: engine1 && !!c.bleed1 && !!c.engineIce1,
    engineIce2: engine2 && !!c.bleed2 && !!c.engineIce2,
    wingIce: air1 && air2 && !!c.wingIce,
    windowHeat1: ac1 && !!c.windowHeat1, windowHeat2: ac2 && !!c.windowHeat2,
    probeHeat: ac && !!c.probeHeat,
    landingLights: ac && aircraft.lighting.landingLightsOn,
    taxiLight: ac && aircraft.lighting.taxiLightOn,
    navigationLights: dc && aircraft.lighting.navigationLightsOn,
    strobe: ac && aircraft.lighting.strobeOn,
    logoLight: ac && aircraft.lighting.logoLightOn,
    runwayTurnoff: ac && aircraft.lighting.runwayTurnoffOn,
    beacon: dc && aircraft.lighting.beaconOn,
    wingLight: ac && aircraft.lighting.wingLightOn,
    wheelWellLight: ac && aircraft.lighting.wheelWellLightOn,
    controlA: hydA && !!c.flightControlA, controlB: hydB && !!c.flightControlB,
    yawDamper: hydB && dc && !!c.yawDamper,
    oxygen: !!c.oxygen, passengerOxygen: aircraft.oxygen.passengerMasksDeployed,
    irsLeft, irsRight,
    irsAlignLeft: ac1 && (c.irsLeft === 1 || c.irsLeft === 2 && !irsLeft),
    irsAlignRight: ac2 && (c.irsRight === 1 || c.irsRight === 2 && !irsRight),
    irsAttLeft: ac1 && c.irsLeft === 3, irsAttRight: ac2 && c.irsRight === 3,
    /** ALIGN flashes when alignment is complete but no valid present position was entered. */
    irsAlignFlashLeft: ac1 && c.irsLeft === 2 && aligned[0] && !positionValid,
    irsAlignFlashRight: ac2 && c.irsRight === 2 && aligned[1] && !positionValid,
    fireTest: dc && !!c.fireTest,
    cabinAltitudeFt: aircraft.overhead.cabinAltitudeFt,
    cabinTemperatureC: aircraft.overhead.cabinTemperatureC,
    cabinWarning: dc && aircraft.overhead.cabinAltitudeFt > 10000,
    autopilot: ac && hydA && hydB && irsLeft && irsRight && !!c.autopilot,
    flightDirector: ac && !!c.flightDirector,
    flightDirectorFo: ac && !!c.flightDirectorFo,
    /** F/D MA lights. Simplified: the captain's F/D is master whenever it is
     * on; the F/O's only when it is on alone. */
    fdMasterCaptain: ac && !!c.flightDirector,
    fdMasterFo: ac && !!c.flightDirectorFo && !c.flightDirector,
    autothrottle: ac && engine1 && engine2 && !!c.autothrottle,
    hdgSel: anyFlightDirector && !!c.hdgSel,
    levelChange: anyFlightDirector && !!c.levelChange,
    lnav: anyFlightDirector && !!c.lnav,
    vnav: anyFlightDirector && !!c.vnav,
    altHld: anyFlightDirector && !!c.altHld,
    vorLoc: anyFlightDirector && !!c.vorLoc,
    app: anyFlightDirector && !!c.app,
    vs: anyFlightDirector && !!c.vs,
    n1: ac && engine1 && engine2 && !!c.autothrottle && !!c.n1,
    speed: ac && engine1 && engine2 && !!c.autothrottle && !!c.speed,
    cmdB: ac && hydA && hydB && irsLeft && irsRight && !!c.cmdB,
    cwsA: ac && hydA && !!c.cwsA,
    cwsB: ac && hydB && !!c.cwsB,
    radioTransmit: dc && aircraft.audio.radioTransmitOn,
    speaker: dc && aircraft.audio.speakerOn,
    transponder: dc && transponderReplying(aircraft.transponder),
    parkingBrake: hydB && !!c.parkingBrake,
    reverse1: aircraft.overhead.reverserPosition[0] >= 1,
    reverse2: aircraft.overhead.reverserPosition[1] >= 1,
    electricTrimAvailable: dc && !c.trimMainCutout,
    autopilotTrimAvailable: dc && autopilotEngaged && !c.trimAutopilotCutout,
    /** Autopilot engaged but its trim is cut out while the column is being held off neutral. */
    stabOutOfTrim: dc && autopilotEngaged && !!c.trimAutopilotCutout && Math.abs(aircraft.flightControls.pitch) > .2,
  };
}

export function tickOverhead(aircraft: AircraftState, delta: number): OverheadState {
  // Bound work for external callers, and integrate threshold-dependent systems
  // with the same maximum timestep as the runtime. A suspended tab must not skip
  // dry cranking, light-off or source-loss transitions on its first frame back.
  if (!Number.isFinite(delta) || delta <= 0 || delta > 3600) return aircraft.overhead;
  let overhead = aircraft.overhead;
  const steps = Math.ceil(delta / .1);
  const step = delta / steps;
  for (let i = 0; i < steps; i++) overhead = stepOverhead({ ...aircraft, overhead }, step);
  return overhead;
}

function stepOverhead(aircraft: AircraftState, delta: number): OverheadState {
  const state = aircraft.overhead;
  const c = state.controls;
  const out = overheadOutputs(aircraft);
  const firingNow: boolean[] = [];
  const n2 = state.n2.map((rpm, i) => {
    const fuel = i === 0 ? c.fuel1 : c.fuel2;
    const start = i === 0 ? c.start1 : c.start2;
    const fire = i === 0 ? c.fire1 : c.fire2;
    const air = i === 0 ? out.air1 : out.air2;
    const firing = !!fuel && rpm >= 20 && !fire && engineFeedTank(aircraft, i as 0 | 1) !== null;
    firingNow[i] = firing;
    const target = firing ? 60 + aircraft.engines.throttle[i] * 0.4 : start === 1 && air && out.dc && !fire ? 25 : 0;
    // Typical CFM56-7 ground start: starter to ~20% N2 in ~16 s, light-off to
    // 60% idle in ~30 s (about 45 s total). Above idle, spool rates are faster.
    const rate = target > rpm ? (rpm >= 55 ? 5 : firing ? ENGINE_LIGHTOFF_ACCEL : ENGINE_STARTER_ACCEL)
      : rpm > 55 && firing ? 3 : ENGINE_COASTDOWN_RATE;
    const step = delta * rate;
    return rpm + Math.sign(target - rpm) * Math.min(Math.abs(target - rpm), step);
  }) as [number, number];
  const egt = state.egt.map((temp, i) =>
    stepEgt(temp, n2[i], firingNow[i], aircraft.engines.throttle[i], delta)) as [number, number];
  const alignTime = irsAlignmentSeconds(aircraft);
  const irsElapsed = state.irsElapsed.map((time, i) => {
    const selected = i === 0 ? c.irsLeft : c.irsRight;
    return (selected === 1 || selected === 2) && (i === 0 ? out.ac1 : out.ac2)
      ? Math.min(Number.isFinite(alignTime) ? alignTime : IRS_MAX_ALIGN_SECONDS_CAP, time + delta) : 0;
  }) as [number, number];
  // Ground-training actuator model. No reverse thrust or air/ground sensor is fabricated.
  const reverserPosition = state.reverserPosition.map((position, i) => {
    const hydraulic = i === 0 ? out.hydA : out.hydB;
    const isolated = i === 0 ? c.fire1 : c.fire2;
    if (!hydraulic || !out.dc || isolated) return position;
    const requested = i === 0 ? c.reverse1 : c.reverse2;
    const target = requested && aircraft.engines.throttle[i] === 0 ? 1 : 0;
    return position + Math.sign(target - position) * Math.min(Math.abs(target - position), delta / 2);
  }) as [number, number];
  // Main electric trim from the split control-wheel switches (or the keyboard
  // command); flaps-extended rate is double the flaps-up rate.
  const flapsExtended = aircraft.flightControls.flapIndex > 0;
  const mainCommand = yokeTrimCommand(aircraft.flightControls) || c.electricTrim;
  const mainRate = flapsExtended ? .4 : .2;
  // Autopilot trim offloads column pressure applied through CWS.
  const apCommand = out.autopilotTrimAvailable && !mainCommand ? Math.sign(Math.round(aircraft.flightControls.pitch * 5) / 5) : 0;
  const apRate = flapsExtended ? .2 : .1;
  const stabilizerTrim = Math.max(0, Math.min(15, c.stabilizerTrim
    + (out.electricTrimAvailable ? mainCommand * mainRate * delta : 0) + apCommand * apRate * delta));
  // Ground-operations pressure equilibrium. cabinAltitude is the ambient test altitude;
  // automatic mode schedules the cabin toward landing altitude, manual mode opens the valve.
  const supplied = out.pack1 || out.pack2;
  const ambient = c.cabinAltitude;
  const commanded = c.pressMode ? ambient * c.outflow / 100 : Math.min(ambient, c.landingAltitude);
  const targetCabin = supplied ? commanded : ambient;
  const approach = (value: number, target: number, rate: number) =>
    value + Math.sign(target - value) * Math.min(Math.abs(target - value), rate * delta);
  const cabinAltitudeFt = approach(state.cabinAltitudeFt, targetCabin, 500 / 60);
  const cabinTemperatureC = approach(state.cabinTemperatureC, supplied ? c.cabinTemp : 20, 0.05);
  // Column force in CMD reverts that channel to CWS; main electric trim disengages the autopilot.
  const columnForce = Math.abs(aircraft.flightControls.pitch) > .2;
  const trimDisengage = !!mainCommand && out.electricTrimAvailable;
  const cwsRevertA = !trimDisengage && columnForce && out.autopilot && !!c.autopilot;
  const cwsRevertB = !trimDisengage && columnForce && out.cmdB && !!c.cmdB;
  const autopilot = out.autopilot && !trimDisengage && !cwsRevertA ? c.autopilot : 0;
  const autothrottle = out.autothrottle ? c.autothrottle : 0;
  const cmdB = out.cmdB && !trimDisengage && !cwsRevertB ? c.cmdB : 0;
  const cwsA = (out.cwsA || cwsRevertA) && !trimDisengage ? (cwsRevertA ? 1 : c.cwsA) : 0;
  const cwsB = (out.cwsB || cwsRevertB) && !trimDisengage ? (cwsRevertB ? 1 : c.cwsB) : 0;
  const n1 = out.autothrottle ? c.n1 : 0, speed = out.autothrottle ? c.speed : 0;
  const start1 = c.start1 === 1 && n2[0] >= ENGINE_STARTER_CUTOUT_N2 ? 0 : c.start1;
  const start2 = c.start2 === 1 && n2[1] >= ENGINE_STARTER_CUTOUT_N2 ? 0 : c.start2;
  if (n2.every((value, i) => value === state.n2[i]) && egt.every((value, i) => value === state.egt[i]) && irsElapsed.every((value, i) => value === state.irsElapsed[i])
    && cabinAltitudeFt === state.cabinAltitudeFt && cabinTemperatureC === state.cabinTemperatureC
    && autopilot === c.autopilot && autothrottle === c.autothrottle
    && cmdB === c.cmdB && cwsA === c.cwsA && cwsB === c.cwsB && n1 === c.n1 && speed === c.speed
    && start1 === c.start1 && start2 === c.start2 && stabilizerTrim === c.stabilizerTrim
    && reverserPosition.every((value, i) => value === state.reverserPosition[i])) return state;
  return { ...state, controls: { ...c, autopilot, autothrottle, cmdB, cwsA, cwsB, n1, speed, start1, start2, stabilizerTrim }, n2, egt, irsElapsed, reverserPosition, cabinAltitudeFt, cabinTemperatureC };
}
