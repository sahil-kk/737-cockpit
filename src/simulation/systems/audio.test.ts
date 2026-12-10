import { describe, it, expect } from "vitest";
import { setRadioTransmit, setSpeaker } from "./audio";

describe("audio", () => {
  it("sets radio transmit", () => {
    const state = { radioTransmitOn: false, speakerOn: false };
    expect(setRadioTransmit(state, true)).toEqual({ radioTransmitOn: true, speakerOn: false });
    expect(setRadioTransmit(state, false)).toEqual({ radioTransmitOn: false, speakerOn: false });
  });
  it("sets speaker", () => {
    const state = { radioTransmitOn: false, speakerOn: false };
    expect(setSpeaker(state, true)).toEqual({ radioTransmitOn: false, speakerOn: true });
    expect(setSpeaker(state, false)).toEqual({ radioTransmitOn: false, speakerOn: false });
  });
  it("does not mutate input", () => {
    const a = { radioTransmitOn: false, speakerOn: false };
    const b = { radioTransmitOn: false, speakerOn: false };
    setRadioTransmit(a, true);
    setSpeaker(b, true);
    expect(a.radioTransmitOn).toBe(false);
    expect(b.speakerOn).toBe(false);
  });
});