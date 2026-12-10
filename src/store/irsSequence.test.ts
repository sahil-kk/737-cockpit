import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { useAircraftStore } from './aircraftStore';
import { nextControlValue, operateControl } from '@/cockpit/panels/controlBinding';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const out = () => overheadOutputs(state());
// Instructor fast alignment with a correct present position keeps these legacy
// sequences short; latitude-dependent alignment is covered in irsRealTime.test.ts.
beforeEach(() => useAircraftStore.setState({ ...structuredClone(initialAircraftState), environment: { ...initialAircraftState.environment, irsFastAlign: true, irsEnteredPosition: { latitude: initialAircraftState.environment.latitude, longitude: initialAircraftState.environment.longitude } } }));

it('cycles real OFF/ALIGN/NAV/ATT detents in both directions', () => {
  for (const id of ['irsLeft', 'irsRight']) {
    let current = 0;
    for (const expected of [1, 2, 3, 0]) {
      current = nextControlValue(state(), id, current); select(id, current);
      expect(current).toBe(expected);
    }
    expect(nextControlValue(state(), id, 0, 1, true)).toBe(3);
  }
});

it('ALIGN accumulates but cannot provide NAV; switching to NAV preserves completed alignment', () => {
  select('GROUND_POWER', 1); select('irsLeft', 1); state().tickSystems(60);
  expect(state().overhead.irsElapsed).toEqual([60, 0]);
  expect(out()).toMatchObject({irsLeft: false, irsAlignLeft: true, irsRight: false});
  select('irsLeft', 2);
  expect(out()).toMatchObject({irsLeft: true, irsAlignLeft: false});
});

it('direct NAV aligns independently and ATT/OFF immediately invalidate navigation without waiting for a frame', () => {
  select('GROUND_POWER', 1); select('irsLeft', 2); select('irsRight', 2);
  state().tickSystems(30); expect(out()).toMatchObject({irsLeft: false, irsAlignLeft: true});
  state().tickSystems(30); expect(out()).toMatchObject({irsLeft: true, irsRight: true});
  select('irsLeft', 3);
  expect(out()).toMatchObject({irsLeft: false, irsRight: true, irsAttLeft: true});
  expect(state().overhead.irsElapsed[0]).toBe(0);
  select('irsLeft', 2); state().tickSystems(1); expect(out().irsLeft).toBe(false);
  select('irsRight', 0); expect(out().irsRight).toBe(false);
  expect(state().overhead.irsElapsed[1]).toBe(0);
});

it('cannot use alignment timers alone to engage CMD with selectors OFF or ATT', () => {
  select('GROUND_POWER', 1); select('hydElec1', 1); select('hydElec2', 1);
  useAircraftStore.setState(s => ({overhead: {...s.overhead, irsElapsed: [60, 60]}}));
  select('autopilot', 1); expect(out().autopilot).toBe(false);
});

it('power loss resets only the affected IRS, source routing never operates its mode selector', () => {
  select('GROUND_POWER', 1); select('irsLeft', 2); select('irsRight', 2); state().tickSystems(60);
  select('irsSource', 0); expect(state().overhead.controls).toMatchObject({irsLeft: 2, irsRight: 2});
  select('GROUND_POWER', 0); state().tickSystems(.1);
  expect(state().overhead.irsElapsed).toEqual([0, 0]);
  select('GROUND_POWER', 1); expect(out().irsLeft).toBe(false);
});

it('rejects fractional and nonfinite IRS detents', () => {
  for (const value of [.5, NaN, Infinity]) select('irsLeft', value);
  expect(state().overhead.controls.irsLeft).toBe(0);
});
