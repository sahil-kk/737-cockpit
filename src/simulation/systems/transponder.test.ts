import { describe, it, expect } from "vitest";
import { setXpdrDigit, setXpdrMode, getXpdrCode, transponderReplying } from "./transponder";

describe("transponder", () => {
  const base = { digits: [1, 2, 0, 0] as [number, number, number, number], mode: 1 as 0 | 1 | 2 | 3 | 4 | 5 };
  it("sets digits", () => {
    expect(setXpdrDigit(base, 1, 3).digits).toEqual([3, 2, 0, 0]);
    expect(setXpdrDigit(base, 2, 4).digits).toEqual([1, 4, 0, 0]);
    expect(setXpdrDigit(base, 3, 5).digits).toEqual([1, 2, 5, 0]);
    expect(setXpdrDigit(base, 4, 6).digits).toEqual([1, 2, 0, 6]);
  });
  it("clamps digits 0-7", () => {
    expect(setXpdrDigit(base, 1, -1).digits[0]).toBe(0);
    expect(setXpdrDigit(base, 1, 8).digits[0]).toBe(7);
  });
  it("sets mode", () => {
    expect(setXpdrMode(base, 1).mode).toBe(1);
    expect(setXpdrMode(base, 2).mode).toBe(2);
    expect(setXpdrMode(base, 5).mode).toBe(5);
    expect(setXpdrMode(base, 6 as 5).mode).toBe(1);
  });
  it("replies only outside TEST and STBY", () => {
    expect([0, 1, 2, 3, 4, 5].map(mode => transponderReplying({ ...base, mode: mode as 0 }))).toEqual([false, false, true, true, true, true]);
  });
  it("gets code", () => {
    expect(getXpdrCode({ digits: [1, 2, 3, 4], mode: 0 })).toBe("1234");
  });
});