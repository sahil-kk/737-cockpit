import { describe, expect, it } from 'vitest';
import { electricalMeterValues, meterSegmentLit } from './electricalMeter';
import { initialAircraftState } from '@/simulation/AircraftState';

describe('electrical meter segments', () => {
  it('shows the selected source only when it is available, with modeled load amps', () => {
    const state = structuredClone(initialAircraftState);
    expect(electricalMeterValues(state)).toEqual({ DC_AMPS: '', AC_AMPS: '', DC_VOLTS: '', FREQ: '', AC_VOLTS: '' });
    state.electrical.batteryOn = true;
    // DC selector BAT: battery terminal voltage and discharge current.
    expect(electricalMeterValues(state)).toMatchObject({ DC_VOLTS: '24', DC_AMPS: '15' });
    state.electrical.groundPowerOn = true;
    // AC selector defaults to APU GEN, which is not running: blank.
    expect(electricalMeterValues(state)).toMatchObject({ DC_VOLTS: '28', DC_AMPS: '0', FREQ: '', AC_VOLTS: '' });
    state.overhead.controls.acMeter = 1;
    const ground = electricalMeterValues(state);
    expect(ground).toMatchObject({ FREQ: '400', AC_VOLTS: '115' });
    expect(Number(ground.AC_AMPS)).toBeGreaterThan(0);
    state.electrical.groundPowerOn = false;
    state.overhead.controls.acMeter = 3;
    state.electrical.apuGeneratorOn = true;
    state.electrical.apuPhase = 'starting';
    expect(electricalMeterValues(state).FREQ).toBe('');
    state.electrical.apuPhase = 'running';
    expect(electricalMeterValues(state).FREQ).toBe('400');
  });
  it('AC amps follow switched loads and galley shedding', () => {
    const state = structuredClone(initialAircraftState);
    Object.assign(state.electrical, { batteryOn: true, apuPhase: 'running', apuGeneratorOn: true, apuGenerator2On: true });
    const amps = () => Number(electricalMeterValues(state).AC_AMPS);
    const base = amps();
    state.overhead.controls.hydElec1 = 1;
    expect(amps()).toBeGreaterThan(base + 20);
    state.overhead.controls.cabUtil = 0; state.overhead.controls.ifePass = 0;
    expect(amps()).toBeLessThan(base);
  });
  it('TR selections read 28 V and share the DC load; a failed TR reads blank', () => {
    const state = structuredClone(initialAircraftState);
    Object.assign(state.electrical, { batteryOn: true, groundPowerOn: true });
    state.overhead.controls.dcMeter = 3;
    const tr1 = electricalMeterValues(state);
    expect(tr1.DC_VOLTS).toBe('28');
    state.electrical.trFailed = [true, false, false];
    expect(electricalMeterValues(state)).toMatchObject({ DC_VOLTS: '', DC_AMPS: '' });
    state.overhead.controls.dcMeter = 4;
    expect(Number(electricalMeterValues(state).DC_AMPS)).toBeGreaterThan(Number(tr1.DC_AMPS));
  });
  it('right aligns values and leaves unavailable readings blank', () => {
    for (let segment = 0; segment < 7; segment++) {
      expect(meterSegmentLit('', 0, segment)).toBe(false);
      expect(meterSegmentLit('24', 0, segment)).toBe(false);
    }
    expect(meterSegmentLit('115', 0, 2)).toBe(true);
    expect(meterSegmentLit('115', 0, 0)).toBe(false);
    expect(meterSegmentLit('400', 2, 3)).toBe(false);
  });
});
