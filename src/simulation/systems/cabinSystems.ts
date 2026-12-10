import type { AircraftState, CommunicationsState, DoorId, DoorsState, RecorderState } from '../AircraftState';
import { DOOR_IDS } from '../AircraftState';
import { aircraftElectricalState, electricalPower } from './electrical';

const power = (aircraft: AircraftState) => electricalPower(aircraftElectricalState(aircraft));

// ---------------------------------------------------------------- doors
/** Door annunciators are proximity-switch lights on the DC bus. */
export function doorLights(aircraft: AircraftState): Record<DoorId, boolean> {
  const dc = power(aircraft).dc;
  return Object.fromEntries(DOOR_IDS.map(id => [id, dc && aircraft.doors.open[id]])) as Record<DoorId, boolean>;
}

/** Emergency access: no crew response for 30 s unlocks the door for 5 s. */
export const EMERGENCY_ACCESS_DELAY = 30;
export const EMERGENCY_UNLOCK_WINDOW = 5;

/** The lock solenoid fails safe (unlocked) without power. */
export function flightDeckDoorUnlocked(aircraft: AircraftState): boolean {
  const d = aircraft.doors;
  if (!power(aircraft).dc || d.lockFailed) return true;
  if (aircraft.overhead.controls.flightDeckLock === 0) return true;
  return d.emergencyAccessElapsed !== null && d.emergencyAccessElapsed >= EMERGENCY_ACCESS_DELAY;
}

export function flightDeckDoorLights(aircraft: AircraftState) {
  const d = aircraft.doors, dc = power(aircraft).dc;
  const counting = d.emergencyAccessElapsed !== null && d.emergencyAccessElapsed < EMERGENCY_ACCESS_DELAY;
  return {
    lockFail: dc && (d.lockFailed || (aircraft.overhead.controls.flightDeckLock === 1 && d.flightDeckDoorOpen)),
    autoUnlock: dc && d.emergencyAccessElapsed !== null,
    /** The AUTO UNLK light flashes once the door is actually unlocked. */
    autoUnlockFlashing: dc && d.emergencyAccessElapsed !== null && !counting,
    open: dc && d.flightDeckDoorOpen,
    chime: dc && (d.accessRequested || d.emergencyAccessElapsed !== null),
  };
}

export function setDoorOpen(state: DoorsState, id: DoorId, open: boolean): DoorsState {
  if (!DOOR_IDS.includes(id) || state.open[id] === open) return state;
  return { ...state, open: { ...state.open, [id]: open } };
}

/** The crew can always open from the flight deck; the cabin side needs it unlocked. */
export function setFlightDeckDoorOpen(aircraft: AircraftState, open: boolean, fromCabin: boolean): DoorsState {
  const d = aircraft.doors;
  if (d.flightDeckDoorOpen === open) return d;
  if (open && fromCabin && !flightDeckDoorUnlocked(aircraft)) return d;
  return { ...d, flightDeckDoorOpen: open, accessRequested: open ? false : d.accessRequested,
    emergencyAccessElapsed: open ? null : d.emergencyAccessElapsed };
}

export function requestFlightDeckAccess(aircraft: AircraftState, emergency: boolean): DoorsState {
  const d = aircraft.doors;
  if (!power(aircraft).dc) return d;
  return emergency ? { ...d, emergencyAccessElapsed: d.emergencyAccessElapsed ?? 0 } : { ...d, accessRequested: true };
}

/** DENY (spring-loaded) refuses entry and cancels an emergency request; UNLKD answers a request. */
export function applyFlightDeckLockSelection(aircraft: AircraftState, selection: number): DoorsState {
  const d = aircraft.doors;
  if (selection === 2) return { ...d, emergencyAccessElapsed: null, accessRequested: false };
  if (selection === 0) return { ...d, accessRequested: false };
  return d;
}

