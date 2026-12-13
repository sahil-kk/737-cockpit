import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';
import { callLights, doorLights, flightDeckDoorLights, flightDeckDoorUnlocked, recorderStatus,
  EMERGENCY_ACCESS_DELAY, CVR_TEST_SECONDS } from '@/simulation/systems/cabinSystems';
import { crewOxygenFlowing, passengerOxygenFlowing, CREW_MASK_PSI_PER_SECOND } from '@/simulation/systems/oxygen';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const advance = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) state().tickSystems(.1); };
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

it('door annunciators follow open doors on DC power only', () => {
  state().setDoorOpen('FWD_CARGO', true);
  expect(doorLights(state()).FWD_CARGO).toBe(false);
  select('BATTERY', 1);
  expect(doorLights(state())).toMatchObject({ FWD_CARGO: true, AFT_ENTRY: false });
  state().setDoorOpen('FWD_CARGO', false);
  expect(Object.values(doorLights(state())).some(Boolean)).toBe(false);
});

it('flight-deck door: AUTO locks, UNLKD unlocks, fails safe unlocked without power', () => {
  expect(flightDeckDoorUnlocked(state())).toBe(true);
  select('BATTERY', 1);
  expect(flightDeckDoorUnlocked(state())).toBe(false);
  state().setFlightDeckDoorOpen(true, true);
  expect(state().doors.flightDeckDoorOpen).toBe(false);
  select('flightDeckLock', 0);
  state().setFlightDeckDoorOpen(true, true);
  expect(state().doors.flightDeckDoorOpen).toBe(true);
  select('flightDeckLock', 1);
  expect(flightDeckDoorLights(state()).lockFail).toBe(true);
  state().setFlightDeckDoorOpen(false, false);
  expect(flightDeckDoorLights(state()).lockFail).toBe(false);
});

it('emergency access unlocks after 30 s unless DENY is selected', () => {
  select('BATTERY', 1);
  state().requestFlightDeckAccess(true);
  expect(flightDeckDoorLights(state())).toMatchObject({ autoUnlock: true, autoUnlockFlashing: false, chime: true });
  advance(EMERGENCY_ACCESS_DELAY + .5);
  expect(flightDeckDoorUnlocked(state())).toBe(true);
  expect(flightDeckDoorLights(state()).autoUnlockFlashing).toBe(true);
  advance(6);
  expect(flightDeckDoorUnlocked(state())).toBe(false);
  state().requestFlightDeckAccess(true); advance(10);
  select('flightDeckLock', 2); select('flightDeckLock', 1);
  advance(30);
  expect(flightDeckDoorUnlocked(state())).toBe(false);
  expect(flightDeckDoorLights(state()).autoUnlock).toBe(false);
});

it('ATTEND chimes the cabin once per press; GRD CALL sounds the horn while held; incoming calls latch', () => {
  select('BATTERY', 1);
  select('attendCall', 1); select('attendCall', 1); select('attendCall', 0); select('attendCall', 1);
  expect(state().communications.attendantChimeCount).toBe(2);
  select('groundCall', 1); expect(state().communications.groundHornActive).toBe(true);
  select('groundCall', 0); expect(state().communications.groundHornActive).toBe(false);
  state().incomingCall('cabin');
  expect(callLights(state())).toEqual({ cabin: true, ground: false });
  state().acknowledgeCall('cabin');
  expect(callLights(state()).cabin).toBe(false);
});

it('CVR test passes after 5 s held on AC; erase needs parking brake; FDR runs with an engine or TEST', () => {
  select('BATTERY', 1);
  expect(recorderStatus(state())).toMatchObject({ cvrRunning: false, flightRecorderOff: true });
  select('GROUND_POWER', 1);
  select('cvrTest', 1); advance(CVR_TEST_SECONDS - 1);
  expect(recorderStatus(state()).cvrTestLight).toBe(false);
  advance(1.5); expect(recorderStatus(state()).cvrTestLight).toBe(true);
  select('cvrTest', 0); expect(recorderStatus(state()).cvrTestLight).toBe(false);
  expect(state().recorders.cvrRecordedSeconds).toBeGreaterThan(5);
  select('parkingBrake', 0); select('cvrErase', 1); advance(3);
  expect(state().recorders.cvrErasedCount).toBe(0);
  select('parkingBrake', 1); advance(3); select('cvrErase', 0);
  expect(state().recorders.cvrErasedCount).toBe(1);
  expect(state().recorders.cvrRecordedSeconds).toBeLessThan(2);
  expect(recorderStatus(state()).flightRecorderOff).toBe(true);
  select('flightRecorderTest', 1);
  expect(recorderStatus(state())).toMatchObject({ fdrRunning: true, flightRecorderOff: false });
});

it('crew oxygen flows only with the supply valve ON and drains the bottle; passenger generators run 12 min', () => {
  select('BATTERY', 1);
  expect(state().overhead.controls.oxygen).toBe(1); // bottle valve normally open
  select('oxygen', 0);
  state().setCrewMask(0, true);
  expect(crewOxygenFlowing(state(), 0)).toBe(false);
  select('oxygen', 1);
  expect(crewOxygenFlowing(state(), 0)).toBe(true);
  advance(60);
  expect(state().oxygen.crewBottlePsi).toBeCloseTo(1850 - 60 * CREW_MASK_PSI_PER_SECOND, 1);
  state().setCrewMask(1, true); advance(60);
  expect(state().oxygen.crewBottlePsi).toBeCloseTo(1850 - 180 * CREW_MASK_PSI_PER_SECOND, 1);
  select('passengerOxygenGuard', 1); select('passengerOxygen', 1);
  expect(passengerOxygenFlowing(state())).toBe(true);
  advance(12 * 60 + 1);
  expect(passengerOxygenFlowing(state())).toBe(false);
  expect(state().oxygen.passengerMasksDeployed).toBe(true);
});
