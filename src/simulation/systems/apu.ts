import type { AircraftState, ElectricalState } from "../AircraftState";
import { aircraftElectricalState, deriveBus, electricalPower } from "./electrical";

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

/** APU EGT light-off: the starter has to spin the APU before fuel ignites. */
const APU_LIGHT_OFF_FRACTION = .12;
const APU_PEAK_START_FRACTION = .45;
export const APU_PEAK_START_EGT = 700;
export const APU_IDLE_EGT = 420;

/** Indicated APU EGT in °C (gauge range 0–1000). Approximate training shape:
 * nothing until light-off, a start peak near 700 °C, then settling to about
 * 420 °C at no-load idle. Generator and bleed load each raise it. These are
 * representative values, not certified 131-9B limits or a thermodynamic model.
 * The needle is unpowered (parks at 0) without DC power. */
export function apuEgt(state: ElectricalState, load: { dc: boolean; bleed: boolean; generatorBuses: number }): number {
  if (!load.dc) return 0;
  if (state.apuPhase === 'starting') {
    const t = state.apuStartElapsed / APU_START_DURATION;
    if (t < APU_LIGHT_OFF_FRACTION) return 0;
    if (t < APU_PEAK_START_FRACTION) {
      return APU_PEAK_START_EGT * (t - APU_LIGHT_OFF_FRACTION) / (APU_PEAK_START_FRACTION - APU_LIGHT_OFF_FRACTION);
    }
    return APU_PEAK_START_EGT - (APU_PEAK_START_EGT - APU_IDLE_EGT) * (t - APU_PEAK_START_FRACTION) / (1 - APU_PEAK_START_FRACTION);
  }
  if (state.apuPhase === 'running') return APU_IDLE_EGT + 35 * load.generatorBuses + (load.bleed ? 140 : 0);
  return 0;
}

/** Needle angle (radians, gauge-face convention) for an EGT reading: the
 * authored scale runs 0 at -128° to 1000 °C at +128°. */
export function apuEgtNeedleAngle(egt: number): number {
  const clamped = Math.max(0, Math.min(1000, egt));
  return (-128 + clamped * .256) * Math.PI / 180;
}

/** APU EGT for the whole aircraft: DC power, APU generator buses carried and APU bleed demand. */
export function aircraftApuEgt(aircraft: AircraftState): number {
  const e = aircraftElectricalState(aircraft);
  const power = electricalPower(e);
  const c = aircraft.overhead.controls;
  return apuEgt(e, {
    dc: power.dc,
    bleed: !!c.apuBleed && !c.fireApu,
    generatorBuses: power.transferSources.filter(source => source === 'APU').length,
  });
}
