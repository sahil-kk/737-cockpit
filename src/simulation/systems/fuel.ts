export const FUEL_PUMPS = [
  'CENTER_FWD', 'CENTER_AFT', 'LEFT_FWD', 'LEFT_AFT', 'RIGHT_FWD', 'RIGHT_AFT',
] as const;
export type FuelPump = (typeof FUEL_PUMPS)[number];
export interface FuelState {
  pumps: Record<FuelPump, boolean>;
  tankKg: { CENTER: number; LEFT: number; RIGHT: number };
  /** Motor-operated valve fraction; retains its last position without DC. */
  crossfeedPosition: number;
}
export const initialFuelState: FuelState = {
  pumps: Object.fromEntries(FUEL_PUMPS.map((id) => [id, false])) as Record<FuelPump, boolean>,
  tankKg: { CENTER: 0, LEFT: 2500, RIGHT: 2500 },
  crossfeedPosition: 0,
};
export function toggleFuelPump(state: FuelState, pump: FuelPump): FuelState {
  return { ...state, pumps: { ...state.pumps, [pump]: !state.pumps[pump] } };
}
export function pumpHasPressure(state: FuelState, pump: FuelPump, acPowered: boolean): boolean {
  const tank = pump.split('_')[0] as keyof FuelState['tankKg'];
  return state.pumps[pump] && acPowered && state.tankKg[tank] > 0;
}

export function fuelPumpPowered(aircraft: AircraftState, pump: FuelPump): boolean {
  const { ac1, ac2 } = electricalPower(aircraftElectricalState(aircraft));
  return pump.endsWith('_FWD') ? ac1 : ac2;
}

export function fuelPumpHasPressure(aircraft: AircraftState, pump: FuelPump): boolean {
  return pumpHasPressure(aircraft.fuel, pump, fuelPumpPowered(aircraft, pump));
}

export type FuelTank = keyof FuelState['tankKg'];

/** Centre boost supply takes priority; a main tank can also suction-feed its
 * own engine. Crossfeed connects manifolds, not tanks: no gravity balancing. */
export function engineFeedTank(aircraft: AircraftState, index: 0 | 1): FuelTank | null {
  const c = aircraft.overhead.controls;
  if ((index === 0 ? !c.fuel1 || c.fire1 : !c.fuel2 || c.fire2)) return null;
  return manifoldFeedTank(aircraft, index);
}

/** Tank supplying one side's fuel manifold, ignoring the engine start lever. */
export function manifoldFeedTank(aircraft: AircraftState, index: 0 | 1): FuelTank | null {
  const own = index === 0 ? 'LEFT' : 'RIGHT', other = index === 0 ? 'RIGHT' : 'LEFT';
  const center = index === 0 ? 'CENTER_FWD' : 'CENTER_AFT';
  const oppositeCenter = index === 0 ? 'CENTER_AFT' : 'CENTER_FWD';
  const open = aircraft.fuel.crossfeedPosition >= 1;
  const power = electricalPower(aircraftElectricalState(aircraft));
  const pumpPressure = (pump: FuelPump) => pumpHasPressure(aircraft.fuel,pump,pump.endsWith('_FWD') ? power.ac1 : power.ac2);
  const pressure = (tank: 'LEFT' | 'RIGHT') => pumpPressure(`${tank}_FWD`) || pumpPressure(`${tank}_AFT`);
  if (pumpPressure(center) || (open && pumpPressure(oppositeCenter))) return 'CENTER';
  if (pressure(own)) return own;
  if (open && pressure(other)) return other;
  return aircraft.fuel.tankKg[own] > 0 ? own : null;
}

/** The APU draws from the left manifold (pump pressure or suction from the left
 * main tank). Its fuel shutoff valve closes when the APU fire switch is pulled. */
export function apuFeedTank(aircraft: AircraftState): FuelTank | null {
  if (aircraft.overhead.controls.fireApu) return null;
  return manifoldFeedTank(aircraft, 0);
}
/** Representative APU burn with electrical/bleed load, pounds/hour. */
export const APU_FUEL_FLOW_PPH = 250;

/** Shared ground-running model, pounds/hour (not a certified CFM56 schedule). */
export const engineFuelFlowPph = (throttle: number) => 200 + throttle * 18;

export function tickFuel(aircraft: AircraftState, delta: number): FuelState {
  if (!Number.isFinite(delta) || delta <= 0 || delta > 3600) return aircraft.fuel;
  const fuel = aircraft.fuel;
  const dc = electricalPower(aircraftElectricalState(aircraft)).dc;
  const target = aircraft.overhead.controls.crossfeed ? 1 : 0;
  const crossfeedPosition = dc ? fuel.crossfeedPosition + Math.sign(target-fuel.crossfeedPosition)
    * Math.min(Math.abs(target-fuel.crossfeedPosition), delta) : fuel.crossfeedPosition;
  const tankKg = { ...fuel.tankKg };
  // Aggregate before subtracting: two engines drawing a nearly empty shared
  // tank must never create negative fuel or preferentially consume by loop order.
  const demands: Record<FuelTank, number> = {LEFT:0,RIGHT:0,CENTER:0};
  for (const index of [0,1] as const) {
    if (aircraft.overhead.n2[index] < 20) continue;
    const source = engineFeedTank(aircraft, index);
    if (source) {
      demands[source] += engineFuelFlowPph(aircraft.engines.throttle[index]) * .45359237 / 3600 * delta;
    }
  }
  const apuBurning = aircraft.electrical.apuPhase === 'running' || aircraft.electrical.apuPhase === 'starting';
  const apuSource = apuBurning ? apuFeedTank(aircraft) : null;
  if (apuSource) demands[apuSource] += APU_FUEL_FLOW_PPH * .45359237 / 3600 * delta;
  for (const tank of ['LEFT','RIGHT','CENTER'] as const) tankKg[tank] = Math.max(0, tankKg[tank]-demands[tank]);
  return { ...fuel, tankKg, crossfeedPosition };
}
import type { AircraftState } from '../AircraftState';
import { aircraftElectricalState, electricalPower } from './electrical';
