import { beforeEach, expect, it } from 'vitest';
import { useAircraftStore } from './aircraftStore';
import { initialAircraftState } from '@/simulation/AircraftState';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { operateControl } from '@/cockpit/panels/controlBinding';

beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

it('performs an APU-powered engine start through the same actions as the cockpit controls', () => {
  const actions = useAircraftStore.getState();
  actions.toggleBattery();
  actions.setApuSwitch(true);
  actions.tickApu(60);
  actions.toggleApuGenerator();
  for (const control of ['apuBleed', 'isolation', 'start1', 'fuel1', 'hydEng1'] as const) {
    actions.setOverhead(control, 1);
  }
  for (let i = 0; i < 50; i++) actions.tickSystems(1);
  let state = useAircraftStore.getState();
  expect(state.overhead.n2[0]).toBe(60);
  expect(overheadOutputs(state).hydPressureA).toBe(3000);
  actions.setOverhead('fire1', 1);
  actions.tickSystems(45);
  state = useAircraftStore.getState();
  expect(state.overhead.n2[0]).toBe(0);
  expect(overheadOutputs(state).hydPressureA).toBe(0);
  actions.setOverhead('fireApu', 1);
  expect(useAircraftStore.getState().electrical.apuPhase).toBe('off');
  expect(useAircraftStore.getState().electrical.apuGeneratorOn).toBe(false);
});

it('transfers radio frequencies and binds quadrant controls to existing aircraft state', () => {
  const initial = useAircraftStore.getState();
  operateControl(initial, 'comSwap', 1);
  expect(useAircraftStore.getState().overhead.controls.comActive).toBe(initial.overhead.controls.comStandby);
  expect(useAircraftStore.getState().overhead.controls.comStandby).toBe(initial.overhead.controls.comActive);
  operateControl(useAircraftStore.getState(), 'throttle1', 65);
  operateControl(useAircraftStore.getState(), 'flaps', 5);
  expect(useAircraftStore.getState().engines.throttle[0]).toBe(65);
  expect(useAircraftStore.getState().flightControls.flapIndex).toBe(3);
});

it('ignores CDU keys when unpowered', () => {
  useAircraftStore.getState().pressFmcKey('E');
  expect(useAircraftStore.getState().fmc.scratchpad).toBe('');
  useAircraftStore.getState().toggleBattery();
  useAircraftStore.getState().pressFmcKey('E');
  expect(useAircraftStore.getState().fmc.scratchpad).toBe('');
  useAircraftStore.getState().toggleGroundPower();
  useAircraftStore.getState().pressFmcKey('E');
  expect(useAircraftStore.getState().fmc.scratchpad).toBe('E');
});

it('accepts independent CDU scratchpads into shared route fields only while powered', () => {
  const actions = useAircraftStore.getState();
  actions.pressFmcKey('ORIGIN', 'KJFK');
  expect(useAircraftStore.getState().fmc.origin).toBe('');
  actions.toggleGroundPower();
  actions.pressFmcKey('ORIGIN', 'KJFK');
  actions.pressFmcKey('DEST', 'KLAX');
  actions.pressFmcKey('CRZ', '35000');
  actions.pressFmcKey('EXEC', '');
  expect(useAircraftStore.getState().fmc.activeRoute).toEqual({ origin: 'KJFK', destination: 'KLAX', cruiseAltitude: 35000 });
});
