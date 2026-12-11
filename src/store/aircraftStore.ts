import { create } from "zustand";
import { cduPowered, fmcKey, type CduSide } from '@/simulation/systems/fmc';
import { setOverheadControl, tickOverhead, type OverheadControl } from '@/simulation/systems/overhead';
import { tickFuel, toggleFuelPump as toggleFuelPumpSystem, type FuelPump } from '@/simulation/systems/fuel';
import { initialAircraftState, type AircraftState } from "@/simulation/AircraftState";
import type { StandbyPowerMode } from '@/simulation/AircraftState';
import {
  toggleApuGenerator as toggleApuGeneratorSystem, setApuGenerator as setApuGeneratorSystem,
  toggleBattery as toggleBatterySystem,
  toggleBusTransfer as toggleBusTransferSystem,
  toggleGroundPower as toggleGroundPowerSystem,
  toggleStandbyPower as toggleStandbyPowerSystem,
  setStandbyPowerMode as setStandbyPowerModeSystem,
  aircraftElectricalState, setEngineGenerator as setEngineGeneratorSystem,
  disconnectEngineDrive as disconnectEngineDriveSystem,
} from "@/simulation/systems/electrical";
import { setApuSwitch as setApuSwitchSystem, tickApu as tickApuSystem } from "@/simulation/systems/apu";
import {
  setBeacon as setBeaconSystem,
  setStrobe as setStrobeSystem,
  setNavigationLights as setNavigationLightsSystem,
  setLogoLight as setLogoLightSystem,
  setLandingLights as setLandingLightsSystem,
  setTaxiLight as setTaxiLightSystem,
  setRunwayTurnoff as setRunwayTurnoffSystem,
  setWingLight as setWingLightSystem,
  setWheelWellLight as setWheelWellLightSystem,
} from "@/simulation/systems/lighting";
import {
  setRadioTransmit as setRadioTransmitSystem,
  setSpeaker as setSpeakerSystem,
} from "@/simulation/systems/audio";
import {
  setXpdrDigit as setXpdrDigitSystem,
  setXpdrMode as setXpdrModeSystem,
} from "@/simulation/systems/transponder";
import { setPanelBrightness as setPanelBrightnessSystem, updateEngineDisplay } from "@/simulation/systems/instruments";
import { setThrottle as setThrottleSystem } from "@/simulation/systems/engines";
import { dischargeFireBottle as dischargeFireBottleSystem, type FireTarget, fireDetection, tickFireProtection,
  silenceFireBell, setFire as setFireSystem, setCargoSmoke as setCargoSmokeSystem,
  dischargeCargoBottle as dischargeCargoBottleSystem } from '@/simulation/systems/fireProtection';
import { updateOxygen, tickOxygen, setCrewMask as setCrewMaskSystem } from '@/simulation/systems/oxygen';
import { tickBattery } from '@/simulation/systems/electrical';
import { apuProtectiveShutdown } from '@/simulation/systems/apu';
import { apuFeedTank } from '@/simulation/systems/fuel';
import { tickDoors, tickRecorders, setDoorOpen as setDoorOpenSystem, setFlightDeckDoorOpen as setFlightDeckDoorOpenSystem,
  requestFlightDeckAccess as requestFlightDeckAccessSystem, applyFlightDeckLockSelection, pressAttendCall, setGroundCall,
  incomingCall as incomingCallSystem, acknowledgeCall as acknowledgeCallSystem } from '@/simulation/systems/cabinSystems';
import type { CargoCompartment, DoorId, FireZone } from '@/simulation/AircraftState';
import { parseIrsPosition } from '@/simulation/systems/fmc';
import {
  setSpeedBrakeIndex as setSpeedBrakeIndexSystem,
  setFlapIndex as setFlapIndexSystem,
  setGearPosition as setGearPositionSystem,
  setPilotInputs as setPilotInputsSystem, type PilotInputs,
  setAutobrakeSelection as setAutobrakeSelectionSystem,
} from "@/simulation/systems/flightControls";

