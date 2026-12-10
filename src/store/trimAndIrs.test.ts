import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';
import { irsAlignmentSeconds, overheadOutputs } from '@/simulation/systems/overhead';
import { parseIrsPosition } from '@/simulation/systems/fmc';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const out = () => overheadOutputs(state());
const trim = () => state().overhead.controls.stabilizerTrim;
const advance = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) state().tickSystems(.1); };
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

const autopilotReady = () => {
  useAircraftStore.setState(s => ({ environment: { ...s.environment, irsFastAlign: true,
    irsEnteredPosition: { latitude: s.environment.latitude, longitude: s.environment.longitude } } }));
  select('GROUND_POWER', 1); select('hydElec1', 1); select('hydElec2', 1);
  select('irsLeft', 2); select('irsRight', 2); advance(61);
};

it('split yoke trim: one switch alone does nothing; both together trim at the flap-dependent rate', () => {
  select('GROUND_POWER', 1);
  const start = trim();
  state().setYokeTrim('captain', 0, 1); advance(2);
  expect(trim()).toBe(start);
  state().setYokeTrim('captain', 1, 1); advance(2);
  expect(trim()).toBeCloseTo(start + .4, 5);
  state().setYokeTrim('captain', 0, -1); advance(1);
  expect(trim()).toBeCloseTo(start + .4, 5);
  state().setYokeTrim('captain', 0, 0); state().setYokeTrim('captain', 1, 0);
  select('flaps', 5); state().setYokeTrim('fo', 0, -1); state().setYokeTrim('fo', 1, -1); advance(1);
  expect(trim()).toBeCloseTo(start, 5);
});

it('captain wheel has priority; the main cutout stops wheel trim', () => {
  select('GROUND_POWER', 1);
  const start = trim();
  state().setYokeTrim('captain', 0, 1); state().setYokeTrim('captain', 1, 1);
  state().setYokeTrim('fo', 0, -1); state().setYokeTrim('fo', 1, -1);
  advance(1); expect(trim()).toBeGreaterThan(start);
  select('trimMainCutout', 1); const held = trim(); advance(2);
  expect(trim()).toBe(held);
});

it('wheel trim disengages the autopilot; column force in CMD reverts to CWS and the AP trims', () => {
  autopilotReady();
  select('autopilot', 1); advance(.2);
  expect(out().autopilot).toBe(true);
  state().setPilotInputs({ pitch: .6, roll: 0, rudder: 0, brakes: [0, 0] }); advance(.2);
  expect(state().overhead.controls).toMatchObject({ autopilot: 0, cwsA: 1 });
  const start = trim(); advance(5);
  expect(trim()).toBeGreaterThan(start);
  state().setYokeTrim('captain', 0, -1); state().setYokeTrim('captain', 1, -1); advance(.2);
  expect(state().overhead.controls).toMatchObject({ autopilot: 0, cmdB: 0, cwsA: 0, cwsB: 0 });
});

it('the autopilot trim cutout stops AP trim and lights STAB OUT OF TRIM', () => {
  autopilotReady();
  select('cwsA', 1); select('trimAutopilotCutout', 1);
  state().setPilotInputs({ pitch: .6, roll: 0, rudder: 0, brakes: [0, 0] });
  const start = trim(); advance(3);
  expect(trim()).toBe(start);
  expect(out().stabOutOfTrim).toBe(true);
  state().disengageAutopilot();
  expect(out().stabOutOfTrim).toBe(false);
});

it('IRS alignment is latitude dependent and needs a valid present position for NAV', () => {
  expect(irsAlignmentSeconds({ ...state(), environment: { ...state().environment, latitude: 0 } })).toBe(300);
  expect(irsAlignmentSeconds({ ...state(), environment: { ...state().environment, latitude: 78.25 } })).toBe(1020);
  expect(irsAlignmentSeconds({ ...state(), environment: { ...state().environment, latitude: 80 } })).toBe(Infinity);
  const time = irsAlignmentSeconds(state());
  expect(time).toBeGreaterThan(500); expect(time).toBeLessThan(700);
  select('GROUND_POWER', 1); select('irsLeft', 2);
  advance(time - 5);
  expect(out()).toMatchObject({ irsAlignLeft: true, irsLeft: false, irsAlignFlashLeft: false });
  advance(6);
  // Aligned without a position: ALIGN flashes and NAV is not available.
  expect(out()).toMatchObject({ irsLeft: false, irsAlignFlashLeft: true });
  state().pressFmcKey('POS', 'N4727W12218');
  expect(state().fmc.message).toBe('IRS POS SET');
  expect(out()).toMatchObject({ irsLeft: true, irsAlignFlashLeft: false });
  // A position more than 1° away is rejected by the IRS comparison.
  state().pressFmcKey('POS', 'N4027W12218');
  expect(out()).toMatchObject({ irsLeft: false, irsAlignFlashLeft: true });
});

it('parses CDU present-position entries and rejects malformed ones', () => {
  expect(parseIrsPosition('N4727W12218')).toEqual({ latitude: 47 + 27 / 60, longitude: -(122 + 18 / 60) });
  expect(parseIrsPosition('S3356E15110')).toEqual({ latitude: -(33 + 56 / 60), longitude: 151 + 10 / 60 });
  for (const bad of ['', 'N47W122', 'N4760W12218', 'X4727W12218', 'N9500W12218']) expect(parseIrsPosition(bad)).toBeNull();
  select('GROUND_POWER', 1);
  state().pressFmcKey('POS', 'N47W122');
  expect(state().fmc.message).toBe('INVALID ENTRY');
  expect(state().environment.irsEnteredPosition).toBeNull();
});
