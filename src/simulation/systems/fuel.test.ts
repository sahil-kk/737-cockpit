import { describe, expect, it } from 'vitest';
import { initialFuelState, toggleFuelPump, pumpHasPressure } from './fuel';

describe('fuel pump pressure', () => {
  it('requires selected pump, AC power, and fuel in the associated tank', () => {
    const state = toggleFuelPump(initialFuelState, 'LEFT_FWD');
    expect(pumpHasPressure(initialFuelState, 'LEFT_FWD', true)).toBe(false);
    expect(pumpHasPressure(state, 'LEFT_FWD', false)).toBe(false);
    expect(pumpHasPressure(state, 'LEFT_FWD', true)).toBe(true);
    expect(pumpHasPressure(toggleFuelPump(state, 'CENTER_FWD'), 'CENTER_FWD', true)).toBe(false);
    expect(initialFuelState.pumps.LEFT_FWD).toBe(false);
  });
  it('loses pressure when switched off', () => {
    const on = toggleFuelPump(initialFuelState, 'RIGHT_AFT');
    expect(pumpHasPressure(toggleFuelPump(on, 'RIGHT_AFT'), 'RIGHT_AFT', true)).toBe(false);
  });
});
