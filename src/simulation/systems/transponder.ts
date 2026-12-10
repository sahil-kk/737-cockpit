import * as THREE from 'three';
import type { TransponderState } from "../AircraftState";

export function setXpdrDigit(state: TransponderState, digit: 1 | 2 | 3 | 4, value: number): TransponderState {
  if (![1, 2, 3, 4].includes(digit) || !Number.isInteger(value)) return state;
  const digits = [...state.digits] as [number, number, number, number];
  digits[digit - 1] = THREE.MathUtils.clamp(value, 0, 7);
  return { ...state, digits };
}

export function setXpdrMode(state: TransponderState, mode: 0 | 1 | 2): TransponderState {
  if (![0, 1, 2].includes(mode)) return state;
  return { ...state, mode };
}

export function getXpdrCode(state: TransponderState): string {
  return state.digits.join("");
}

/** The display and selector share one source of truth. */
export function transponderReadout(state: TransponderState): string {
  return `CODE ${getXpdrCode(state)} MODE ${['STBY', 'ON', 'ALT'][state.mode]}`;
}
