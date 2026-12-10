import type { AircraftState, OxygenState } from '../AircraftState';
import { aircraftElectricalState, electricalPower } from './electrical';

/** Crew bottle: 1850 psi full. A donned mask at 100% / emergency draws about
 * 7 psi per minute (training approximation, not a certified duration). */
export const CREW_OXYGEN_FULL_PSI = 1850;
export const CREW_MASK_PSI_PER_SECOND = 7 / 60;
/** Chemical passenger generators flow for about 12 minutes once started. */
export const PASSENGER_GENERATOR_SECONDS = 12 * 60;

/** Release latch. Dropped masks cannot be restowed from the panel. The
 * passenger generators are assumed started by passengers pulling their masks
 * at deployment; individual lanyards are not modeled. */
export function updateOxygen(aircraft: AircraftState): OxygenState {
  if (aircraft.oxygen.passengerMasksDeployed) return aircraft.oxygen;
  const request = aircraft.overhead.controls.passengerOxygen || aircraft.overhead.cabinAltitudeFt >= 14000;
  return request && electricalPower(aircraftElectricalState(aircraft)).dc
    ? { ...aircraft.oxygen, passengerMasksDeployed: true } : aircraft.oxygen;
}

/** Crew oxygen reaches a mask only with the crew supply valve ON and bottle pressure. */
export function crewOxygenFlowing(aircraft: AircraftState, seat: 0 | 1): boolean {
  return aircraft.oxygen.crewMaskOn[seat] && !!aircraft.overhead.controls.oxygen && aircraft.oxygen.crewBottlePsi > 0;
}

export function passengerOxygenFlowing(aircraft: AircraftState): boolean {
  return aircraft.oxygen.passengerMasksDeployed && aircraft.oxygen.passengerGeneratorSeconds > 0;
}

export function tickOxygen(aircraft: AircraftState, delta: number): OxygenState {
  if (!Number.isFinite(delta) || delta <= 0) return aircraft.oxygen;
  const o = aircraft.oxygen;
  const users = ([0, 1] as const).filter(seat => crewOxygenFlowing(aircraft, seat)).length;
  const crewBottlePsi = Math.max(0, o.crewBottlePsi - users * CREW_MASK_PSI_PER_SECOND * delta);
  const passengerGeneratorSeconds = o.passengerMasksDeployed
    ? Math.max(0, o.passengerGeneratorSeconds - delta) : o.passengerGeneratorSeconds;
  if (crewBottlePsi === o.crewBottlePsi && passengerGeneratorSeconds === o.passengerGeneratorSeconds) return o;
  return { ...o, crewBottlePsi, passengerGeneratorSeconds };
}

export function setCrewMask(state: OxygenState, seat: 0 | 1, on: boolean): OxygenState {
  if (![0, 1].includes(seat) || typeof on !== 'boolean' || state.crewMaskOn[seat] === on) return state;
  const crewMaskOn: [boolean, boolean] = [...state.crewMaskOn];
  crewMaskOn[seat] = on;
  return { ...state, crewMaskOn };
}