export function tickDoors(aircraft: AircraftState, delta: number): DoorsState {
  const d = aircraft.doors;
  if (d.emergencyAccessElapsed === null || !Number.isFinite(delta) || delta <= 0) return d;
  if (!power(aircraft).dc) return { ...d, emergencyAccessElapsed: null };
  const elapsed = d.emergencyAccessElapsed + delta;
  return { ...d, emergencyAccessElapsed: elapsed >= EMERGENCY_ACCESS_DELAY + EMERGENCY_UNLOCK_WINDOW ? null : elapsed };
}

// ---------------------------------------------------------------- calls
/** Outgoing ATTEND sounds the cabin chime; GRD CALL sounds the nose-wheel-well horn while held. */
export function pressAttendCall(aircraft: AircraftState): CommunicationsState {
  const c = aircraft.communications;
  return power(aircraft).dc ? { ...c, attendantChimeCount: c.attendantChimeCount + 1 } : c;
}
export function setGroundCall(aircraft: AircraftState, held: boolean): CommunicationsState {
  const c = aircraft.communications, active = held && power(aircraft).dc;
  return c.groundHornActive === active ? c : { ...c, groundHornActive: active };
}
/** Incoming calls light CALL on the audio control panel and chime until acknowledged. */
export function incomingCall(aircraft: AircraftState, from: 'cabin' | 'ground'): CommunicationsState {
  const c = aircraft.communications;
  if (!power(aircraft).dc) return c;
  return from === 'cabin' ? { ...c, cabinCallPending: true } : { ...c, groundCallPending: true };
}
export function acknowledgeCall(state: CommunicationsState, from: 'cabin' | 'ground'): CommunicationsState {
  return from === 'cabin' ? { ...state, cabinCallPending: false } : { ...state, groundCallPending: false };
}
export function callLights(aircraft: AircraftState) {
  const dc = power(aircraft).dc;
  return { cabin: dc && aircraft.communications.cabinCallPending, ground: dc && aircraft.communications.groundCallPending };
}

// ---------------------------------------------------------------- recorders
export const CVR_LOOP_SECONDS = 2 * 60 * 60;
export const CVR_TEST_SECONDS = 5;
export const CVR_ERASE_SECONDS = 2;

/** The FDR runs with AC power when either engine is running or TEST is selected.
 * No air/ground sensor exists, so the aircraft is always treated as on the ground. */
export function recorderStatus(aircraft: AircraftState) {
  const p = power(aircraft);
  const engineRunning = aircraft.overhead.n2.some(n2 => n2 >= 55);
  const fdrRunning = p.ac && (engineRunning || !!aircraft.overhead.controls.flightRecorderTest);
  return {
    cvrRunning: p.ac,
    fdrRunning,
    flightRecorderOff: p.dc && !fdrRunning,
    cvrTestLight: p.ac && !!aircraft.overhead.controls.cvrTest && aircraft.recorders.cvrTestPassed,
  };
}

export function tickRecorders(aircraft: AircraftState, delta: number): RecorderState {
  const r = aircraft.recorders;
  if (!Number.isFinite(delta) || delta <= 0) return r;
  const c = aircraft.overhead.controls;
  const status = recorderStatus(aircraft);
  const cvrTestHeld = c.cvrTest && status.cvrRunning ? r.cvrTestHeld + delta : 0;
  const cvrTestPassed = cvrTestHeld >= CVR_TEST_SECONDS;
  const eraseAllowed = status.cvrRunning && !!c.parkingBrake;
  const cvrEraseHeld = c.cvrErase && eraseAllowed ? r.cvrEraseHeld + delta : 0;
  const erase = cvrEraseHeld >= CVR_ERASE_SECONDS && r.cvrEraseHeld < CVR_ERASE_SECONDS;
  const cvrRecordedSeconds = erase ? 0 : status.cvrRunning ? Math.min(CVR_LOOP_SECONDS, r.cvrRecordedSeconds + delta) : r.cvrRecordedSeconds;
  const fdrRecordedSeconds = status.fdrRunning ? r.fdrRecordedSeconds + delta : r.fdrRecordedSeconds;
  return { cvrTestHeld, cvrTestPassed, cvrEraseHeld, cvrErasedCount: r.cvrErasedCount + (erase ? 1 : 0),
    cvrRecordedSeconds, fdrRecordedSeconds };
}
