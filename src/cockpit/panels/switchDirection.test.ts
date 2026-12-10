import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { initialAircraftState } from '@/simulation/AircraftState';
import { OVERHEAD_DEFAULTS, overheadOutputs } from '@/simulation/systems/overhead';
import { FUEL_PUMPS } from '@/simulation/systems/fuel';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { toggleAngle } from './toggleMotion';

interface Control { name: string; extras?: { controlId?: string; controlType?: string; controlSubType?: string; detentAngles?: number[]; detentLabels?: string[]; minimum?: number; maximum?: number } }
const nodes = (path: string): Control[] => {
  const b = readFileSync(path);
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).nodes;
};
const overhead = [...nodes('public/models/reference-overhead.glb'), ...nodes('public/models/fuel-pump-reference.glb')]
  .filter(n => n.extras?.controlId);
const electrical = ['BATTERY', 'STANDBY_POWER', 'GROUND_POWER', 'BUS_TRANSFER', 'APU_GENERATOR','GENERATOR_1','GENERATOR_2'];
const select = (id: string, value: number) => operateControl(useAircraftStore.getState(), id, value);
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

describe('switch position and selection audit', () => {
  const front = nodes('public/models/front-panel.glb').filter(n => n.extras?.controlSubType === 'latching');
  const pedestal = ['fuel1', 'fuel2', 'fire1', 'fire2', 'fireApu', 'radioTransmit', 'speaker', 'parkingBrake'];
  for (const id of [...front.map(n => n.extras!.controlId!), ...pedestal]) {
    it(`${id}: front/pedestal latching selection works both ways`, () => {
      // Fire switches are solenoid-locked without a warning; hold OVERRIDE.
      if (id.startsWith('fire')) select('fireOverride', 1);
      for (const value of [1, 1, 0, 0, 1, 0]) {
        select(id, value);
        expect(controlValue(useAircraftStore.getState(), id)).toBe(value);
      }
    });
  }
  it('moves the exported handle toward the lower ON legend, never the upper OFF legend', () => {
    const tip = (active: boolean) => new Vector3(0, 0, 1).applyAxisAngle(new Vector3(1, 0, 0), toggleAngle(active));
    expect(tip(false).y).toBeGreaterThan(0);
    expect(tip(true).y).toBeLessThan(0);
    expect((toggleAngle(true) - toggleAngle(false)) * 180 / Math.PI).toBeCloseTo(31);
  });
  for (const node of overhead) {
    const { controlId: id, detentAngles: angles, detentLabels: labels } = node.extras!;
    if (labels?.[0] === 'OFF' && labels?.[1] === 'ON') {
      it(`${id}: OFF above ON in the actual exported detents`, () => {
        expect(angles![0]).toBeLessThan(angles![1]);
      });
    }
    if (!id || id === 'APU_START' || (node.extras?.maximum ?? 1) > 1 || node.extras?.controlType === 'rotary') continue;
    it(`${id}: ON → OFF → ON, including repeated selections`, () => {
      expect(id in OVERHEAD_DEFAULTS || id === 'beacon' || electrical.includes(id) || FUEL_PUMPS.includes(id as typeof FUEL_PUMPS[number])).toBe(true);
      if (id === 'APU_GENERATOR') {
        useAircraftStore.getState().toggleBattery();
        select('APU_START', 2);
        useAircraftStore.getState().tickApu(60);
      }
      if (id === 'GENERATOR_1' || id === 'GENERATOR_2') {
        useAircraftStore.setState(s=>({overhead:{...s.overhead,n2:[60,60],controls:{...s.overhead.controls,fuel1:1,fuel2:1}}}));
      }
      select(id, 1); expect(controlValue(useAircraftStore.getState(), id)).toBe(1);
      select(id, 1); expect(controlValue(useAircraftStore.getState(), id)).toBe(1);
      select(id, 0); expect(controlValue(useAircraftStore.getState(), id)).toBe(0);
      select(id, 0); expect(controlValue(useAircraftStore.getState(), id)).toBe(0);
      select(id, 1); expect(controlValue(useAircraftStore.getState(), id)).toBe(1);
    });
  }
  for (const id of ['pack1', 'pack2', 'isolation', 'emerExitLights', 'noSmoking', 'fastenBelts']) {
    it(`${id}: all three printed positions are reachable in both directions`, () => {
      const control = overhead.find(n => n.extras?.controlId === id)!.extras!;
      expect(control.detentAngles).toHaveLength(3);
      expect(control.detentLabels).toHaveLength(3);
      for (const value of [0, 1, 2]) {
        select(id, value);
        expect(controlValue(useAircraftStore.getState(), id)).toBe(value);
        expect(nextControlValue(useAircraftStore.getState(), id, value)).toBe((value + 1) % 3);
        expect(nextControlValue(useAircraftStore.getState(), id, value, 1, true)).toBe((value + 2) % 3);
      }
    });
  }
  it('does not energize switched equipment when its switch is OFF', () => {
    const s = useAircraftStore.getState();
    s.toggleGroundPower();
    useAircraftStore.setState(state => ({ overhead: { ...state.overhead, n2: [60, 60] } }));
    for (const id of ['bleed1', 'bleed2', 'isolation', 'hydEng1', 'hydEng2', 'hydElec1', 'hydElec2',
      'windowHeat1', 'windowHeat2', 'probeHeat', 'wingIce', 'engineIce1', 'engineIce2',
      'pack1', 'pack2', 'trimAir', 'landingLights', 'taxiMode', 'positionLightMode', 'beacon', 'logoLight',
      'wingLight', 'wheelWellLight', 'runwayTurnoffLeft', 'runwayTurnoffRight']) select(id, 1);
    const on = overheadOutputs(useAircraftStore.getState());
    for (const key of ['hydA', 'hydB', 'windowHeat1', 'windowHeat2', 'probeHeat', 'engineIce1', 'engineIce2',
      'wingIce', 'pack1', 'pack2', 'trimAir', 'landingLights', 'taxiLight', 'navigationLights', 'beacon',
      'logoLight', 'wingLight', 'wheelWellLight', 'runwayTurnoff'] as const) expect(on[key], key).toBe(true);
    for (const node of overhead) if (node.extras?.controlId) select(node.extras.controlId, 0);
    const off = overheadOutputs(useAircraftStore.getState());
    for (const key of ['hydA', 'hydB', 'windowHeat1', 'windowHeat2', 'probeHeat', 'engineIce1', 'engineIce2',
      'wingIce', 'pack1', 'pack2', 'trimAir', 'landingLights', 'taxiLight', 'navigationLights', 'strobe', 'beacon',
      'logoLight', 'wingLight', 'wheelWellLight', 'runwayTurnoff'] as const) expect(off[key], key).toBe(false);
  });
});
