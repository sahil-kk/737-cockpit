export interface FmcState {
  scratchpad: string;
  origin: string;
  destination: string;
  cruiseAltitude: number;
  activeRoute: { origin: string; destination: string; cruiseAltitude: number } | null;
  message: string;
}
export const initialFmcState: FmcState = {
  scratchpad: '', origin: '', destination: '', cruiseAltitude: 0, activeRoute: null, message: '',
};
export function fmcKey(state: FmcState, key: string): FmcState {
  if (key === 'CLR') return { ...state, scratchpad: state.scratchpad.slice(0, -1), message: '' };
  if (/^[A-Z0-9]$/.test(key)) return { ...state, scratchpad: (state.scratchpad + key).slice(0, 24), message: '' };
  if (key === 'ORIGIN' || key === 'DEST') {
    if (!/^[A-Z]{4}$/.test(state.scratchpad)) return { ...state, message: 'ENTER 4 LETTER ICAO' };
    return { ...state, [key === 'ORIGIN' ? 'origin' : 'destination']: state.scratchpad, scratchpad: '', message: '' };
  }
  if (key === 'CRZ') {
    const altitude = Number(state.scratchpad);
    if (!/^\d{2,5}$/.test(state.scratchpad) || altitude < 1000 || altitude > 41000) return { ...state, message: 'ENTER 1000-41000 FT' };
    return { ...state, cruiseAltitude: altitude, scratchpad: '', message: '' };
  }
  if (key === 'EXEC') {
    if (!state.origin || !state.destination || !state.cruiseAltitude) return { ...state, message: 'ROUTE INCOMPLETE' };
    if (state.origin === state.destination) return { ...state, message: 'CHECK DESTINATION' };
    return { ...state, activeRoute: { origin: state.origin, destination: state.destination, cruiseAltitude: state.cruiseAltitude }, message: 'ROUTE STORED' };
  }
  return state;
}
import type { AircraftState } from '../AircraftState';

/** CDU present-position entry for IRS alignment: N4727W12218 (degrees and
 * whole minutes; the training keypad has no decimal key). */
export function parseIrsPosition(text: string): { latitude: number; longitude: number } | null {
  const match = /^([NS])(\d{2})(\d{2})([EW])(\d{3})(\d{2})$/.exec(text);
  if (!match) return null;
  const [, ns, latDeg, latMin, ew, lonDeg, lonMin] = match;
  if (Number(latMin) >= 60 || Number(lonMin) >= 60) return null;
  const latitude = (Number(latDeg) + Number(latMin) / 60) * (ns === 'S' ? -1 : 1);
  const longitude = (Number(lonDeg) + Number(lonMin) / 60) * (ew === 'W' ? -1 : 1);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}
import { aircraftElectricalState, electricalPower } from './electrical';

export type CduSide = 'captain' | 'fo';
export function cduPowered(aircraft: AircraftState, side: CduSide): boolean {
  const power = electricalPower(aircraftElectricalState(aircraft));
  return side === 'captain' ? power.ac1 : power.ac2;
}
