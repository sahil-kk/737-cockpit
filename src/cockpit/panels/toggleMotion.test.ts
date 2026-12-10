import { expect, it } from 'vitest';
import { TOGGLE_DETENT_ANGLE } from './toggleMotion';

it('travels 31 degrees total between the two toggle endpoints', () => {
  const off = TOGGLE_DETENT_ANGLE;
  const on = -TOGGLE_DETENT_ANGLE;
  expect((off - on) * 180 / Math.PI).toBeCloseTo(31, 10);
});
