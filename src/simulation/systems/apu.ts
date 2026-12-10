import type { ElectricalState } from "../AircraftState";
import { deriveBus } from "./electrical";

/** Typical NG APU start: inlet door, start, acceleration to 95% and
 * generator ready take about a minute (training figure, not a certified limit). */
export const APU_START_DURATION = 60;

export function setApuSwitch(state: ElectricalState, on: boolean): ElectricalState {
  if (on) {
    if (!state.batteryOn || state.apuSwitchOn) return state;
    return { ...state, apuSwitchOn: true, apuPhase: "starting", apuStartElapsed: 0, apuFault: false };
  }
  return deriveBus({
    ...state,
    apuSwitchOn: false,
    apuPhase: "off",
    apuStartElapsed: 0,
    apuGeneratorOn: false,
    apuGenerator2On: false,
  });
}

/** Automatic protective shutdown (fuel starvation or detected APU fire). The
 * FAULT light latches until the APU switch is selected OFF. */
export function apuProtectiveShutdown(state: ElectricalState): ElectricalState {
  return { ...setApuSwitch(state, false), apuFault: true };
}

export function tickApu(state: ElectricalState, delta: number): ElectricalState {
  if (!Number.isFinite(delta) || delta <= 0) return state;
  if (state.apuPhase !== "starting") return state;
  if (!state.busPowered) return setApuSwitch(state, false);

  const elapsed = state.apuStartElapsed + delta;
  if (elapsed >= APU_START_DURATION) {
    return deriveBus({
      ...state,
      apuPhase: "running",
      apuStartElapsed: APU_START_DURATION,
      apuGeneratorOn: false,
      apuGenerator2On: false,
    });
  }
  return { ...state, apuStartElapsed: elapsed };
}
