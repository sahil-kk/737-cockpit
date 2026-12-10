import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';
import { fireDetection } from '@/simulation/systems/fireProtection';
import { APU_START_DURATION } from '@/simulation/systems/apu';
import { frontPanelData } from '@/cockpit/panels/frontPanelData';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const detect = () => fireDetection(state());
const advance = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) { state().tickApu(.1); state().tickSystems(.1); } };
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

it('an engine fire lights its handle, FIRE WARN and bell; detection needs DC', () => {
  state().setFire('engine1', true);
  expect(detect()).toMatchObject({ fire: { engine1: false }, fireWarn: false });
  select('BATTERY', 1);
  expect(detect()).toMatchObject({ fire: { engine1: true, engine2: false, apu: false }, fireWarn: true, bell: true,
    engineOverheat: [true, false] });
  expect(frontPanelData(state()).fireWarn).toBe(true);
});

it('fire switches stay locked until a warning or OVERRIDE', () => {
  select('BATTERY', 1);
  select('fire2', 1); expect(state().overhead.controls.fire2).toBe(0);
  state().setFire('engine2', true);
  select('fire2', 1); expect(state().overhead.controls.fire2).toBe(1);
  select('fire2', 0); state().setFire('engine2', false);
  select('fireOverride', 1); select('fire2', 1); expect(state().overhead.controls.fire2).toBe(1);
});

it('BELL CUTOUT silences the bell and FIRE WARN; a new zone re-arms them', () => {
  select('BATTERY', 1); state().setFire('engine1', true);
  select('fireBellCutout', 1); select('fireBellCutout', 0);
  expect(detect()).toMatchObject({ fire: { engine1: true }, bell: false, fireWarn: false });
  state().setFire('engine2', true);
  expect(detect()).toMatchObject({ bell: true, fireWarn: true });
});

it('one bottle extinguishes a fire; a persistent fire needs the second bottle', () => {
  select('BATTERY', 1); state().setFire('engine1', true, true);
  select('fire1', 1);
  state().dischargeFireBottle('engine1', 0); advance(.1);
  expect(state().fireProtection.fire.engine1).toBe(true);
  state().dischargeFireBottle('engine1', 1); advance(.1);
  expect(state().fireProtection.fire.engine1).toBe(false);
  expect(detect().fire.engine1).toBe(false);
});

it('NORMAL reverts to the good loop; a selected failed loop or both failed loops give FAULT', () => {
  select('BATTERY', 1);
  state().setDetectorLoopFault(0, 0, true);
  expect(detect().fault).toBe(false);
  state().setEngineOverheat(0, true);
  expect(detect().engineOverheat[0]).toBe(true);
  select('ovhtDet1', 0);
  expect(detect()).toMatchObject({ fault: true, engineOverheat: [false, false] });
  select('ovhtDet1', 2);
  expect(detect()).toMatchObject({ fault: false, engineOverheat: [true, false] });
  select('ovhtDet1', 1); state().setDetectorLoopFault(0, 1, true);
  expect(detect().fault).toBe(true);
});

it('test switch: OVHT/FIRE exercises warnings, FAULT/INOP lights FAULT and APU DET INOP', () => {
  select('BATTERY', 1);
  select('fireTest', 1);
  expect(detect()).toMatchObject({ fire: { engine1: true, engine2: true, apu: true }, engineOverheat: [true, true] });
  select('fireTest', 2);
  expect(detect()).toMatchObject({ fault: true, apuDetInop: true, fireWarn: false });
  select('fireTest', 0);
  expect(detect()).toMatchObject({ fault: false, apuDetInop: false, fireWarn: false });
});

it('an APU fire on the ground shuts the APU down automatically and latches FAULT', () => {
  select('BATTERY', 1); select('APU_START', 2); advance(APU_START_DURATION + 1);
  expect(state().electrical.apuPhase).toBe('running');
  state().setFire('apu', true); advance(.1);
  expect(state().electrical).toMatchObject({ apuPhase: 'off', apuFault: true });
  select('fireApu', 1); state().dischargeFireBottle('apu', 0); advance(.1);
  expect(state().fireProtection.fire.apu).toBe(false);
});

it('squib test lights only bottles whose squib has not fired', () => {
  select('BATTERY', 1); select('extTest', 1);
  expect(detect().squibTest).toEqual([true, true, true]);
  select('extTest', 0); select('fireOverride', 1); select('fire1', 1); state().dischargeFireBottle('engine1', 0);
  select('extTest', 2);
  expect(detect().squibTest).toEqual([false, true, true]);
});
