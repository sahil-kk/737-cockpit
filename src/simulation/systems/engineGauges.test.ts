import { beforeEach, describe, expect, it } from 'vitest';
import { useAircraftStore } from '@/store/aircraftStore';
import { engineIndications } from './instruments';
import { ENGINE_AMBIENT_EGT, ENGINE_IDLE_EGT, engineN1 } from './overhead';

const s = () => useAircraftStore.getState();
const gauges = () => engineIndications(s())[0];

/** Samples engine 1 every second for `seconds`. */
function sample(seconds: number) {
  const out: { n1: number; egt: number; n2: number }[] = [];
  for (let t = 0; t < seconds; t++) { s().tickSystems(1); const g = gauges(); out.push({ n1: g.n1, egt: g.egt, n2: g.n2 }); }
  return out;
}
const maxStep = (values: number[]) => Math.max(...values.slice(1).map((v, i) => Math.abs(v - values[i])));

describe('engine N1 and EGT change gradually', () => {
  beforeEach(() => {
    useAircraftStore.setState(useAircraftStore.getInitialState(), true);
    s().toggleBattery(); s().toggleGroundPower(); s().setApuSwitch(true); s().tickApu(60);
    s().setOverhead('apuBleed', 1);
  });

  it('N1 follows N2 along the spool curve', () => {
    expect(engineN1(0)).toBe(0);
    expect(engineN1(25)).toBeCloseTo(5);
    expect(engineN1(60)).toBeCloseTo(22);
    expect(engineN1(100)).toBeCloseTo(100);
  });

  it('rises smoothly through a ground start and settles at idle', () => {
    expect(gauges().egt).toBe(ENGINE_AMBIENT_EGT);
    s().setOverhead('start1', 1);
    const motoring = sample(20);
    expect(motoring.at(-1)!.n1).toBeGreaterThan(3);
    expect(motoring.every(g => g.egt === ENGINE_AMBIENT_EGT)).toBe(true); // no fuel yet
    s().setOverhead('fuel1', 1);
    const start = sample(60);
    const egt = start.map(g => g.egt), n1 = start.map(g => g.n1);
    // Light-off peak above idle, then back to idle; no jumps between seconds.
    expect(Math.max(...egt)).toBeGreaterThan(ENGINE_IDLE_EGT + 100);
    expect(egt.at(-1)).toBe(ENGINE_IDLE_EGT);
    expect(maxStep(egt)).toBeLessThan(250);
    expect(maxStep(n1)).toBeLessThan(3);
    expect(n1.at(-1)).toBeCloseTo(22, 5);
  });

  it('spools up and down over seconds, and cools slowly after shutdown', () => {
    s().setOverhead('start1', 1); s().tickSystems(20); s().setOverhead('fuel1', 1); s().tickSystems(60);
    s().setThrottle(0, 100);
    const up = sample(10).map(g => g.n1);
    expect(up[0]).toBeLessThan(40);
    expect(up.at(-1)).toBeCloseTo(100, 5);
    s().setOverhead('fuel1', 0);
    const down = sample(20);
    expect(down[0].egt).toBeGreaterThan(700);
    expect(down.at(-1)!.egt).toBeGreaterThan(100);
    expect(down.at(-1)!.n1).toBeGreaterThan(0);
    s().tickSystems(600);
    expect(gauges().egt).toBe(ENGINE_AMBIENT_EGT);
    expect(gauges().n1).toBe(0);
  });

  it('leaves the store untouched once a running engine is steady', () => {
    s().setOverhead('start1', 1); s().tickSystems(20); s().setOverhead('fuel1', 1); s().tickSystems(120);
    const before = s().overhead;
    s().tickSystems(1);
    expect(s().overhead).toBe(before);
  });
});
