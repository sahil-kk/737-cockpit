import { describe, expect, it } from "vitest";
import { keyboardPilotInputs } from "./pilotKeyBindings";

describe("keyboardPilotInputs", () => {
  it("maps independent yoke, rudder and brake inputs", () => {
    expect(keyboardPilotInputs(new Set(["KeyS", "KeyA", "KeyE", "KeyZ"]))).toEqual({
      pitch: 1, roll: -1, rudder: 1, brakes: [1, 0],
    });
  });

  it("cancels opposed inputs and releases to neutral", () => {
    expect(keyboardPilotInputs(new Set(["KeyW", "KeyS", "KeyQ", "KeyE", "KeyX"]))).toEqual({
      pitch: 0, roll: 0, rudder: 0, brakes: [0, 1],
    });
    expect(keyboardPilotInputs(new Set())).toEqual({ pitch: 0, roll: 0, rudder: 0, brakes: [0, 0] });
  });
});
