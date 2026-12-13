import type { AircraftState } from "../AircraftState";
import { engineN1, overheadOutputs } from './overhead';
import { engineFeedTank, engineFuelFlowPph } from './fuel';

/** Shared simplified ground-running indications, independently for each engine.
 * Oil sensors and flight dynamics have no model and are not inferred here. */
export function engineIndications(aircraft: AircraftState) {
  const outputs = overheadOutputs(aircraft);
  return ([0, 1] as const).map((i) => {
    const c = aircraft.overhead.controls;
    const running = (i === 0 ? outputs.engine1 && c.fuel1 : outputs.engine2 && c.fuel2)
      && engineFeedTank(aircraft, i) !== null;
    const throttle = aircraft.engines.throttle[i];
    // N1 and EGT come from the spooling N2 and the EGT state, so they rise and
    // fall gradually through start, thrust changes and shutdown.
    return { n1: engineN1(aircraft.overhead.n2[i]), n2: aircraft.overhead.n2[i],
      egt: aircraft.overhead.egt[i], ff: running ? engineFuelFlowPph(throttle) : 0,
      thrust: running ? throttle : 0 };
  });
}

export interface EngineDisplayState {
  n1: number;
  n2: number;
  egt: number;
  ff: number;
  oilPress: number;
  oilTemp: number;
  oilQty: number;
  vib: number;
  thrust: number;
  reverser: "deployed" | "stowed";
  atMode: "ARM" | "HOLD" | "SPD" | "THR" | "CLB" | "CRZ" | "IDLE" | "";
  atActive: boolean;
  fdMode: string;
  apMode: string;
}

export const initialEngineDisplay: EngineDisplayState = {
  n1: 0, n2: 0, egt: 0, ff: 0, oilPress: 0, oilTemp: 0, oilQty: 100,
  vib: 0, thrust: 0, reverser: "stowed", atMode: "", atActive: false,
  fdMode: "", apMode: "",
};

type AtMode = EngineDisplayState['atMode'];

export function updateEngineDisplay(state: EngineDisplayState, aircraft: AircraftState): EngineDisplayState {
  const outputs = overheadOutputs(aircraft);
  const [engine] = engineIndications(aircraft);
  const at = outputs.autothrottle;
  let atMode: AtMode = "";
  // An armed A/T is not evidence of speed/thrust guidance or flight-director
  // commands. Do not fabricate SPD/THR FMA modes from button selections.
  if (at) atMode = "ARM";
  const fd = outputs.flightDirector || outputs.flightDirectorFo ? "FD" : "";
  const ap = outputs.autopilot ? "CMD A" : outputs.cmdB ? "CMD B"
    : outputs.cwsA ? "CWS A" : outputs.cwsB ? "CWS B" : "";
  return {
    ...engine, oilPress: state.oilPress, oilTemp: state.oilTemp, oilQty: state.oilQty,
    vib: state.vib, reverser: "stowed", atMode, atActive: !!at,
    fdMode: fd, apMode: ap,
  };
}

import type { InstrumentsState } from "../AircraftState";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function setPanelBrightness(state: InstrumentsState, value: number): InstrumentsState {
  if (!Number.isFinite(value)) return state;
  return { ...state, panelBrightness: clamp(value, 0, 100) };
}
