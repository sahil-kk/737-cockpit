import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { initialAircraftState } from '@/simulation/AircraftState';
import { setStandbyPowerMode, standbyBusPowered } from '@/simulation/systems/electrical';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { frontPanelData } from './frontPanelData';

beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

describe('black three-position standby power toggle', () => {
  it('selects BAT / OFF / AUTO independently and cycles in both directions', () => {
    for (const [value, mode] of ['BAT', 'OFF', 'AUTO'].entries()) {
      for (let repeat = 0; repeat < 2; repeat++) {
        operateControl(useAircraftStore.getState(), 'STANDBY_POWER', value);
        const s = useAircraftStore.getState();
        expect(s.electrical.standbyPowerMode).toBe(mode);
        expect(s.electrical.standbyPowerOn).toBe(mode !== 'OFF');
        expect(controlValue(s, 'STANDBY_POWER')).toBe(value);
        expect(nextControlValue(s, 'STANDBY_POWER', value)).toBe((value + 1) % 3);
        expect(nextControlValue(s, 'STANDBY_POWER', value, 1, true)).toBe((value + 2) % 3);
      }
    }
  });
  it('OFF disconnects standby power even with normal aircraft power available', () => {
    const s = useAircraftStore.getState();
    s.toggleGroundPower(); s.setStandbyPowerMode('OFF');
    expect(frontPanelData(useAircraftStore.getState())).toMatchObject({ powered: true, standbyPowered: false, clockPowered: true });
  });
  it('BAT feeds standby from the installed battery independently of the battery switch', () => {
    useAircraftStore.getState().setStandbyPowerMode('BAT');
    expect(frontPanelData(useAircraftStore.getState())).toMatchObject({ powered: false, standbyPowered: true });
    expect(useAircraftStore.getState().electrical.busPowered).toBe(false);
  });
  it('AUTO uses available normal/backup power, not selection alone', () => {
    const s = useAircraftStore.getState();
    s.setStandbyPowerMode('AUTO');
    expect(standbyBusPowered(useAircraftStore.getState().electrical)).toBe(false);
    s.toggleBattery();
    expect(standbyBusPowered(useAircraftStore.getState().electrical)).toBe(true);
    s.toggleBattery(); s.toggleGroundPower();
    expect(standbyBusPowered(useAircraftStore.getState().electrical)).toBe(true);
    s.toggleGroundPower();
    expect(standbyBusPowered(useAircraftStore.getState().electrical)).toBe(false);
  });
  it('rejects invalid requests without changing state', () => {
    const s = useAircraftStore.getState();
    operateControl(s, 'STANDBY_POWER', 3);
    expect(controlValue(useAircraftStore.getState(), 'STANDBY_POWER')).toBe(1);
    const input = initialAircraftState.electrical;
    expect(setStandbyPowerMode(input, 'AUTO')).not.toBe(input);
    expect(input.standbyPowerMode).toBe('OFF');
  });
  it('exports a black stem/tip toggle with lateral rotation, not a translating paddle', () => {
    const b = readFileSync('public/models/reference-overhead.glb');
    const gltf = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
    const root = gltf.nodes.find((n: { name: string }) => n.name === 'CTRL_STANDBY_POWER');
    expect(root.extras).toMatchObject({ controlType: 'toggle', detentAxis: 'y',
      detentLabels: ['BAT', 'OFF', 'AUTO'], minimum: 0, maximum: 2 });
    const [bat, off, auto] = root.extras.detentAngles;
    const tipX = (angle: number) => new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), angle).x;
    expect(tipX(bat)).toBeLessThan(0); expect(off).toBe(0); expect(tipX(auto)).toBeGreaterThan(0);
    expect((auto - bat) * 180 / Math.PI).toBeCloseTo(31);
    expect(gltf.nodes.some((n: { name: string }) => n.name === 'STANDBY_SELECTOR_HANDLE')).toBe(false);
    const tip = gltf.nodes.find((n: { name: string }) => n.name === 'STANDBY_SELECTOR_BLACK_TIP');
    expect(root.children).toContain(gltf.nodes.indexOf(tip));
    const material = gltf.materials[gltf.meshes[tip.mesh].primitives[0].material];
    expect(Math.max(...material.pbrMetallicRoughness.baseColorFactor.slice(0, 3))).toBeLessThan(.025);
  });
});
