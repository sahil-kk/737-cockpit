import { initialFuelState, type FuelState } from './systems/fuel';
import { initialOverheadState, type OverheadState } from './systems/overhead';
import { initialFmcState, type FmcState } from './systems/fmc';
import { initialEngineDisplay, type EngineDisplayState } from './systems/instruments';
export type { FuelState } from './systems/fuel';
export type ApuPhase = "off" | "starting" | "running";
export const STANDBY_POWER_DETENTS = ['BAT', 'OFF', 'AUTO'] as const;
export type StandbyPowerMode = typeof STANDBY_POWER_DETENTS[number];

export interface ElectricalState {
  batteryOn: boolean;
  standbyPowerOn: boolean;
  standbyPowerMode: StandbyPowerMode;
  groundPowerAvailable: boolean;
  groundPowerOn: boolean;
  busTransferAuto: boolean;
  apuSwitchOn: boolean;
  apuPhase: ApuPhase;
  apuStartElapsed: number;
  /** APU GEN switch for transfer bus 1 (the left of the two APU GEN switches). */
  apuGeneratorOn: boolean;
  /** APU GEN switch for transfer bus 2. */
  apuGenerator2On: boolean;
  engineGeneratorOn: [boolean, boolean];
  engineGeneratorAvailable: [boolean, boolean];
  /** IDG disconnect is latched; only a cold/dark maintenance reset reconnects it. */
  engineDriveDisconnected: [boolean, boolean];
  busPowered: boolean;
  /** Main battery state of charge, 0..1. Discharges only while it is the DC source. */
  batteryCharge: number;
  /** Instructor-injected transformer-rectifier failures (TR1, TR2, TR3). */
  trFailed: [boolean, boolean, boolean];
  /** APU fault latch (fuel starvation / fire shutdown); cleared by selecting OFF. */
  apuFault: boolean;
}

export type HydraulicState = Record<string, never>;
export type PneumaticState = Record<string, never>;

export interface EngineState {
  throttle: [number, number];
}

export const FLAP_DETENTS = [0, 1, 2, 5, 10, 15, 25, 30, 40] as const;

export interface FlightControlsState {
  speedBrakeIndex: 0 | 1 | 2;
  /** Index into FLAP_DETENTS, not the displayed flap-angle label. */
  flapIndex: number;
  /** Gear handle detent selection (DOWN, OFF, UP), not measured gear position. */
  gearPosition: 0 | 1 | 2;
  autobrakeSelection: number;
  /** Normalized pilot inputs, not aerodynamic surface positions. */
  pitch: number;
  roll: number;
  rudder: number;
  brakes: [number, number];
  /** Split control-wheel electric trim: each wheel has an ARM and a CONTROL
   * switch; both must be moved in the same direction (-1 nose down, +1 nose up). */
  yokeTrim: { captain: [number, number]; fo: [number, number] };
}

export interface LightingState {
  beaconOn: boolean;
  strobeOn: boolean;
  navigationLightsOn: boolean;
  logoLightOn: boolean;
  landingLightsOn: boolean;
  taxiLightOn: boolean;
  runwayTurnoffOn: boolean;
  wingLightOn: boolean;
  wheelWellLightOn: boolean;
}

export interface AudioState {
  radioTransmitOn: boolean;
  speakerOn: boolean;
}

export const DOOR_IDS = ['FWD_ENTRY', 'FWD_SERVICE', 'LEFT_FWD_OVERWING', 'RIGHT_FWD_OVERWING',
  'LEFT_AFT_OVERWING', 'RIGHT_AFT_OVERWING', 'AFT_ENTRY', 'AFT_SERVICE', 'EQUIP', 'FWD_CARGO', 'AFT_CARGO'] as const;
export type DoorId = typeof DOOR_IDS[number];
export const FLIGHT_DECK_LOCK_DETENTS = ['UNLKD', 'AUTO', 'DENY'] as const;

