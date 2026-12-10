import { describe, it, expect } from "vitest";
import { setSpeedBrakeIndex, setFlapIndex, setGearPosition, setPilotInputs,
  setAutobrakeSelection } from "./flightControls";
import type { FlightControlsState } from "../AircraftState";

const base: FlightControlsState = { speedBrakeIndex: 0, flapIndex: 0, gearPosition: 0, autobrakeSelection: 1,
  pitch: 0, roll: 0, rudder: 0, brakes: [0, 0], yokeTrim: { captain: [0, 0], fo: [0, 0] } };

describe("setPilotInputs", () => {
  it("clamps axes and independent toe brakes without modifying detents or the input", () => {
    const changed = setPilotInputs(base, { pitch: 2, roll: -2, rudder: .5, brakes: [-1, 2] });
    expect(changed).toEqual({ ...base, pitch: 1, roll: -1, rudder: .5, brakes: [0, 1] });
    expect(base.pitch).toBe(0);
  });

  it("returns the same state for unchanged inputs and neutralizes non-finite values", () => {
    expect(setPilotInputs(base, { pitch: 0, roll: 0, rudder: 0, brakes: [0, 0] })).toBe(base);
    expect(setPilotInputs(base, { pitch: NaN, roll: Infinity, rudder: -Infinity,
      brakes: [NaN, Infinity] })).toBe(base);
  });
});

describe("setSpeedBrakeIndex", () => {
  it("sets the speed brake detent index", () => {
    expect(setSpeedBrakeIndex(base, 1).speedBrakeIndex).toBe(1);
  });

  it("does not mutate the input", () => {
    const input = { ...base };
    setSpeedBrakeIndex(input, 2);
    expect(input.speedBrakeIndex).toBe(0);
  });
});

describe("setFlapIndex", () => {
  it("sets the flap detent index", () => {
    expect(setFlapIndex(base, 4).flapIndex).toBe(4);
  });

  it("does not mutate the input", () => {
    const input = { ...base };
    setFlapIndex(input, 4);
    expect(input.flapIndex).toBe(0);
  });
});

describe("setGearPosition", () => {
  it("sets the gear-handle detent selection", () => {
    expect(setGearPosition(base, 1).gearPosition).toBe(1);
    expect(setGearPosition(base, 2).gearPosition).toBe(2);
  });

  it("does not mutate the input", () => {
    const input = { ...base };
    setGearPosition(input, 1);
    expect(input.gearPosition).toBe(0);
  });
});

describe("setAutobrakeSelection", () => {
  it("stores valid cockpit selector detents but rejects invalid inputs", () => {
    expect(setAutobrakeSelection(base, 5).autobrakeSelection).toBe(5);
    expect(setAutobrakeSelection(base, 1)).toBe(base);
    for (const invalid of [-1, 6, 1.5, Infinity, NaN]) expect(setAutobrakeSelection(base, invalid)).toBe(base);
  });
});
