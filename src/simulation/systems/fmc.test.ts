import { expect, it } from 'vitest';
import { fmcKey, initialFmcState } from './fmc';

it('validates entries before storing a route', () => {
  expect(fmcKey(initialFmcState, 'EXEC').activeRoute).toBeNull();
  expect(fmcKey({ ...initialFmcState, scratchpad: 'AAA' }, 'ORIGIN').origin).toBe('');
  let state = fmcKey({ ...initialFmcState, scratchpad: 'EGLL' }, 'ORIGIN');
  state = fmcKey({ ...state, scratchpad: 'KJFK' }, 'DEST');
  state = fmcKey({ ...state, scratchpad: '35000' }, 'CRZ');
  expect(fmcKey(state, 'EXEC').activeRoute).toEqual({ origin: 'EGLL', destination: 'KJFK', cruiseAltitude: 35000 });
});