export interface CommunicationsState {
  /** Incoming interphone calls waiting for crew acknowledgement. */
  cabinCallPending: boolean;
  groundCallPending: boolean;
  /** Outgoing call signals heard by the cabin crew / ground crew (instructor view). */
  attendantChimeCount: number;
  groundHornActive: boolean;
}

export interface RecorderState {
  /** Seconds the CVR TEST button has been held (test needs 5 s). */
  cvrTestHeld: number;
  cvrTestPassed: boolean;
  /** Seconds ERASE has been held (erase needs 2 s, on ground with parking brake set). */
  cvrEraseHeld: number;
  cvrErasedCount: number;
  /** Seconds of audio retained (2-hour loop). */
  cvrRecordedSeconds: number;
  fdrRecordedSeconds: number;
}

export interface TransponderState {
  digits: [number, number, number, number];
  /** 0 TEST, 1 STBY, 2 ALT RPTG OFF, 3 XPNDR, 4 TA ONLY, 5 TA/RA */
  mode: 0 | 1 | 2 | 3 | 4 | 5;
}

export type FireZone = 'engine1' | 'engine2' | 'apu';
export type CargoCompartment = 'fwd' | 'aft';
export interface FireProtectionState {
  /** Two shared engine bottles: null=charged, 1/2=spent into that engine. */
  engineBottleDestination: [1 | 2 | null, 1 | 2 | null];
  apuBottleDischarged: boolean;
  /** Instructor-injected physical conditions; detection derives from these. */
  fire: Record<FireZone, boolean>;
  /** A persistent fire needs a second bottle. */
  firePersistent: Record<FireZone, boolean>;
  /** Agent discharged into each zone since the fire started. */
  agentApplied: Record<FireZone, number>;
  overheat: [boolean, boolean];
  /** Detector loop faults [engine][loop A, loop B]; APU has a single loop. */
  loopFault: [[boolean, boolean], [boolean, boolean]];
  apuLoopFault: boolean;
  /** Warnings that were present when BELL CUTOUT was pressed; a new warning re-arms the bell. */
  silencedWarnings: FireZone[];
  /** Instructor-injected cargo smoke; detection derives from this. */
  cargoSmoke: Record<CargoCompartment, boolean>;
  /** Cargo detector loop faults per compartment [loop A, loop B]. */
  cargoLoopFault: Record<CargoCompartment, [boolean, boolean]>;
  /** Single cargo bottle, shared by both compartments. */
  cargoBottleDischarged: boolean;
  /** Compartments that received cargo agent since their smoke started. */
  cargoAgent: Record<CargoCompartment, boolean>;
  cargoSilenced: CargoCompartment[];
}
export interface OxygenState {
  passengerMasksDeployed: boolean;
  /** Crew bottle pressure, psi (full 1850). */
  crewBottlePsi: number;
  /** Crew masks donned (captain, first officer). */
  crewMaskOn: [boolean, boolean];
  /** Remaining chemical-generator flow time, seconds (12 min generators). */
  passengerGeneratorSeconds: number;
}
export type PressurizationState = Record<string, never>;
export interface DoorsState {
  open: Record<DoorId, boolean>;
  flightDeckDoorOpen: boolean;
  /** Seconds since an emergency-access code was entered on the cabin keypad, or null. */
  emergencyAccessElapsed: number | null;
  /** Normal-access request from the cabin keypad is chiming. */
  accessRequested: boolean;
  /** Instructor fault: lock solenoid failed. */
  lockFailed: boolean;
}

export interface InstrumentsState {
  panelBrightness: number;
}

export interface EnvironmentState {
  /** True aircraft position, degrees (instructor-set). */
  latitude: number;
  longitude: number;
  /** Instructor convenience: 60 s IRS alignment instead of latitude-dependent time. */
  irsFastAlign: boolean;
  /** Present position entered on the CDU for IRS alignment, or null. */
  irsEnteredPosition: { latitude: number; longitude: number } | null;
}

