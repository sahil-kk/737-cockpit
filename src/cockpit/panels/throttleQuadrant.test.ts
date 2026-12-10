import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { initialAircraftState, FLAP_DETENTS } from '@/simulation/AircraftState';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';

const nodes = (path: string) => {
  const b = readFileSync(path);
  return JSON.parse(b.toString('utf8', 20, 20+b.readUInt32LE(12))).nodes as
    { name: string; extras?: { controlId?: string; maximum?: number } }[];
};
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));
describe('reference-guided quadrant checkpoint', () => {
  it('exports independently bound primary, reverse, trim-wheel and cutout controls', () => {
    const n = nodes('public/models/throttle-quadrant.glb');
    expect(n.filter(o => o.extras?.controlId).map(o => o.extras!.controlId).sort())
      .toEqual(['atDisengage','atDisengage','flaps','fuel1','fuel2','reverse1','reverse2','speedBrake','throttle1','throttle2',
        'trimAutopilotCutout','trimMainCutout','trimWheelLeft','trimWheelRight']);
    for (const name of ['Quadrant arched top deck','Stabilizer trim wheel -1','Stabilizer trim wheel 1',
      'Reverse paddle throttle1','Reverse paddle throttle2','GRIP_flaps','GRIP_speedBrake']) {
      expect(n.some(o => o.name === name), name).toBe(true);
    }
  });
  for (const id of ['throttle1','throttle2','flaps','speedBrake']) {
    it(`${id} preserves existing selections and supports backward travel`, () => {
      const step = id.startsWith('throttle') ? 5 : 1;
      const s=useAircraftStore.getState();
      const initial=controlValue(s,id);
      operateControl(s,id,nextControlValue(s,id,initial,step));
      const advanced=controlValue(useAircraftStore.getState(),id);
      expect(advanced).toBeGreaterThan(initial);
      operateControl(useAircraftStore.getState(),id,nextControlValue(useAircraftStore.getState(),id,advanced,step,true));
      expect(controlValue(useAircraftStore.getState(),id)).toBe(initial);
    });
  }
  it('visits the nine printed flap detents without treating degrees as indices', () => {
    for (const value of FLAP_DETENTS) {
      operateControl(useAircraftStore.getState(),'flaps',value);
      expect(controlValue(useAircraftStore.getState(),'flaps')).toBe(value);
      expect(FLAP_DETENTS.indexOf(value)).toBeGreaterThanOrEqual(0);
    }
  });
  it('exports both seats with tracks, harnesses, armrests and open lifting frames', () => {
    const n=nodes('public/models/cockpit-shell.glb');
    for (const side of ['Captain','FirstOfficer']) {
      for (const part of ['seat floor track','seat lifting diagonal','seat headrest','seat armrest pad','seat shoulder buckle']) {
        expect(n.some(o => o.name.startsWith(`${side} ${part}`))).toBe(true);
      }
      expect(n.some(o => o.name === `${side} seat pedestal`)).toBe(false);
    }
  });
});

it('A/T disengage switch on the thrust lever releases A/T ARM', () => {
  const s = useAircraftStore.getState();
  s.setOverhead('autothrottle', 1);
  operateControl(useAircraftStore.getState(), 'atDisengage', 1);
  expect(useAircraftStore.getState().overhead.controls.autothrottle).toBe(0);
});
