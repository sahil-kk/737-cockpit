import { describe, expect, it } from 'vitest';
import { OVERHEAD_POSITION, OVERHEAD_SCALE, OVERHEAD_TILT_DEG, overheadVerticalEdges } from './referenceOverheadPlacement';
import dimensions from '@/cockpit/homebuilder-dimensions.json';
import installation from '@/cockpit/cockpit-installation.json';

describe('overhead installation', () => {
  it('leaves windshield glass between the glareshield and overhead', () => {
    const { forward, aft } = overheadVerticalEdges();
    expect(forward).toBe(1.285);
    expect(aft).toBe(1.585);
    expect(OVERHEAD_POSITION[2]).toBeLessThan(-.41);
    expect(.4 * OVERHEAD_SCALE[0]).toBeCloseTo(.67);
    expect(.398 * OVERHEAD_SCALE[1]).toBeCloseTo(.675);
    expect(.675 * -Math.cos(OVERHEAD_TILT_DEG * Math.PI / 180)).toBeCloseTo(.3);
  });
  it('moves the whole panel 180mm forward without changing its height, size or tilt', () => {
    const p = dimensions.forwardOverhead;
    const run = Math.sqrt(p.length ** 2 - (p.aftHeight - p.forwardHeight) ** 2);
    expect(installation.forwardOverheadForwardShift).toBe(.18);
    expect(OVERHEAD_POSITION[2] - (-p.forwardSetback - run / 2)).toBeCloseTo(.18);
    expect(OVERHEAD_POSITION[1]).toBe((p.forwardHeight + p.aftHeight) / 2);
  });
});
