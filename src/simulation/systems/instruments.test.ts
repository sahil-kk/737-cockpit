import { describe, it, expect } from "vitest";
import { setPanelBrightness } from "./instruments";

describe("setPanelBrightness", () => {
  it("sets a value within range", () => {
    expect(setPanelBrightness({ panelBrightness: 50 }, 75)).toEqual({ panelBrightness: 75 });
  });

  it("clamps above the maximum", () => {
    expect(setPanelBrightness({ panelBrightness: 50 }, 150)).toEqual({ panelBrightness: 100 });
  });

  it("clamps below the minimum", () => {
    expect(setPanelBrightness({ panelBrightness: 50 }, -20)).toEqual({ panelBrightness: 0 });
  });

  it("does not mutate the input", () => {
    const input = { panelBrightness: 50 };
    setPanelBrightness(input, 90);
    expect(input.panelBrightness).toBe(50);
  });
});
