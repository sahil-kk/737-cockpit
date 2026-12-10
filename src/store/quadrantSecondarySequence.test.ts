import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { controlValue, nextControlValue, operateControl } from '@/cockpit/panels/controlBinding';
import { overheadOutputs } from '@/simulation/systems/overhead';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));
const hydraulic = () => {select('GROUND_POWER', 1); select('hydElec1', 1); select('hydElec2', 1);};

it('reverse handles cannot lift with forward thrust selected, and lift blocks forward throttle', () => {
  select('throttle1', 50); select('reverse1', 1); expect(state().overhead.controls.reverse1).toBe(0);
  select('throttle1', 0); select('reverse1', 1); select('throttle1', 50);
  expect(state().engines.throttle[0]).toBe(0);
  select('throttle2', 50); expect(state().engines.throttle[1]).toBe(50);
});

it('reverser actuators require their own hydraulics and DC, then deploy and stow independently', () => {
  select('reverse1', 1); select('reverse2', 1); state().tickSystems(5);
  expect(state().overhead.reverserPosition).toEqual([0, 0]);
  hydraulic(); state().tickSystems(3);
  expect(state().overhead.reverserPosition).toEqual([1, 1]);
  expect(overheadOutputs(state())).toMatchObject({reverse1: true, reverse2: true});
  select('reverse1', 0); state().tickSystems(1);
  expect(state().overhead.reverserPosition[0]).toBeCloseTo(.5);
  select('throttle1', 25); expect(state().engines.throttle[0]).toBe(0);
  state().tickSystems(2); select('throttle1', 25); expect(state().engines.throttle[0]).toBe(25);
  expect(state().overhead.reverserPosition[1]).toBe(1);
});

it('loss of hydraulic pressure holds rather than inventing unpowered actuator travel', () => {
  hydraulic(); select('reverse1', 1); state().tickSystems(1);
  const held = state().overhead.reverserPosition[0];
  select('hydElec1', 0); state().tickSystems(5);
  expect(state().overhead.reverserPosition[0]).toBe(held);
  select('reverse1', 0); state().tickSystems(5); expect(state().overhead.reverserPosition[0]).toBe(held);
  select('hydElec1', 1); state().tickSystems(3); expect(state().overhead.reverserPosition[0]).toBe(0);
});

it('manual wheels are linked and remain available without power and with both electric cutouts', () => {
  select('trimMainCutout', 1); select('trimAutopilotCutout', 1);
  select('trimWheelLeft', 8); expect(controlValue(state(), 'trimWheelRight')).toBe(8);
  const value = nextControlValue(state(), 'trimWheelRight', 8, 1, true);
  select('trimWheelRight', value); expect(controlValue(state(), 'trimWheelLeft')).toBe(7.5);
});

it('main-electric cutout inhibits motor trim, manual trim remains independent, and limits are enforced', () => {
  select('electricTrim', 1); state().tickSystems(5); expect(state().overhead.controls.stabilizerTrim).toBe(5);
  select('GROUND_POWER', 1); state().tickSystems(5); expect(state().overhead.controls.stabilizerTrim).toBeCloseTo(6);
  select('trimMainCutout', 1); state().tickSystems(5); expect(state().overhead.controls.stabilizerTrim).toBeCloseTo(6);
  select('trimMainCutout', 0); state().tickSystems(100); expect(state().overhead.controls.stabilizerTrim).toBe(15);
  select('electricTrim', -1); state().tickSystems(100); expect(state().overhead.controls.stabilizerTrim).toBe(0);
  select('electricTrim', 0); state().tickSystems(5); expect(state().overhead.controls.stabilizerTrim).toBe(0);
});
