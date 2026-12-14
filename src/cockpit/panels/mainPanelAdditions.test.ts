import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from '@/store/aircraftStore';
import { frontPanelData } from './frontPanelData';
import { operateControl } from './controlBinding';

const outputs = () => frontPanelData(useAircraftStore.getState()).outputs;
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

function glbNames(path: string): string[] {
  const buffer = readFileSync(path);
  const json = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)).toString());
  return json.nodes.map((n: { name?: string }) => n.name ?? '');
}

describe('main panel additions', () => {
  it('lights the F/D MA light on the master side only, with AC power', () => {
    const s = useAircraftStore.getState();
    s.setOverhead('flightDirector', 1);
    s.setOverhead('flightDirectorFo', 1);
    expect(outputs()).toMatchObject({ fdMasterCaptain: false, fdMasterFo: false });
    s.toggleGroundPower();
    expect(outputs()).toMatchObject({ fdMasterCaptain: true, fdMasterFo: false });
    s.setOverhead('flightDirector', 0);
    expect(outputs()).toMatchObject({ fdMasterCaptain: false, fdMasterFo: true });
  });

  it('switches the ATC 1/2 and ALT SOURCE selectors between their two positions', () => {
    for (const id of ['xpdrAtc', 'xpdrAltSource'] as const) {
      expect(useAircraftStore.getState().overhead.controls[id]).toBe(0);
      operateControl(useAircraftStore.getState(), id, 1);
      expect(useAircraftStore.getState().overhead.controls[id]).toBe(1);
      operateControl(useAircraftStore.getState(), id, 0);
      expect(useAircraftStore.getState().overhead.controls[id]).toBe(0);
    }
  });

  it('models the MA lights, selector legends, NG centre panel items and the green trim band', () => {
    const front = glbNames('public/models/front-panel.glb');
    for (const name of ['FD captain MA lens', 'FD FO MA lens', 'Fuel flow lever', 'MFD ENG button',
      'Anti skid inop lens', 'LE flaps ext lens', 'Captain takeoff config lens', 'FO stab out of trim lens',
      'Ground proximity panel',
      'N1 set AUTO', 'Speed reference VREF']) expect(front).toContain(name);
    expect(front.some(n => n.startsWith('Lower FUEL FLOW'))).toBe(false);
    const quadrant = glbNames('public/models/throttle-quadrant.glb');
    expect(quadrant.filter(n => n.startsWith('Stabilizer trim green band'))).toHaveLength(12);
  });
});