export interface AircraftState {
  fmc: FmcState;
  overhead: OverheadState;
  electrical: ElectricalState;
  fuel: FuelState;
  hydraulic: HydraulicState;
  pneumatic: PneumaticState;
  engines: EngineState;
  flightControls: FlightControlsState;
  lighting: LightingState;
  audio: AudioState;
  transponder: TransponderState;
  fireProtection: FireProtectionState;
  oxygen: OxygenState;
  communications: CommunicationsState;
  recorders: RecorderState;
  pressurization: PressurizationState;
  doors: DoorsState;
  instruments: InstrumentsState;
  environment: EnvironmentState;
  engineDisplay: EngineDisplayState;
}

export const initialAircraftState: AircraftState = {
  fmc: initialFmcState,
  overhead: initialOverheadState,
  electrical: {
    batteryOn: false,
    standbyPowerOn: false,
    standbyPowerMode: 'OFF',
    groundPowerAvailable: true,
    groundPowerOn: false,
    busTransferAuto: true,
    apuSwitchOn: false,
    apuPhase: "off",
    apuStartElapsed: 0,
    apuGeneratorOn: false,
    apuGenerator2On: false,
    engineGeneratorOn: [false, false],
    engineGeneratorAvailable: [false, false],
    engineDriveDisconnected: [false, false],
    busPowered: false,
    batteryCharge: 1,
    trFailed: [false, false, false],
    apuFault: false,
  },
  fuel: initialFuelState,
  hydraulic: {},
  pneumatic: {},
  engines: { throttle: [0, 0] },
  flightControls: { speedBrakeIndex: 0, flapIndex: 0, gearPosition: 0, autobrakeSelection: 1,
    pitch: 0, roll: 0, rudder: 0, brakes: [0, 0], yokeTrim: { captain: [0, 0], fo: [0, 0] } },
  lighting: {
    beaconOn: false,
    strobeOn: false,
    navigationLightsOn: false,
    logoLightOn: false,
    landingLightsOn: false,
    taxiLightOn: false,
    runwayTurnoffOn: false,
    wingLightOn: false,
    wheelWellLightOn: false,
  },
  audio: { radioTransmitOn: false, speakerOn: false },
  transponder: { digits: [1, 2, 0, 0], mode: 1 },
  fireProtection: {engineBottleDestination: [null, null], apuBottleDischarged: false,
    fire: { engine1: false, engine2: false, apu: false },
    firePersistent: { engine1: false, engine2: false, apu: false },
    agentApplied: { engine1: 0, engine2: 0, apu: 0 },
    overheat: [false, false], loopFault: [[false, false], [false, false]], apuLoopFault: false,
    silencedWarnings: [],
    cargoSmoke: { fwd: false, aft: false }, cargoLoopFault: { fwd: [false, false], aft: [false, false] },
    cargoBottleDischarged: false, cargoAgent: { fwd: false, aft: false }, cargoSilenced: []},
  oxygen: {passengerMasksDeployed: false, crewBottlePsi: 1850, crewMaskOn: [false, false], passengerGeneratorSeconds: 720},
  communications: { cabinCallPending: false, groundCallPending: false, attendantChimeCount: 0, groundHornActive: false },
  recorders: { cvrTestHeld: 0, cvrTestPassed: false, cvrEraseHeld: 0, cvrErasedCount: 0, cvrRecordedSeconds: 0, fdrRecordedSeconds: 0 },
  pressurization: {},
  doors: {
    open: Object.fromEntries(DOOR_IDS.map(id => [id, false])) as Record<DoorId, boolean>,
    flightDeckDoorOpen: false, emergencyAccessElapsed: null, accessRequested: false,
    lockFailed: false,
  },
  instruments: { panelBrightness: 50 },
  environment: { latitude: 47.45, longitude: -122.31, irsFastAlign: false, irsEnteredPosition: null },
  engineDisplay: initialEngineDisplay,
};
