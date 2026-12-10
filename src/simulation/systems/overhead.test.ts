import { describe, expect, it } from 'vitest';
import { initialAircraftState } from '../AircraftState';
import { overheadOutputs, tickOverhead, setOverheadControl } from './overhead';

const fresh = () => ({ ...structuredClone(initialAircraftState), environment: { ...initialAircraftState.environment, irsFastAlign: true, irsEnteredPosition: { latitude: initialAircraftState.environment.latitude, longitude: initialAircraftState.environment.longitude } } });
describe('coupled overhead systems', () => {
  it('constrains radio and transponder selections and rejects invalid numbers', () => {
    const s = fresh().overhead;
    expect(setOverheadControl(s, 'xpdr1', 9).controls.xpdr1).toBe(7);
    expect(setOverheadControl(s, 'comStandby', 150000).controls.comStandby).toBe(136975);
    expect(setOverheadControl(s, 'selectedHeading', NaN)).toBe(s);
  });
  it('requires power, hydraulic systems and aligned IRS for CMD engagement', () => {
    const s = fresh();
    Object.assign(s.overhead.controls, { autopilot: 1, hydElec1: 1, hydElec2: 1, irsLeft: 2, irsRight: 2 });
    s.electrical.groundPowerOn = true;
    expect(overheadOutputs(s).autopilot).toBe(false);
    s.overhead.irsElapsed = [60, 60];
    expect(overheadOutputs(s).autopilot).toBe(true);
    s.electrical.groundPowerOn = false;
    expect(overheadOutputs(s).autopilot).toBe(false);
  });
  it('electric hydraulics require AC; flight controls require hydraulic pressure', () => {
    const s = fresh();
    s.overhead.controls.hydElec1 = 1;
    expect(overheadOutputs(s).controlA).toBe(false);
    s.electrical.groundPowerOn = true;
    expect(overheadOutputs(s).hydPressureA).toBe(3000);
    expect(overheadOutputs(s).controlA).toBe(true);
    s.overhead.controls.flightControlA = 0;
    expect(overheadOutputs(s).controlA).toBe(false);
  });
  it('isolation controls whether APU air reaches the right pack', () => {
    const s = fresh();
    s.electrical.groundPowerOn = true;
    s.electrical.apuPhase = 'running';
    Object.assign(s.overhead.controls, { apuBleed: 1, pack2: 1, isolation: 0 });
    expect(overheadOutputs(s).pack2).toBe(false);
    s.overhead.controls.isolation = 1;
    expect(overheadOutputs(s).pack2).toBe(true);
  });
  it('engines need starter air before fuel can produce running N2', () => {
    const s = fresh();
    s.electrical.batteryOn = true;
    Object.assign(s.overhead.controls, { start1: 1, fuel1: 1 });
    s.overhead = tickOverhead(s, 10);
    expect(s.overhead.n2[0]).toBe(0);
    s.electrical.apuPhase = 'running';
    s.overhead.controls.apuBleed = 1;
    for (let i = 0; i < 50; i++) s.overhead = tickOverhead(s, 1);
    expect(overheadOutputs(s).engine1).toBe(true);
    s.overhead.controls.fire1 = 1;
    s.overhead = tickOverhead(s, 45);
    expect(s.overhead.n2[0]).toBe(0);
  });
  it('IRS alignment resets on power loss', () => {
    const s = fresh();
    s.electrical.groundPowerOn = true;
    s.overhead.controls.irsLeft = 2;
    s.overhead = tickOverhead(s, 60);
    expect(overheadOutputs(s).irsLeft).toBe(true);
    s.electrical.groundPowerOn = false;
    s.overhead = tickOverhead(s, 1);
    expect(s.overhead.irsElapsed[0]).toBe(0);
  });
});
