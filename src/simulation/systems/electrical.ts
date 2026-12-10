import type { AircraftState, ElectricalState, StandbyPowerMode } from "../AircraftState";

export type AcSource = 'GEN1' | 'GEN2' | 'APU' | 'GROUND' | null;

/** Source/contact model: exactly one source per transfer bus, never AC
 * paralleling. TR1 is fed by transfer bus 1, TR2 by transfer bus 2 and TR3 by
 * transfer bus 2 with transfer bus 1 as backup. The DC cross-tie closes
 * automatically (BUS TRANSFER AUTO) when either DC bus loses its own TR.
 * Bus voltages are nominal; amperage comes from the modeled loads below. */
export function electricalPower(state: ElectricalState) {
  const generators = state.engineGeneratorOn.map((on, i) =>
    on && state.engineGeneratorAvailable[i] && !state.engineDriveDisconnected[i]);
  const common: AcSource = !state.busTransferAuto ? null
    : state.groundPowerOn && state.groundPowerAvailable ? 'GROUND'
    : state.apuGeneratorOn && state.apuPhase === 'running' ? 'APU' : null;
  const transferSources: [AcSource, AcSource] = [
    generators[0] ? 'GEN1' : common ?? (state.busTransferAuto && generators[1] ? 'GEN2' : null),
    generators[1] ? 'GEN2' : common ?? (state.busTransferAuto && generators[0] ? 'GEN1' : null),
  ];
  const ac1 = transferSources[0] !== null, ac2 = transferSources[1] !== null;
  const failed = state.trFailed ?? [false, false, false];
  const tr: [boolean, boolean, boolean] = [ac1 && !failed[0], ac2 && !failed[1], (ac2 || ac1) && !failed[2]];
  const ownDc1 = tr[0], ownDc2 = tr[1] || tr[2];
  const crossTie = state.busTransferAuto && (ownDc1 !== ownDc2);
  const dcBus1 = ownDc1 || (crossTie && ownDc2), dcBus2 = ownDc2 || (crossTie && ownDc1);
  const batteryAvailable = state.batteryOn && (state.batteryCharge ?? 1) > 0;
  // The battery bus is TR3-fed with the battery as alternate; the hot battery
  // bus is always connected to a charged battery.
  const batteryBus = tr[2] || dcBus2 || batteryAvailable;
  const batteryDischarging = batteryAvailable && !tr.some(Boolean);
  // One engine generator carrying both transfer buses sheds galley/main-bus loads.
  const loadShed = transferSources[0] !== null && transferSources[0] === transferSources[1]
    && (transferSources[0] === 'GEN1' || transferSources[0] === 'GEN2');
  return { transferSources, ac1, ac2, ac: ac1 || ac2, tr, crossTie, dcBus1, dcBus2, batteryBus,
    batteryDischarging, loadShed, hotBatteryBus: (state.batteryCharge ?? 1) > 0,
    dc: batteryBus || dcBus1 || dcBus2 };
}

export function reconcileEngineGenerators(state: ElectricalState, available: [boolean, boolean]): ElectricalState {
  const engineGeneratorAvailable = available.map((ready, i) => ready && !state.engineDriveDisconnected[i]) as [boolean, boolean];
  const engineGeneratorOn = state.engineGeneratorOn.map((on, i) => on && engineGeneratorAvailable[i]) as [boolean, boolean];
  return deriveBus({ ...state, engineGeneratorAvailable, engineGeneratorOn });
}

/** Reconcile from actual engine state, not a second independently ticking RPM. */
export function aircraftElectricalState(aircraft: AircraftState): ElectricalState {
  const c = aircraft.overhead.controls;
  return reconcileEngineGenerators(aircraft.electrical, [
    aircraft.overhead.n2[0] >= 55 && !!c.fuel1 && !c.fire1,
    aircraft.overhead.n2[1] >= 55 && !!c.fuel2 && !c.fire2,
  ]);
}

