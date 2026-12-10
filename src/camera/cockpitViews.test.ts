import { describe, expect, it } from "vitest";
import { COCKPIT_VIEW_POSITIONS } from "./cockpitViews";

describe("cockpit view positions", () => {
  it("places the developer view centrally above the throttle pedestal and aft of the panel", () => {
    const [x, height, forward] = COCKPIT_VIEW_POSITIONS.centre;
    expect(x).toBe(0);
    expect(height).toBeGreaterThan(1.0);
    expect(height).toBeLessThan(COCKPIT_VIEW_POSITIONS.captain[1]);
    expect(forward).toBeLessThan(COCKPIT_VIEW_POSITIONS.captain[2]);
    expect(COCKPIT_VIEW_POSITIONS.captain[0]).toBe(-COCKPIT_VIEW_POSITIONS.fo[0]);
  });
});
