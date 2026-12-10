/** Pedestal radio heads. Frequencies are stored as integers in overhead
 * controls: VHF COMM in kHz, VHF NAV in 10 kHz units, ADF in 0.1 kHz units.
 * Tuning only: no receiver signals, audio idents or bearings are simulated. */
export interface RadioHead {
  active: string;
  standby: string;
  min: number;
  max: number;
  /** One inner-knob click. */
  fine: number;
}

export const RADIOS = {
  com1: { active: 'comActive', standby: 'comStandby', min: 118000, max: 136975, fine: 25 },
  com2: { active: 'com2Active', standby: 'com2Standby', min: 118000, max: 136975, fine: 25 },
  com3: { active: 'com3Active', standby: 'com3Standby', min: 118000, max: 136975, fine: 25 },
  nav1: { active: 'navActive', standby: 'navStandby', min: 10800, max: 11795, fine: 5 },
  nav2: { active: 'nav2Active', standby: 'nav2Standby', min: 10800, max: 11795, fine: 5 },
  adf: { active: 'adfActive', standby: 'adfStandby', min: 1900, max: 17500, fine: 5 },
} as const satisfies Record<string, RadioHead>;
export type RadioUnit = keyof typeof RADIOS;
export const RADIO_UNITS = Object.keys(RADIOS) as RadioUnit[];

/** Outer-knob multiple of the inner step: 1 MHz on COMM/NAV, 10 kHz on ADF. */
export const RADIO_COARSE_CLICKS: Record<RadioUnit, number> = { com1: 40, com2: 40, com3: 40, nav1: 20, nav2: 20, adf: 20 };

export function radioForStandby(id: string): RadioHead | undefined {
  return Object.values(RADIOS).find(radio => radio.standby === id);
}

export function radioRanges(): Record<string, [number, number]> {
  return Object.fromEntries(Object.values(RADIOS).flatMap(r => [[r.active, [r.min, r.max]], [r.standby, [r.min, r.max]]]));
}

/** Step a standby frequency; clamps at the band edges (the real heads do not wrap). */
export function stepStandby(radio: RadioHead, current: number, clicks: number): number {
  return Math.max(radio.min, Math.min(radio.max, current + clicks * radio.fine));
}

export const formatComm = (khz: number) => (khz / 1000).toFixed(3);
export const formatNav = (units: number) => (units / 100).toFixed(2);
export const formatAdf = (tenths: number) => (tenths / 10).toFixed(1);
