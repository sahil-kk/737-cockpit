import { describe, it, expect } from "vitest";
import { setXpdrDigit, setXpdrMode, getXpdrCode } from "./transponder";

describe("transponder", () => {
  const base = { digits: [1, 2, 0, 0] as [number, number, number, number], mode: 0 as 0 | 1 | 2 };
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
  });
  it("gets code", () => {
    expect(getXpdrCode({ digits: [1, 2, 3, 4], mode: 0 })).toBe("1234");
  });
});