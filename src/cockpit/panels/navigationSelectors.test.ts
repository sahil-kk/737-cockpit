import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { initialAircraftState } from '@/simulation/AircraftState';
import { NAVIGATION_SELECTORS, navigationSources } from '@/simulation/systems/navigation';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { frontPanelData } from './frontPanelData';

// Instructor fast alignment with a correct present position keeps these legacy
// sequences short; latitude-dependent alignment is covered in irsRealTime.test.ts.
beforeEach(() => useAircraftStore.setState({ ...structuredClone(initialAircraftState), environment: { ...initialAircraftState.environment, irsFastAlign: true, irsEnteredPosition: { latitude: initialAircraftState.environment.latitude, longitude: initialAircraftState.environment.longitude } } }));

describe('navigation source toggles', () => {
  for (const id of NAVIGATION_SELECTORS) {
    it(`${id}: BOTH ON 1 / NORMAL / BOTH ON 2, independent of IRS alignment`, () => {
      expect(controlValue(useAircraftStore.getState(), id)).toBe(1);
      for (const value of [0, 1, 2]) {
        operateControl(useAircraftStore.getState(), id, value);
        const s = useAircraftStore.getState();
        expect(controlValue(s, id)).toBe(value);
        expect(nextControlValue(s, id, value)).toBe((value + 1) % 3);
        expect(nextControlValue(s, id, value, 1, true)).toBe((value + 2) % 3);
        expect(s.overhead.controls.irsLeft).toBe(0);
        expect(s.overhead.controls.irsRight).toBe(0);
      }
    });
  }
  it('routes both pilots independently for VHF NAV, IRS and FMC', () => {
    operateControl(useAircraftStore.getState(), 'vhfNav', 0);
    operateControl(useAircraftStore.getState(), 'irsSource', 2);
    expect(navigationSources(useAircraftStore.getState())).toEqual({ vhfNav: [1, 1], irs: [2, 2], fmc: [1, 2] });
  });
  it('uses the selected IRS availability without inventing a navigation solution', () => {
    const s = useAircraftStore.getState();
    s.toggleGroundPower(); s.setOverhead('irsLeft', 2); s.tickSystems(60);
    expect(frontPanelData(useAircraftStore.getState()).irs).toEqual([true, false]);
    operateControl(useAircraftStore.getState(), 'irsSource', 0);
    expect(frontPanelData(useAircraftStore.getState()).irs).toEqual([true, true]);
    operateControl(useAircraftStore.getState(), 'irsSource', 2);
    expect(frontPanelData(useAircraftStore.getState()).irs).toEqual([false, false]);
    expect(frontPanelData(useAircraftStore.getState()).heading).toBeNull();
  });
  it('exports exactly three round-socket lateral toggles, not flat paddles or overlaid handles', () => {
    const b = readFileSync('public/models/reference-overhead.glb');
    const gltf = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
    for (const id of NAVIGATION_SELECTORS) {
      const root = gltf.nodes.find((n: { name: string }) => n.name === `CTRL_${id}`);
      expect(root.extras).toMatchObject({ controlType: 'toggle', detentAxis: 'y', minimum: 0, maximum: 2,
        detentLabels: ['BOTH ON 1', 'NORMAL', 'BOTH ON 2'] });
      const [left, neutral, right] = root.extras.detentAngles;
      expect(neutral).toBe(0);
      const x = (angle: number) => new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), angle).x;
      expect(x(left)).toBeLessThan(0); expect(x(right)).toBeGreaterThan(0);
      expect((right-left)*180/Math.PI).toBeCloseTo(31);
      const tip = gltf.nodes.find((n: { name: string }) => n.name === `NAV_IVORY_TIP_${id}`);
      expect(root.children).toContain(gltf.nodes.indexOf(tip));
      expect(gltf.nodes.filter((n: { name: string }) => n.name === `NAV_IVORY_TIP_${id}`)).toHaveLength(1);
      expect(gltf.nodes.some((n: { name: string }) => n.name === `NAV_SOCKET_${id}`)).toBe(true);
      expect(gltf.nodes.some((n: { name: string }) => n.name === `NAV_HANDLE_${id}`)).toBe(false);
    }
    for (const name of ['CTRL_irsLeft', 'CTRL_irsRight', 'CTRL_oxygen', 'CTRL_passengerOxygen', 'STATIC_NAV_PIVOT_FMC']) {
      expect(gltf.nodes.some((n: { name: string }) => n.name === name)).toBe(false);
    }
  });
});
