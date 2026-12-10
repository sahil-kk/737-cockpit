import { expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { aircraftSoundProfile } from './aircraftSoundProfile';
import { APU_START_DURATION } from '@/simulation/systems/apu';

const fresh = () => structuredClone(initialAircraftState);
it('cold/dark has no APU, engine or starter output', () => {
  const p = aircraftSoundProfile(fresh(), 0, .1);
  for (const voice of [p.apu, ...p.engines]) expect(voice).toMatchObject({spool:0,whine:0,rumble:0,air:0,starter:0});
});
it('APU cranking builds pitch, running sustains it, OFF coasts to silence without AC', () => {
  const s = fresh(); s.electrical.apuPhase = 'starting';
  expect(aircraftSoundProfile(s,0,.1).apu.starter).toBeGreaterThan(0);
  s.electrical.apuStartElapsed = APU_START_DURATION / 2;
  const midway = aircraftSoundProfile(s,.45,.1).apu;
  expect(midway.spool).toBe(.5); expect(midway.rumble).toBeGreaterThan(0);
  s.electrical.apuPhase = 'running';
  const running = aircraftSoundProfile(s,1,.1).apu;
  expect(running.frequency).toBeGreaterThan(midway.frequency);
  s.electrical.apuPhase = 'off';
  let spool = 1;
  for (let i=0;i<60;i++) spool=aircraftSoundProfile(s,spool,.1).apu.spool;
  expect(aircraftSoundProfile(s,spool,.1).apu).toMatchObject({spool:0,whine:0,rumble:0,air:0,starter:0});
});
it('dry cranking has starter/rotation but no combustion rumble', () => {
  const s=fresh(); s.electrical.batteryOn=true; s.electrical.apuPhase='running';
  Object.assign(s.overhead.controls,{apuBleed:1,isolation:2,start1:1}); s.overhead.n2=[25,0];
  const [left,right]=aircraftSoundProfile(s,0,.1).engines;
  expect(left.starter).toBeGreaterThan(0); expect(left.whine).toBeGreaterThan(0); expect(left.rumble).toBe(0);
  expect(right.whine).toBe(0);expect(right.starter).toBe(0);
});
it('engine pitch and air rise independently with actual N2; starter cuts out', () => {
  const s=fresh();Object.assign(s.overhead.controls,{fuel1:1,fuel2:1});s.overhead.n2=[60,90];
  const [left,right]=aircraftSoundProfile(s,0,.1).engines;
  expect(right.frequency).toBeGreaterThan(left.frequency); expect(right.air).toBeGreaterThan(left.air);
  expect(left.rumble).toBeGreaterThan(0); expect(left.starter).toBe(0);
});
it('fuel cutoff, fire and starvation stop combustion immediately but permit rotation sound during coastdown', () => {
  for (const reason of ['cutoff','fire','starvation']) {
    const s=fresh();s.overhead.controls.fuel1=1;s.overhead.n2[0]=60;
    if(reason==='cutoff')s.overhead.controls.fuel1=0;
    if(reason==='fire')s.overhead.controls.fire1=1;
    if(reason==='starvation')s.fuel.tankKg.LEFT=0;
    const voice=aircraftSoundProfile(s,0,.1).engines[0];
    expect(voice.rumble).toBe(0);expect(voice.whine).toBeGreaterThan(0);
    s.overhead.n2[0]=0;expect(aircraftSoundProfile(s,0,.1).engines[0].whine).toBe(0);
  }
});
it('audio is not incorrectly gated by cockpit electrical supply',()=>{
  const s=fresh();s.electrical.apuPhase='running';s.overhead.n2=[60,60];
  const p=aircraftSoundProfile(s,1,.1);
  expect(p.apu.whine).toBeGreaterThan(0);expect(p.engines[0].whine).toBeGreaterThan(0);
});
it('bounds invalid clocks, RPM and retained audio spool',()=>{
  const s=fresh();s.overhead.n2=[NaN,Infinity];
  const p=aircraftSoundProfile(s,NaN,Infinity);
  for(const voice of [p.apu,...p.engines])for(const value of Object.values(voice))expect(Number.isFinite(value)).toBe(true);
});
