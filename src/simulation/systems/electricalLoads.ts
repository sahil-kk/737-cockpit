import type { AircraftState } from '../AircraftState';
import { aircraftElectricalState, electricalPower, standbyBusPowered, type AcSource } from './electrical';
import { FUEL_PUMPS } from './fuel';

/** Representative training loads, amps. These are not certified load-analysis
 * values; they exist so meters, shedding and source sharing respond to switches. */
export const AC_LOAD_AMPS = {
  transferBusBase: 18, galley: 30, ifePassengerSeat: 8, fuelPump: 6, electricHydraulicPump: 28,
  windowHeat: 9, probeHeat: 2, recircFan: 6, packFan: 4, standby: 5, inverter: 3,
} as const;
export const DC_LOAD_AMPS = { base: 15, light: 2, maxCharge: 18 } as const;

export const DC_METER_DETENTS = ['STBY PWR', 'BAT BUS', 'BAT', 'TR1', 'TR2', 'TR3', 'TEST'] as const;
export const AC_METER_DETENTS = ['STBY PWR', 'GRD PWR', 'GEN1', 'APU GEN', 'GEN2', 'INV', 'TEST'] as const;

export function electricalLoads(aircraft: AircraftState) {
  const e = aircraftElectricalState(aircraft);
  const power = electricalPower(e);
  const c = aircraft.overhead.controls;
  const shed = power.loadShed;
  const bus = [0, 0];
  const add = (index: 0 | 1, amps: number) => { if (index === 0 ? power.ac1 : power.ac2) bus[index] += amps; };
  for (const i of [0, 1] as const) {
    add(i, AC_LOAD_AMPS.transferBusBase);
    if (c.cabUtil && !shed) add(i, AC_LOAD_AMPS.galley);
    if (c.ifePass && !shed) add(i, AC_LOAD_AMPS.ifePassengerSeat);
    if (i === 0 ? c.windowHeat1 : c.windowHeat2) add(i, AC_LOAD_AMPS.windowHeat);
    if (i === 0 ? c.windowHeat3 : c.windowHeat4) add(i, AC_LOAD_AMPS.windowHeat);
    if (i === 0 ? c.probeHeat : c.probeHeat2) add(i, AC_LOAD_AMPS.probeHeat);
    if (i === 0 ? c.recircFanL : c.recircFanR) add(i, AC_LOAD_AMPS.recircFan);
    if (i === 0 ? c.pack1 : c.pack2) add(i, AC_LOAD_AMPS.packFan);
  }
  for (const pump of FUEL_PUMPS) if (aircraft.fuel.pumps[pump]) add(pump.endsWith('_FWD') ? 0 : 1, AC_LOAD_AMPS.fuelPump);
  if (c.hydElec1) add(1, AC_LOAD_AMPS.electricHydraulicPump);
  if (c.hydElec2) add(0, AC_LOAD_AMPS.electricHydraulicPump);

  const lights = [aircraft.lighting.beaconOn, aircraft.lighting.navigationLightsOn, aircraft.lighting.strobeOn,
    aircraft.lighting.logoLightOn, aircraft.lighting.wingLightOn].filter(Boolean).length;
  const dcLoad = power.dc ? DC_LOAD_AMPS.base + lights * DC_LOAD_AMPS.light : 0;
  const charging = power.ac && e.batteryOn ? Math.round(DC_LOAD_AMPS.maxCharge * (1 - (e.batteryCharge ?? 1))) : 0;
  const trCount = power.tr.filter(Boolean).length;
  const trAmps = power.tr.map(on => on && trCount ? (dcLoad + charging) / trCount : 0) as [number, number, number];
  // TR input power reflected onto the AC buses (28 V DC from 115 V AC).
  const trAc = trAmps.map(a => a * 28 / 115);
  bus[0] += trAc[0] + (power.tr[2] && !power.ac2 ? trAc[2] : 0);
  bus[1] += trAc[1] + (power.tr[2] && power.ac2 ? trAc[2] : 0);

  const sourceAmps = (source: AcSource) => power.transferSources.reduce((sum, s, i) => s === source ? sum + bus[i] : sum, 0);
  return { power, bus, dcLoad, charging, trAmps, sourceAmps, batteryAmps: power.batteryDischarging ? dcLoad : 0 };
}

const text = (value: number | null) => value === null ? '' : String(Math.max(0, Math.min(999, Math.round(value))));

/** Meter readings for the selected DC/AC sources; blank when the source is absent. */
export function meterReadings(aircraft: AircraftState) {
  const e = aircraftElectricalState(aircraft);
  const loads = electricalLoads(aircraft);
  const { power } = loads;
  const c = aircraft.overhead.controls;
  const standby = standbyBusPowered(e);
  const batteryVolts = (e.batteryCharge ?? 1) > 0 ? 21 + 3 * (e.batteryCharge ?? 1) : null;
  let dcVolts: number | null = null, dcAmps: number | null = null;
  switch (c.dcMeter) {
    case 0: if (standby) { dcVolts = power.ac ? 28 : batteryVolts; dcAmps = 8; } break;
    case 1: if (power.batteryBus) { dcVolts = power.tr[2] || power.dcBus2 ? 28 : batteryVolts; dcAmps = 12; } break;
    case 2: if (e.batteryOn && batteryVolts !== null) {
      dcVolts = power.ac ? 28 : batteryVolts; dcAmps = power.ac ? loads.charging : loads.batteryAmps;
    } break;
    case 3: case 4: case 5: if (power.tr[c.dcMeter - 3]) { dcVolts = 28; dcAmps = loads.trAmps[c.dcMeter - 3]; } break;
  }
  let acVolts: number | null = null, acAmps: number | null = null, freq: number | null = null;
  const source = (available: boolean, id: AcSource) => {
    if (!available) return;
    acVolts = 115; freq = 400; acAmps = loads.sourceAmps(id);
  };
  switch (c.acMeter) {
    case 0: if (standby) { acVolts = 115; freq = 400; acAmps = AC_LOAD_AMPS.standby; } break;
    case 1: source(e.groundPowerAvailable, 'GROUND'); break;
    case 2: source(e.engineGeneratorAvailable[0] && !e.engineDriveDisconnected[0], 'GEN1'); break;
    case 3: source(e.apuPhase === 'running', 'APU'); break;
    case 4: source(e.engineGeneratorAvailable[1] && !e.engineDriveDisconnected[1], 'GEN2'); break;
    case 5: if (standby && !power.ac) { acVolts = 115; freq = 400; acAmps = AC_LOAD_AMPS.inverter; } break;
  }
  return { DC_AMPS: text(dcAmps), DC_VOLTS: text(dcVolts), AC_AMPS: text(acAmps), AC_VOLTS: text(acVolts), FREQ: text(freq) };
}
