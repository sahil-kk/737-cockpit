import type { AircraftState, FireProtectionState, FireZone } from '../AircraftState';
import { aircraftElectricalState, electricalPower } from './electrical';

export type FireTarget = FireZone;
export const FIRE_ZONES: readonly FireZone[] = ['engine1', 'engine2', 'apu'];
const HANDLE: Record<FireZone, 'fire1' | 'fire2' | 'fireApu'> = { engine1: 'fire1', engine2: 'fire2', apu: 'fireApu' };
export const OVHT_DET_DETENTS = ['A', 'NORMAL', 'B'] as const;

/** Dual-loop engine detection (A / NORMAL / B), single-loop APU detection.
 * NORMAL uses both loops and automatically reverts to the remaining loop when
 * one faults. The physical fire/overheat conditions are instructor-injected:
 * no combustion, temperature or detector-resistance physics is simulated. */
export function fireDetection(aircraft: AircraftState) {
  const dc = electricalPower(aircraftElectricalState(aircraft)).dc;
  const c = aircraft.overhead.controls;
  const f = aircraft.fireProtection;
  const testFire = dc && c.fireTest === 1, testFault = dc && c.fireTest === 2;
  const engine = ([0, 1] as const).map(i => {
    const selection = i === 0 ? c.ovhtDet1 : c.ovhtDet2;
    const [a, b] = f.loopFault[i].map(fault => !fault);
    const available = selection === 1 ? a || b : selection === 0 ? a : b;
    const zone: FireZone = i === 0 ? 'engine1' : 'engine2';
    return {
      fire: dc && available && (f.fire[zone] || testFire),
      overheat: dc && available && (f.overheat[i] || f.fire[zone] || testFire),
      fault: dc && !available,
    };
  });
  const apuAvailable = !f.apuLoopFault;
  const fire: Record<FireZone, boolean> = {
    engine1: engine[0].fire, engine2: engine[1].fire, apu: dc && apuAvailable && (f.fire.apu || testFire),
  };
  const anyFire = FIRE_ZONES.some(zone => fire[zone]);
  const unsilenced = FIRE_ZONES.some(zone => fire[zone] && !f.silencedWarnings.includes(zone));
  return {
    dc, fire,
    engineOverheat: [engine[0].overheat, engine[1].overheat] as [boolean, boolean],
    fault: testFault || engine.some(e => e.fault),
    apuDetInop: dc && (testFault || !apuAvailable),
    /** Glareshield FIRE WARN lights and bell extinguish on BELL CUTOUT. */
    fireWarn: anyFire && unsilenced,
    bell: anyFire && unsilenced,
    /** OVHT/DET system annunciator for master caution. */
    overheatDetector: engine.some(e => e.overheat) || testFault || engine.some(e => e.fault) || (dc && !apuAvailable),
    /** Green squib-test lights (L bottle, APU bottle, R bottle). A fired squib does not test good. */
    squibTest: [
      dc && c.extTest !== 0 && f.engineBottleDestination[0] === null,
      dc && c.extTest !== 0 && !f.apuBottleDischarged,
      dc && c.extTest !== 0 && f.engineBottleDestination[1] === null,
    ] as [boolean, boolean, boolean],
  };
}

/** Fire switches are solenoid-locked unless their warning is lit; the override
 * button releases them mechanically, without power. */
export function fireHandleUnlocked(aircraft: AircraftState, zone: FireZone): boolean {
  return !!aircraft.overhead.controls.fireOverride || fireDetection(aircraft).fire[zone];
}

export function fireHandleFor(zone: FireZone) { return HANDLE[zone]; }

/** Extinguisher routing. Squib supply is simplified to the modeled DC bus;
 * bottle pressure is idealized. Agent puts out a burning zone (a persistent
 * fire needs a second bottle); discharge into a zone without fire just spends agent. */
export function dischargeFireBottle(aircraft: AircraftState, target: FireTarget, bottle: 0 | 1): FireProtectionState {
  if (!FIRE_ZONES.includes(target) || ![0, 1].includes(bottle)) return aircraft.fireProtection;
  if (!aircraft.overhead.controls[HANDLE[target]] || !electricalPower(aircraftElectricalState(aircraft)).dc) return aircraft.fireProtection;
  const f = aircraft.fireProtection;
  const agentApplied = { ...f.agentApplied, [target]: f.agentApplied[target] + 1 };
  if (target === 'apu') {
    return f.apuBottleDischarged ? f : { ...f, apuBottleDischarged: true, agentApplied };
  }
  if (f.engineBottleDestination[bottle] !== null) return f;
  const engineBottleDestination: FireProtectionState['engineBottleDestination'] = [...f.engineBottleDestination];
  engineBottleDestination[bottle] = target === 'engine1' ? 1 : 2;
  return { ...f, engineBottleDestination, agentApplied };
}

/** Extinguish zones that received enough agent; forget silenced warnings that cleared. */
export function tickFireProtection(aircraft: AircraftState): FireProtectionState {
  const f = aircraft.fireProtection;
  const agentApplied = f.agentApplied;
  let fire = f.fire, overheat = f.overheat;
  for (const zone of FIRE_ZONES) {
    if (fire[zone] && agentApplied[zone] >= (f.firePersistent[zone] ? 2 : 1)) {
      fire = { ...fire, [zone]: false };
      if (zone !== 'apu') {
        const next: [boolean, boolean] = [...overheat];
        next[zone === 'engine1' ? 0 : 1] = false;
        overheat = next;
      }
    }
  }
  const detected = fireDetection({ ...aircraft, fireProtection: { ...f, fire, overheat } }).fire;
  const silencedWarnings = f.silencedWarnings.filter(zone => detected[zone]);
  if (fire === f.fire && overheat === f.overheat && silencedWarnings.length === f.silencedWarnings.length) return f;
  return { ...f, fire, agentApplied, overheat, silencedWarnings };
}

export function silenceFireBell(aircraft: AircraftState): FireProtectionState {
  const detected = fireDetection(aircraft).fire;
  const silencedWarnings = FIRE_ZONES.filter(zone => detected[zone]);
  return { ...aircraft.fireProtection, silencedWarnings };
}

/** Instructor injections. Starting a fire resets the agent count for that zone. */
export function setFire(state: FireProtectionState, zone: FireZone, burning: boolean, persistent = false): FireProtectionState {
  if (!FIRE_ZONES.includes(zone)) return state;
  return {
    ...state,
    fire: { ...state.fire, [zone]: burning },
    firePersistent: { ...state.firePersistent, [zone]: burning && persistent },
    agentApplied: burning && !state.fire[zone] ? { ...state.agentApplied, [zone]: 0 } : state.agentApplied,
  };
}
