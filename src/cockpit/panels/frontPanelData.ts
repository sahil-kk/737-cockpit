import type { AircraftState } from '@/simulation/AircraftState';
import { FLAP_DETENTS } from '@/simulation/AircraftState';
import { FUEL_PUMPS, fuelPumpHasPressure } from '@/simulation/systems/fuel';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { engineIndications } from '@/simulation/systems/instruments';
import { AUTOBRAKE_DETENTS, GEAR_DETENTS } from '@/simulation/systems/flightControls';
import { standbyBusPowered } from '@/simulation/systems/electrical';
import { navigationSources } from '@/simulation/systems/navigation';
import { fireDetection } from '@/simulation/systems/fireProtection';
import { doorLights, flightDeckDoorLights } from '@/simulation/systems/cabinSystems';
import { electricalLoads } from '@/simulation/systems/electricalLoads';

/** The displays consume the same derived outputs as the overhead annunciators.
 * No independent engine/pressure calculations belong in the renderer. */
export function frontPanelData(state: AircraftState) {
  const outputs = overheadOutputs(state);
  const controls = state.overhead.controls;
  const engines = engineIndications(state);
  const sources = navigationSources(state);
  const fire = fireDetection(state);
  const doorsOpen = Object.values(doorLights(state)).some(Boolean) || flightDeckDoorLights(state).lockFail;
  const elec = electricalLoads(state).power;
  // ELEC system annunciator: any TR or DC bus lost while AC is available.
  const elecFault = outputs.ac && (!elec.tr.every(Boolean) || !elec.dcBus1 || !elec.dcBus2);
  return {
    fireWarn: fire.fireWarn,
    fire,
    doorsOpen,
    elecFault,
    crewOxygenPsi: state.oxygen.crewBottlePsi,
    powered: outputs.ac,
    captainPowered: outputs.ac1,
    foPowered: outputs.ac2,
    standbyPowered: standbyBusPowered(state.electrical),
    clockPowered: outputs.dc,
    outputs,
    controls,
    n2: state.overhead.n2,
    fuel: state.fuel.tankKg,
    totalFuel: Object.values(state.fuel.tankKg).reduce((sum, kg) => sum + kg, 0),
    pumps: FUEL_PUMPS.map((id) => ({ id, selected: state.fuel.pumps[id],
      pressure: fuelPumpHasPressure(state, id) })),
    apuPhase: state.electrical.apuPhase,
    flapSelection: FLAP_DETENTS[state.flightControls.flapIndex],
    gearSelection: GEAR_DETENTS[state.flightControls.gearPosition],
    autobrakeSelection: AUTOBRAKE_DETENTS[state.flightControls.autobrakeSelection],
    navigationSources: sources,
    irs: sources.irs.map(source => source === 1 ? outputs.irsLeft : outputs.irsRight),
    // Flight dynamics and oil sensors are not simulated.
    // null is intentionally rendered as a flag/dash, never a fabricated reading.
    airspeed: null, altitude: null, attitude: null, heading: null,
    n1: engines.map(e => e.n1), egt: engines.map(e => e.egt), fuelFlow: engines.map(e => e.ff),
    masterCaution: outputs.dc && (outputs.cabinWarning || fire.overheatDetector || doorsOpen || elecFault
      || outputs.stabOutOfTrim || state.electrical.apuFault ||
      (!!controls.hydElec1 && !outputs.hydA) || (!!controls.hydElec2 && !outputs.hydB) ||
      FUEL_PUMPS.some((id) => state.fuel.pumps[id] && !fuelPumpHasPressure(state, id))),
  };
}
export type FrontPanelData = ReturnType<typeof frontPanelData>;
