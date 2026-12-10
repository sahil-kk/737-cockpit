import type { FlightControlsState } from "../AircraftState";
import { FLAP_DETENTS } from '../AircraftState';

export const GEAR_DETENTS = ["DOWN", "OFF", "UP"] as const;
export const AUTOBRAKE_DETENTS = ["RTO", "OFF", "1", "2", "3", "MAX"] as const;

export type PilotInputs = Pick<FlightControlsState, "pitch" | "roll" | "rudder" | "brakes">;

const bounded = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0;

export function setPilotInputs(state: FlightControlsState, inputs: PilotInputs): FlightControlsState {
  const pitch = bounded(inputs.pitch, -1, 1);
  const roll = bounded(inputs.roll, -1, 1);
  const rudder = bounded(inputs.rudder, -1, 1);
  const brakes: [number, number] = [bounded(inputs.brakes[0], 0, 1), bounded(inputs.brakes[1], 0, 1)];
  if (state.pitch === pitch && state.roll === roll && state.rudder === rudder &&
      state.brakes[0] === brakes[0] && state.brakes[1] === brakes[1]) return state;
  return { ...state, pitch, roll, rudder, brakes };
}

export function setSpeedBrakeIndex(state: FlightControlsState, index: 0 | 1 | 2): FlightControlsState {
  if (!Number.isInteger(index) || index < 0 || index > 2) return state;
  return { ...state, speedBrakeIndex: index };
}

export function setFlapIndex(state: FlightControlsState, index: number): FlightControlsState {
  if (!Number.isInteger(index) || index < 0 || index >= FLAP_DETENTS.length) return state;
  return { ...state, flapIndex: index };
}

export function setGearPosition(state: FlightControlsState, position: 0 | 1 | 2): FlightControlsState {
  if (!Number.isInteger(position) || position < 0 || position > 2) return state;
  return { ...state, gearPosition: position };
}

/** Selector only: no braking or deceleration is modeled. */
export function setAutobrakeSelection(state: FlightControlsState, index: number): FlightControlsState {
  if (!Number.isInteger(index) || index < 0 || index >= AUTOBRAKE_DETENTS.length ||
      index === state.autobrakeSelection) return state;
  return { ...state, autobrakeSelection: index };
}
