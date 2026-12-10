import type { AircraftState } from '@/simulation/AircraftState';
import { APU_START_DURATION } from '@/simulation/systems/apu';
import { engineFeedTank } from '@/simulation/systems/fuel';
import { overheadOutputs } from '@/simulation/systems/overhead';

export interface TurbineSound {
  spool: number;
  frequency: number;
  whine: number;
  rumble: number;
  air: number;
  starter: number;
}
const unit = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

/** Synthesized training sound, not measured CFM56/APU acoustics. The APU state
 * has no coast-down RPM, so its audio alone retains a short, bounded spool tail. */
export function aircraftSoundProfile(aircraft: AircraftState, previousApuSpool: number, delta: number) {
  const e = aircraft.electrical, c = aircraft.overhead.controls;
  const dt = Number.isFinite(delta) ? Math.max(0, Math.min(.25, delta)) : 0;
  const apuTarget = e.apuPhase === 'running' ? 1
    : e.apuPhase === 'starting' ? unit(e.apuStartElapsed / APU_START_DURATION) : 0;
  const previous = unit(previousApuSpool);
  const apuSpool = previous + Math.sign(apuTarget - previous)
    * Math.min(Math.abs(apuTarget - previous), dt * (apuTarget > previous ? .6 : .22));
  const apuBurning = !c.fireApu && e.apuPhase !== 'off' && apuSpool > .2;
  const apu: TurbineSound = {
    spool: apuSpool, frequency: 160 + apuSpool * 1250,
    whine: .027 * apuSpool, rumble: apuBurning ? .09 * apuSpool : 0,
    air: .055 * apuSpool, starter: e.apuPhase === 'starting' ? .035 * (1 - apuSpool) : 0,
  };
  const outputs = overheadOutputs(aircraft);
  const engines = ([0, 1] as const).map(index => {
    const rpm = Number.isFinite(aircraft.overhead.n2[index]) ? aircraft.overhead.n2[index] : 0;
    const spool = unit(rpm / 100);
    const burning = rpm >= 20 && engineFeedTank(aircraft, index) !== null;
    const starter = (index === 0 ? c.start1 === 1 && outputs.air1 : c.start2 === 1 && outputs.air2)
      && outputs.dc && !(index === 0 ? c.fire1 : c.fire2) && rpm < 56;
    return {
      spool, frequency: 90 + spool * 1800,
      whine: .045 * spool, rumble: burning ? .20 * spool : 0,
      air: .13 * spool ** 2, starter: starter ? .05 : 0,
    } satisfies TurbineSound;
  });
  return {apu, engines};
}