export function setEngineGenerator(state: ElectricalState, index: 0 | 1, on: boolean): ElectricalState {
  if (![0, 1].includes(index) || typeof on !== 'boolean') return state;
  if (on && (!state.engineGeneratorAvailable[index] || state.engineDriveDisconnected[index])) return state;
  const engineGeneratorOn: [boolean, boolean] = [...state.engineGeneratorOn];
  engineGeneratorOn[index] = on;
  // Once both engine sources take their buses, the common-source breaker opens.
  const both = engineGeneratorOn.every(Boolean);
  return deriveBus({ ...state, engineGeneratorOn,
    ...(both ? { groundPowerOn: false, apuGeneratorOn: false } : {}) });
}

/** Raw latch. Cockpit use goes through the guarded switch in the store, which
 * requires an open guard, DC power and the engine start lever at IDLE. */
export function disconnectEngineDrive(state: ElectricalState, index: 0 | 1): ElectricalState {
  if (![0, 1].includes(index)) return state;
  const disconnected: [boolean, boolean] = [...state.engineDriveDisconnected];
  disconnected[index] = true;
  return reconcileEngineGenerators({ ...state, engineDriveDisconnected: disconnected }, state.engineGeneratorAvailable);
}

export function deriveBus(state: ElectricalState): ElectricalState {
  return { ...state, busPowered: electricalPower(state).dc };
}

export function toggleBattery(state: ElectricalState): ElectricalState {
  return deriveBus({ ...state, batteryOn: !state.batteryOn });
}

export function toggleStandbyPower(state: ElectricalState): ElectricalState {
  return setStandbyPowerMode(state, state.standbyPowerMode === 'OFF' ? 'AUTO' : 'OFF');
}

/** Battery charge integration. 48 Ah battery: roughly 30 minutes of standby
 * loads from full; the charger (AC transfer bus) restores it over an hour. */
export const BATTERY_DISCHARGE_SECONDS = 30 * 60;
export const BATTERY_CHARGE_SECONDS = 60 * 60;
export function tickBattery(state: ElectricalState, delta: number): ElectricalState {
  if (!Number.isFinite(delta) || delta <= 0) return state;
  const power = electricalPower(state);
  const standbyOnBattery = state.standbyPowerMode === 'BAT' || (state.standbyPowerMode === 'AUTO' && !power.ac && state.batteryOn);
  const draining = power.batteryDischarging || (standbyOnBattery && !power.ac);
  const charge = state.batteryCharge ?? 1;
  const next = draining ? Math.max(0, charge - delta / BATTERY_DISCHARGE_SECONDS)
    : power.ac ? Math.min(1, charge + delta / BATTERY_CHARGE_SECONDS) : charge;
  return next === charge ? state : deriveBus({ ...state, batteryCharge: next });
}

export function setStandbyPowerMode(state: ElectricalState, mode: StandbyPowerMode): ElectricalState {
  if (!['BAT', 'OFF', 'AUTO'].includes(mode)) return state;
  return { ...state, standbyPowerMode: mode, standbyPowerOn: mode !== 'OFF' };
}

/** Standby buses via the static inverter; inverter failures are not modeled.
 * BAT connects directly, independently of the BATTERY switch. */
export function standbyBusPowered(state: ElectricalState): boolean {
  if (state.standbyPowerMode === 'OFF') return false;
  if (state.standbyPowerMode === 'BAT') return (state.batteryCharge ?? 1) > 0;
  return electricalPower(state).dc;
}

export function toggleGroundPower(state: ElectricalState): ElectricalState {
  if (!state.groundPowerAvailable && !state.groundPowerOn) return state;
  const on = !state.groundPowerOn;
  return deriveBus({ ...state, groundPowerOn: on,
    ...(on ? { apuGeneratorOn: false, engineGeneratorOn: [false, false] as [boolean, boolean] } : {}) });
}

export function toggleBusTransfer(state: ElectricalState): ElectricalState {
  return deriveBus({ ...state, busTransferAuto: !state.busTransferAuto });
}

export function toggleApuGenerator(state: ElectricalState): ElectricalState {
  if (state.apuPhase !== "running") return state;
  const on = !state.apuGeneratorOn;
  return deriveBus({ ...state, apuGeneratorOn: on,
    ...(on ? { groundPowerOn: false, engineGeneratorOn: [false, false] as [boolean, boolean] } : {}) });
}