interface AircraftActions {
  dischargeFireBottle: (target: FireTarget, bottle: 0 | 1) => void;
  pressFmcKey: (key: string, scratchpad?: string, side?: CduSide) => void;
  setOverhead: (id: OverheadControl, value: number) => void;
  tickSystems: (delta: number) => void;
  toggleFuelPump: (pump: FuelPump) => void;
  toggleBattery: () => void;
  toggleStandbyPower: () => void;
  setStandbyPowerMode: (mode: StandbyPowerMode) => void;
  toggleGroundPower: () => void;
  toggleBusTransfer: () => void;
  toggleApuGenerator: () => void;
  setApuGenerator: (bus: 0 | 1, on: boolean) => void;
  setEngineGenerator: (index: 0 | 1, on: boolean) => void;
  disconnectEngineDrive: (index: 0 | 1) => void;
  setApuSwitch: (on: boolean) => void;
  tickApu: (delta: number) => void;
  setBeacon: (on: boolean) => void;
  setStrobe: (on: boolean) => void;
  setNavigationLights: (on: boolean) => void;
  setLogoLight: (on: boolean) => void;
  setLandingLights: (on: boolean) => void;
  setTaxiLight: (on: boolean) => void;
  setRunwayTurnoff: (on: boolean) => void;
  setWingLight: (on: boolean) => void;
  setWheelWellLight: (on: boolean) => void;
  setRadioTransmit: (on: boolean) => void;
  setSpeaker: (on: boolean) => void;
  setXpdrDigit: (digit: 1 | 2 | 3 | 4, value: number) => void;
  setXpdrMode: (mode: 0 | 1 | 2 | 3 | 4 | 5) => void;
  setGearPosition: (position: 0 | 1 | 2) => void;
  setAutobrakeSelection: (index: number) => void;
  setPanelBrightness: (value: number) => void;
  setThrottle: (engineIndex: 0 | 1, value: number) => void;
  setSpeedBrakeIndex: (index: 0 | 1 | 2) => void;
  setFlapIndex: (index: number) => void;
  setPilotInputs: (inputs: PilotInputs) => void;
  /** Split control-wheel trim switch: switchIndex 0 = ARM, 1 = CONTROL; value -1 / 0 / +1. */
  setYokeTrim: (seat: 'captain' | 'fo', switchIndex: 0 | 1, value: number) => void;
  /** Control-wheel autopilot disengage button. */
  disengageAutopilot: () => void;
  setCrewMask: (seat: 0 | 1, on: boolean) => void;
  // Instructor / cabin / ground-crew inputs (not cockpit controls).
  setFire: (zone: FireZone, burning: boolean, persistent?: boolean) => void;
  setEngineOverheat: (engine: 0 | 1, on: boolean) => void;
  setDetectorLoopFault: (engine: 0 | 1, loop: 0 | 1, failed: boolean) => void;
  setApuLoopFault: (failed: boolean) => void;
  setCargoSmoke: (zone: CargoCompartment, smoke: boolean) => void;
  setCargoLoopFault: (zone: CargoCompartment, loop: 0 | 1, failed: boolean) => void;
  /** Guarded cargo DISCH switch. */
  dischargeCargoBottle: () => void;
  setTrFailed: (index: 0 | 1 | 2, failed: boolean) => void;
  setDoorOpen: (id: DoorId, open: boolean) => void;
  setFlightDeckDoorOpen: (open: boolean, fromCabin: boolean) => void;
  requestFlightDeckAccess: (emergency: boolean) => void;
  setDoorLockFailed: (failed: boolean) => void;
  incomingCall: (from: 'cabin' | 'ground') => void;
  acknowledgeCall: (from: 'cabin' | 'ground') => void;
  setAircraftPosition: (latitude: number, longitude: number) => void;
  setIrsFastAlign: (fast: boolean) => void;
}

export type AircraftStore = AircraftState & AircraftActions;

type Partial_ = Partial<AircraftStore> | AircraftStore;

/** Drops updates that change nothing. The systems tick (and the APU tick,
 * every frame) often return the same sub-states; a blind set would still make
 * a new store object, re-render every panel subscribed to the whole store and
 * make the main panel redraw and re-upload all its display textures. */
export function unchangedUpdate(state: AircraftStore, partial: Partial_): boolean {
  if (partial === state) return true;
  for (const key in partial) {
    if (partial[key as keyof AircraftStore] !== state[key as keyof AircraftStore]) return false;
  }
  return true;
}

