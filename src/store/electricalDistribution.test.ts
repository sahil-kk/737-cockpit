import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';
import { electricalPower, standbyBusPowered, BATTERY_DISCHARGE_SECONDS } from '@/simulation/systems/electrical';
import { electricalLoads } from '@/simulation/systems/electricalLoads';
import { apuFeedTank } from '@/simulation/systems/fuel';
import { APU_START_DURATION } from '@/simulation/systems/apu';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const power = () => electricalPower(state().electrical);
const advance = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) { state().tickApu(.1); state().tickSystems(.1); } };
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

const engines = () => {
  select('BATTERY', 1); select('APU_START', 2); advance(APU_START_DURATION + 1); select('APU_GENERATOR', 1);
  select('apuBleed', 1); select('isolation', 2); select('start1', 1); select('start2', 1); advance(20);
  select('fuel1', 1); select('fuel2', 1); advance(35);
  select('GENERATOR_1', 1); select('GENERATOR_2', 1); select('APU_START', 0);
};

it('TR1/TR2/TR3 feed the DC buses; the cross-tie closes automatically when one side loses its TR', () => {
  select('BATTERY', 1); select('GROUND_POWER', 1);
  expect(power()).toMatchObject({ tr: [true, true, true], dcBus1: true, dcBus2: true, crossTie: false });
  state().setTrFailed(0, true);
  expect(power()).toMatchObject({ tr: [false, true, true], dcBus1: true, crossTie: true });
  state().setTrFailed(1, true); state().setTrFailed(2, true);
  // All TRs failed: the battery is the only DC source and discharges.
  expect(power()).toMatchObject({ dcBus1: false, dcBus2: false, batteryBus: true, batteryDischarging: true });
});

it('BUS TRANSFER OFF holds the DC cross-tie open', () => {
  engines();
  state().setTrFailed(0, true);
  expect(power()).toMatchObject({ transferSources: ['GEN1', 'GEN2'], dcBus1: true, crossTie: true });
  select('BUS_TRANSFER', 0);
  expect(power()).toMatchObject({ dcBus1: false, dcBus2: true, crossTie: false });
});

it('the battery discharges as the only DC source, goes flat, and recharges from AC', () => {
  select('BATTERY', 1);
  advance(60);
  expect(state().electrical.batteryCharge).toBeCloseTo(1 - 60 / BATTERY_DISCHARGE_SECONDS, 4);
  useAircraftStore.setState(s => ({ electrical: { ...s.electrical, batteryCharge: .001 } }));
  advance(5);
  expect(state().electrical.batteryCharge).toBe(0);
  expect(power()).toMatchObject({ dc: false, batteryBus: false });
  // A flat battery can neither power the standby bus nor start the APU.
  select('STANDBY_POWER', 0); expect(standbyBusPowered(state().electrical)).toBe(false);
  select('GROUND_POWER', 1); advance(10);
  expect(state().electrical.batteryCharge).toBeGreaterThan(0);
  expect(power().dc).toBe(true);
});

it('a single engine generator carrying both buses sheds galley and IFE loads', () => {
  engines();
  const both = electricalLoads(state());
  expect(both.power.loadShed).toBe(false);
  select('GENERATOR_2', 0);
  const single = electricalLoads(state());
  expect(single.power.transferSources).toEqual(['GEN1', 'GEN1']);
  expect(single.power.loadShed).toBe(true);
  expect(single.sourceAmps('GEN1')).toBeLessThan(both.sourceAmps('GEN1') + both.sourceAmps('GEN2'));
  // CAB/UTIL OFF removes the galley load by switch, independent of shedding.
  select('GENERATOR_2', 1);
  const before = electricalLoads(state()).sourceAmps('GEN1');
  select('cabUtil', 0);
  expect(electricalLoads(state()).sourceAmps('GEN1')).toBeLessThan(before);
});

it('IDG disconnect is guarded, needs DC and the start lever at IDLE, and closes its guard', () => {
  engines();
  select('DRIVE_DISCONNECT_2', 1);
  expect(state().electrical.engineDriveDisconnected[1]).toBe(false);
  select('driveGuard2', 1); select('fuel2', 0); select('DRIVE_DISCONNECT_2', 1);
  expect(state().electrical.engineDriveDisconnected[1]).toBe(false);
  select('fuel2', 1); select('DRIVE_DISCONNECT_2', 1);
  expect(state().electrical.engineDriveDisconnected[1]).toBe(true);
  expect(state().overhead.controls.driveGuard2).toBe(0);
  expect(power().transferSources).toEqual(['GEN1', 'GEN1']);
});

it('the APU burns left-manifold fuel and shuts down with FAULT when starved', () => {
  select('BATTERY', 1); select('APU_START', 2); advance(APU_START_DURATION + 1);
  const before = state().fuel.tankKg.LEFT;
  advance(60);
  // 250 pph for one minute is about 1.9 kg.
  expect(before - state().fuel.tankKg.LEFT).toBeCloseTo(250 * .45359237 / 60, 1);
  expect(apuFeedTank(state())).toBe('LEFT');
  useAircraftStore.setState(s => ({ fuel: { ...s.fuel, tankKg: { ...s.fuel.tankKg, LEFT: 0 } } }));
  advance(1);
  expect(state().electrical).toMatchObject({ apuPhase: 'off', apuFault: true });
  // Crossfeed from a pressurised right manifold restores APU fuel.
  select('APU_START', 0); expect(state().electrical.apuFault).toBe(false);
  select('GROUND_POWER', 1); select('RIGHT_FWD', 1); select('crossfeed', 1); advance(2);
  expect(apuFeedTank(state())).toBe('RIGHT');
});
