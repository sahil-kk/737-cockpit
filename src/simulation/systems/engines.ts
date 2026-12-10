import type { EngineState } from "../AircraftState";

export function setThrottle(state: EngineState, engineIndex: 0 | 1, value: number): EngineState {
  if (![0, 1].includes(engineIndex) || !Number.isFinite(value)) return state;
  const throttle: [number, number] = [...state.throttle];
  throttle[engineIndex] = Math.max(0, Math.min(100, value));
  return { ...state, throttle };
}
