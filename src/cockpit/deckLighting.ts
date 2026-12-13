import { useAircraftStore } from '@/store/aircraftStore';
import { overheadOutputs } from '@/simulation/systems/overhead';
import type { AircraftState } from '@/simulation/AircraftState';
import type { TimeOfDay } from './timeOfDay';

/** DOME WHITE positions, cycled by clicking either dome light fixture. */
export const DOME_LABELS = ['OFF', 'DIM', 'BRIGHT'] as const;

/** Flight-deck lights that need DC power: the dome lights, the pedestal flood
 * and the pedestal panel (lightplate) backlighting. Values 0–1. */
export function deckLightLevels(s: AircraftState) {
  const dc = overheadOutputs(s).dc;
  const c = s.overhead.controls;
  return {
    dome: dc ? c.domeWhite / 2 : 0,
    pedestalFlood: dc ? c.pedFlood / 10 : 0,
    pedestalPanel: dc ? c.pedPanel / 10 : 0,
  };
}

export const useDomeLevel = () => useAircraftStore(s => deckLightLevels(s).dome);
export const usePedestalFlood = () => useAircraftStore(s => deckLightLevels(s).pedestalFlood);
export const usePedestalPanel = () => useAircraftStore(s => deckLightLevels(s).pedestalPanel);

/** Switching to night turns on a usable minimum (dome DIM, pedestal flood 4/10)
 * when those lights are off, so the first look is not pitch black. Lights the
 * crew has already set are left alone. */
export function applyNightLightingDefaults(time: TimeOfDay) {
  if (time !== 'night') return;
  const s = useAircraftStore.getState();
  if (!s.overhead.controls.domeWhite) s.setOverhead('domeWhite', 1);
  if (!s.overhead.controls.pedFlood) s.setOverhead('pedFlood', 4);
}
