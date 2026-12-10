import type { AircraftState } from '@/simulation/AircraftState';
import { meterReadings } from '@/simulation/systems/electricalLoads';

const SEGMENTS = ['012456', '25', '02346', '02356', '1235', '01356', '013456', '025', '0123456', '012356'];

export function electricalMeterValues(state: AircraftState): Record<string, string> {
  return meterReadings(state);
}

export function meterSegmentLit(value: string, digit: number, segment: number): boolean {
  const char = value.padStart(3, ' ')[digit];
  return !!char && char !== ' ' && !!SEGMENTS[Number(char)]?.includes(String(segment));
}
