import type { AircraftState } from '../AircraftState';
import { aircraftElectricalState, electricalPower } from './electrical';
import { cargoFireDetection } from './fireProtection';

export const WXR_MODES = ['TEST', 'WX', 'WX/T', 'MAP'] as const;
export const CARGO_DET_DETENTS = ['A', 'NORM', 'B'] as const;

/** Derived lights and annunciations of the aft (P8) pedestal modules that are
 * not covered by overheadOutputs. All heads are simplified to the modelled DC
 * bus; individual radio power sources and receiver signals are not simulated. */
export function pedestalOutputs(aircraft: AircraftState) {
  const dc = electricalPower(aircraftElectricalState(aircraft)).dc;
  const c = aircraft.overhead.controls;
  const cargo = cargoFireDetection(aircraft);
  return {
    dc,
    /** Lit legend of the selected weather radar mode (no radar returns are drawn). */
    wxrMode: dc ? WXR_MODES[c.wxrMode] ?? null : null,
    foTransmit: dc && !!c.foTransmit,
    foSpeaker: dc && !!c.foSpeaker,
    cargoWarningFwd: cargo.warning.fwd,
    cargoWarningAft: cargo.warning.aft,
    cargoArmedFwd: cargo.armed.fwd,
    cargoArmedAft: cargo.armed.aft,
    cargoDischarged: cargo.discharged,
    cargoDetectorFault: cargo.detectorFault,
    /** EVAC light flashes while the command is on; the horn sounds until HORN SHUTOFF. */
    evacLight: dc && !!c.evacCommand,
    evacHorn: dc && !!c.evacCommand && !c.evacHornShutoff,
  };
}
