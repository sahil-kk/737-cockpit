import { describe, it, expect } from "vitest";
import { setThrottle } from "./engines";
import type { EngineState } from "../AircraftState";

const base: EngineState = { throttle: [0, 0] };

describe("setThrottle", () => {
  it("sets the given engine's throttle without affecting the other engine", () => {
    const result = setThrottle(base, 0, 75);
    expect(result.throttle).toEqual([75, 0]);
  });

  it("sets engine 1 independently", () => {
    const result = setThrottle({ throttle: [75, 0] }, 1, 40);
    expect(result.throttle).toEqual([75, 40]);
  });

  it("does not mutate the input", () => {
    const input = { throttle: [0, 0] as [number, number] };
    setThrottle(input, 0, 75);
    expect(input.throttle).toEqual([0, 0]);
  });
});