export const useAircraftStore = create<AircraftStore>((rawSet) => {
  const set = (partial: Partial_ | ((state: AircraftStore) => Partial_)) => rawSet((state) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    return unchangedUpdate(state, next) ? state : next;
  });
  return {
  ...initialAircraftState,
  dischargeFireBottle: (target, bottle) => set(state => ({fireProtection: dischargeFireBottleSystem(state, target, bottle)})),
  pressFmcKey: (key, scratchpad, side = 'captain') => set((state) => {
    if (!cduPowered(state, side)) return state;
    const fmc = scratchpad === undefined ? state.fmc : { ...state.fmc, scratchpad };
    if (key === 'POS') {
      const position = parseIrsPosition(fmc.scratchpad);
      return position
        ? { fmc: { ...fmc, scratchpad: '', message: 'IRS POS SET' }, environment: { ...state.environment, irsEnteredPosition: position } }
        : { fmc: { ...fmc, message: 'INVALID ENTRY' } };
    }
    return { fmc: fmcKey(fmc, key) };
  }),
  setOverhead: (id, value) => set((state) => {
    if (id === 'passengerOxygen' && value !== 0 && !state.overhead.controls.passengerOxygenGuard) return state;
    if ((id === 'reverse1' || id === 'reverse2') && value !== 0
      && state.engines.throttle[id === 'reverse1' ? 0 : 1] !== 0) return state;
    const overhead = setOverheadControl(state.overhead, id, value);
    if (overhead === state.overhead) return state;
    const electrical = id === 'fireApu' && overhead.controls.fireApu
      ? setApuSwitchSystem(state.electrical, false) : state.electrical;
    const next = {...state, overhead, electrical: aircraftElectricalState({ ...state, overhead, electrical })};
    const extra: Partial<AircraftState> = {};
    if (id === 'fireBellCutout' && value) extra.fireProtection = silenceFireBell(next);
    if (id === 'attendCall' && value && !state.overhead.controls.attendCall) extra.communications = pressAttendCall(next);
    if (id === 'groundCall') extra.communications = setGroundCall(next, !!value);
    if (id === 'flightDeckLock') extra.doors = applyFlightDeckLockSelection(next, overhead.controls.flightDeckLock);
    return { overhead, electrical: next.electrical, oxygen: updateOxygen(next), ...extra };
  }),
  tickSystems: (delta) => set((state) => {
    if (!Number.isFinite(delta) || delta <= 0 || delta > 3600) return state;
    let current = state;
    const steps = Math.ceil(delta / .1), step = delta / steps;
    for (let i = 0; i < steps; i++) {
      // Evaluate release thresholds at both ends of the substep. A cabin exactly
      // at the release threshold must not evade deployment as it descends.
      const oxygen = tickOxygen({ ...current, oxygen: updateOxygen(current) }, step);
      const overhead = tickOverhead(current, step);
      const fuel = tickFuel(current, step);
      let electrical = tickBattery(aircraftElectricalState({ ...current, overhead, fuel }), step);
      // APU protective shutdown: fuel starvation, or a detected APU fire on the ground.
      const apuBurning = electrical.apuPhase !== 'off';
      if (apuBurning && (apuFeedTank({ ...current, fuel, overhead }) === null
        || fireDetection({ ...current, electrical, overhead }).fire.apu)) electrical = apuProtectiveShutdown(electrical);
      current = { ...current, overhead, fuel, electrical, oxygen };
      current = { ...current, oxygen: updateOxygen(current), fireProtection: tickFireProtection(current),
        doors: tickDoors(current, step), recorders: tickRecorders(current, step) };
    }
    const engineDisplay = updateEngineDisplay(state.engineDisplay, current);
    return { overhead: current.overhead, fuel: current.fuel, electrical: current.electrical, oxygen: current.oxygen,
      fireProtection: current.fireProtection, doors: current.doors, recorders: current.recorders, engineDisplay };
  }),
  toggleFuelPump: (pump) => set((state) => ({ fuel: toggleFuelPumpSystem(state.fuel, pump) })),
  toggleBattery: () =>
    set((state) => ({ electrical: toggleBatterySystem(state.electrical) })),
  toggleStandbyPower: () =>
    set((state) => ({ electrical: toggleStandbyPowerSystem(state.electrical) })),
  setStandbyPowerMode: (mode) =>
    set((state) => ({ electrical: setStandbyPowerModeSystem(state.electrical, mode) })),
  toggleGroundPower: () =>
    set((state) => ({ electrical: toggleGroundPowerSystem(state.electrical) })),
  toggleBusTransfer: () =>
    set((state) => ({ electrical: toggleBusTransferSystem(state.electrical) })),
  toggleApuGenerator: () =>
    set((state) => ({ electrical: toggleApuGeneratorSystem(state.electrical) })),
  setApuGenerator: (bus, on) =>
    set((state) => ({ electrical: setApuGeneratorSystem(aircraftElectricalState(state), bus, on) })),
  setEngineGenerator: (index, on) => set((state) => ({
    electrical: setEngineGeneratorSystem(aircraftElectricalState(state), index, on),
  })),
  disconnectEngineDrive: (index) => set((state) => ({
    electrical: disconnectEngineDriveSystem(aircraftElectricalState(state), index),
  })),
  setApuSwitch: (on) =>
    set((state) => {
      const electrical = setApuSwitchSystem(state.electrical, on && !state.overhead.controls.fireApu);
      // Selecting OFF resets the APU FAULT latch.
      return { electrical: on ? electrical : { ...electrical, apuFault: false } };
    }),
  tickApu: (delta) =>
    set((state) => ({ electrical: tickApuSystem(state.electrical, delta) })),
  setBeacon: (on) =>
    set((state) => ({ lighting: setBeaconSystem(state.lighting, on) })),
  setStrobe: (on) =>
    set((state) => ({ lighting: setStrobeSystem(state.lighting, on) })),
  setNavigationLights: (on) =>
    set((state) => ({ lighting: setNavigationLightsSystem(state.lighting, on) })),
  setLogoLight: (on) =>
    set((state) => ({ lighting: setLogoLightSystem(state.lighting, on) })),
  setLandingLights: (on) =>
    set((state) => ({ lighting: setLandingLightsSystem(state.lighting, on) })),
  setTaxiLight: (on) =>
    set((state) => ({ lighting: setTaxiLightSystem(state.lighting, on) })),
  setRunwayTurnoff: (on) =>
    set((state) => ({ lighting: setRunwayTurnoffSystem(state.lighting, on) })),
  setWingLight: (on) =>
    set((state) => ({ lighting: setWingLightSystem(state.lighting, on) })),
  setWheelWellLight: (on) =>
    set((state) => ({ lighting: setWheelWellLightSystem(state.lighting, on) })),
  setRadioTransmit: (on) =>
    set((state) => ({ audio: setRadioTransmitSystem(state.audio, on) })),
  setSpeaker: (on) =>
    set((state) => ({ audio: setSpeakerSystem(state.audio, on) })),
  setXpdrDigit: (digit, value) =>
    set((state) => ({ transponder: setXpdrDigitSystem(state.transponder, digit, value) })),
  setXpdrMode: (mode) =>
    set((state) => ({ transponder: setXpdrModeSystem(state.transponder, mode) })),
  setGearPosition: (position) =>
    set((state) => ({ flightControls: setGearPositionSystem(state.flightControls, position) })),
  setAutobrakeSelection: (index) =>
    set((state) => {
      const flightControls = setAutobrakeSelectionSystem(state.flightControls, index);
      return flightControls === state.flightControls ? state : { flightControls };
    }),
  setPanelBrightness: (value) =>
    set((state) => ({ instruments: setPanelBrightnessSystem(state.instruments, value) })),
  setThrottle: (engineIndex, value) =>
    set((state) => {
      if (![0, 1].includes(engineIndex)) return state;
      const reverse = engineIndex === 0 ? state.overhead.controls.reverse1 : state.overhead.controls.reverse2;
      if (value > 0 && (reverse || state.overhead.reverserPosition[engineIndex] > 0)) return state;
      return { engines: setThrottleSystem(state.engines, engineIndex, value) };
    }),
  setSpeedBrakeIndex: (index) =>
    set((state) => ({ flightControls: setSpeedBrakeIndexSystem(state.flightControls, index) })),
  setFlapIndex: (index) =>
    set((state) => ({ flightControls: setFlapIndexSystem(state.flightControls, index) })),
  setPilotInputs: (inputs) =>
    set((state) => {
      const flightControls = setPilotInputsSystem(state.flightControls, inputs);
      return flightControls === state.flightControls ? state : { flightControls };
    }),
  setYokeTrim: (seat, switchIndex, value) => set((state) => {
    if (!['captain', 'fo'].includes(seat) || ![0, 1].includes(switchIndex) || ![-1, 0, 1].includes(value)) return state;
    const pair: [number, number] = [...state.flightControls.yokeTrim[seat]];
    if (pair[switchIndex] === value) return state;
    pair[switchIndex] = value;
    return { flightControls: { ...state.flightControls, yokeTrim: { ...state.flightControls.yokeTrim, [seat]: pair } } };
  }),
  disengageAutopilot: () => set((state) => ({
    overhead: { ...state.overhead, controls: { ...state.overhead.controls, autopilot: 0, cmdB: 0, cwsA: 0, cwsB: 0 } },
  })),
  setCrewMask: (seat, on) => set((state) => ({ oxygen: setCrewMaskSystem(state.oxygen, seat, on) })),
  setFire: (zone, burning, persistent = false) => set((state) => ({
    fireProtection: setFireSystem(state.fireProtection, zone, burning, persistent) })),
  setEngineOverheat: (engine, on) => set((state) => {
    if (![0, 1].includes(engine)) return state;
    const overheat: [boolean, boolean] = [...state.fireProtection.overheat]; overheat[engine] = on;
    return { fireProtection: { ...state.fireProtection, overheat } };
  }),
  setDetectorLoopFault: (engine, loop, failed) => set((state) => {
    if (![0, 1].includes(engine) || ![0, 1].includes(loop)) return state;
    const loopFault = state.fireProtection.loopFault.map(pair => [...pair]) as [[boolean, boolean], [boolean, boolean]];
    loopFault[engine][loop] = failed;
    return { fireProtection: { ...state.fireProtection, loopFault } };
  }),
  setApuLoopFault: (failed) => set((state) => ({ fireProtection: { ...state.fireProtection, apuLoopFault: failed } })),
  setCargoSmoke: (zone, smoke) => set((state) => ({ fireProtection: setCargoSmokeSystem(state.fireProtection, zone, smoke) })),
  setCargoLoopFault: (zone, loop, failed) => set((state) => {
    const pair: [boolean, boolean] = [...state.fireProtection.cargoLoopFault[zone]];
    pair[loop] = failed;
    return { fireProtection: { ...state.fireProtection, cargoLoopFault: { ...state.fireProtection.cargoLoopFault, [zone]: pair } } };
  }),
  dischargeCargoBottle: () => set((state) => ({ fireProtection: dischargeCargoBottleSystem(state) })),
  setTrFailed: (index, failed) => set((state) => {
    if (![0, 1, 2].includes(index)) return state;
    const trFailed: [boolean, boolean, boolean] = [...state.electrical.trFailed]; trFailed[index] = failed;
    return { electrical: aircraftElectricalState({ ...state, electrical: { ...state.electrical, trFailed } }) };
  }),
  setDoorOpen: (id, open) => set((state) => ({ doors: setDoorOpenSystem(state.doors, id, open) })),
  setFlightDeckDoorOpen: (open, fromCabin) => set((state) => ({ doors: setFlightDeckDoorOpenSystem(state, open, fromCabin) })),
  requestFlightDeckAccess: (emergency) => set((state) => ({ doors: requestFlightDeckAccessSystem(state, emergency) })),
  setDoorLockFailed: (failed) => set((state) => ({ doors: { ...state.doors, lockFailed: failed } })),
  incomingCall: (from) => set((state) => ({ communications: incomingCallSystem(state, from) })),
  acknowledgeCall: (from) => set((state) => ({ communications: acknowledgeCallSystem(state.communications, from) })),
  setAircraftPosition: (latitude, longitude) => set((state) => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return state;
    return { environment: { ...state.environment, latitude, longitude } };
  }),
  setIrsFastAlign: (fast) => set((state) => ({ environment: { ...state.environment, irsFastAlign: fast } })),
};
});
