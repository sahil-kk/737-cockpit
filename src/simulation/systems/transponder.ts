import * as THREE from 'three';
import type { TransponderState } from "../AircraftState";

export function setXpdrDigit(state: TransponderState, digit: 1 | 2 | 3 | 4, value: number): TransponderState {
  if (![1, 2, 3, 4].includes(digit) || !Number.isInteger(value)) return state;
  const digits = [...state.digits] as [number, number, number, number];
  digits[digit - 1] = THREE.MathUtils.clamp(value, 0, 7);
  return { ...state, digits };
}

/** NG ATC/TCAS mode selector positions, left to right. */
export const XPDR_MODE_LABELS = ['TEST', 'STBY', 'ALT RPTG OFF', 'XPNDR', 'TA ONLY', 'TA/RA'] as const;
export type XpdrMode = 0 | 1 | 2 | 3 | 4 | 5;
export const XPDR_STBY: XpdrMode = 1;

export function setXpdrMode(state: TransponderState, mode: XpdrMode): TransponderState {
  if (![0, 1, 2, 3, 4, 5].includes(mode)) return state;
  return { ...state, mode };
}

export function getXpdrCode(state: TransponderState): string {
  return state.digits.join("");
}

/** The display and selector share one source of truth. */
export function transponderReadout(state: TransponderState): string {
  return `CODE ${getXpdrCode(state)} MODE ${XPDR_MODE_LABELS[state.mode]}`;
}

/** Replying to interrogation: every position except TEST and STBY. */
export function transponderReplying(state: TransponderState): boolean {
  return state.mode >= 2;
}
