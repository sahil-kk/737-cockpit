import { describe, it, expect } from "vitest";
import { setApuSwitch, tickApu, APU_START_DURATION, apuEgt, apuEgtNeedleAngle, APU_PEAK_START_EGT, APU_IDLE_EGT } from "./apu";
import type { ElectricalState } from "../AircraftState";

const base: ElectricalState = {
  batteryOn: false,
  standbyPowerOn: false,
  standbyPowerMode: 'OFF',
  groundPowerAvailable: true,
  groundPowerOn: false,
  busTransferAuto: true,
  apuSwitchOn: false,
  apuPhase: "off",
  apuStartElapsed: 0,
  apuGeneratorOn: false, apuGenerator2On: false,
  engineGeneratorOn: [false, false], engineGeneratorAvailable: [false, false], engineDriveDisconnected: [false, false],
  busPowered: false,
  batteryCharge: 1, trFailed: [false, false, false], apuFault: false,
};

describe("setApuSwitch", () => {
  it("refuses to start without battery power", () => {
    const result = setApuSwitch(base, true);
    expect(result).toEqual(base);
  });

  it("begins starting when battery is on", () => {
    const result = setApuSwitch({ ...base, batteryOn: true, busPowered: true }, true);
    expect(result.apuSwitchOn).toBe(true);
    expect(result.apuPhase).toBe("starting");
    expect(result.apuStartElapsed).toBe(0);
  });

  it("is a no-op if already switched on", () => {
    const starting: ElectricalState = {
      ...base,
      batteryOn: true,
      busPowered: true,
      apuSwitchOn: true,
      apuPhase: "starting",
      apuStartElapsed: 3,
    };
    expect(setApuSwitch(starting, true)).toEqual(starting);
  });

  it("shuts the APU down and drops the bus if nothing else powers it", () => {
    const running: ElectricalState = {
      ...base,
      apuSwitchOn: true,
      apuPhase: "running",
      apuGeneratorOn: true,
      busPowered: true,
    };
    const result = setApuSwitch(running, false);
    expect(result.apuSwitchOn).toBe(false);
    expect(result.apuPhase).toBe("off");
    expect(result.apuGeneratorOn).toBe(false);
    expect(result.busPowered).toBe(false);
  });

  it("does not mutate the input", () => {
    const input = { ...base, batteryOn: true, busPowered: true };
    setApuSwitch(input, true);
    expect(input.apuPhase).toBe("off");
  });
});

describe("tickApu", () => {
  it("does nothing when not starting", () => {
    expect(tickApu(base, 1)).toEqual(base);
  });

  it("accumulates elapsed time while starting", () => {
    const starting: ElectricalState = { ...base, batteryOn: true, busPowered: true, apuSwitchOn: true, apuPhase: "starting" };
    const result = tickApu(starting, 2);
    expect(result.apuStartElapsed).toBe(2);
    expect(result.apuPhase).toBe("starting");
  });

  it("reaches running state without automatically connecting its generator", () => {
    const starting: ElectricalState = { ...base, batteryOn: true, busPowered: true, apuSwitchOn: true, apuPhase: "starting" };
    const result = tickApu(starting, APU_START_DURATION + 1);
    expect(result.apuPhase).toBe("running");
    expect(result.apuGeneratorOn).toBe(false);
    expect(result.busPowered).toBe(true);
    expect(result.apuStartElapsed).toBe(APU_START_DURATION);
  });

  it("does not mutate the input", () => {
    const input: ElectricalState = { ...base, batteryOn: true, busPowered: true, apuSwitchOn: true, apuPhase: "starting" };
    tickApu(input, 1);
    expect(input.apuStartElapsed).toBe(0);
  });

  it("aborts a start when the electrical bus loses power", () => {
    const starting = { ...base, apuSwitchOn: true, apuPhase: "starting" as const, apuStartElapsed: 7 };
    const result = tickApu(starting, APU_START_DURATION);
    expect(result.apuPhase).toBe("off");
    expect(result.apuSwitchOn).toBe(false);
    expect(result.apuStartElapsed).toBe(0);
    expect(result.busPowered).toBe(false);
  });

  it("continues starting when ground power replaces the battery", () => {
    const starting = { ...base, groundPowerOn: true, busPowered: true, apuSwitchOn: true, apuPhase: "starting" as const, apuStartElapsed: 4 };
    expect(tickApu(starting, 1).apuStartElapsed).toBe(5);
  });
});

describe("apuEgt", () => {
  const powered = { dc: true, bleed: false, generatorBuses: 0 };
  it("reads zero before light-off and without DC power", () => {
    expect(apuEgt({ ...base, apuPhase: 'starting', apuStartElapsed: 3 }, powered)).toBe(0);
    expect(apuEgt({ ...base, apuPhase: 'running' }, { ...powered, dc: false })).toBe(0);
  });
  it("peaks during the start, then settles to idle", () => {
    const peak = apuEgt({ ...base, apuPhase: 'starting', apuStartElapsed: APU_START_DURATION * .45 }, powered);
    expect(peak).toBeCloseTo(APU_PEAK_START_EGT);
    const end = apuEgt({ ...base, apuPhase: 'starting', apuStartElapsed: APU_START_DURATION - .01 }, powered);
    expect(end).toBeGreaterThan(APU_IDLE_EGT); expect(end).toBeLessThan(APU_IDLE_EGT + 1);
    expect(apuEgt({ ...base, apuPhase: 'running' }, powered)).toBe(APU_IDLE_EGT);
  });
  it("rises with generator and bleed load", () => {
    const idle = apuEgt({ ...base, apuPhase: 'running' }, powered);
    const loaded = apuEgt({ ...base, apuPhase: 'running' }, { dc: true, bleed: true, generatorBuses: 2 });
    expect(loaded).toBeGreaterThan(idle + 150);
  });
  it("maps the scale ends to ±128°", () => {
    expect(apuEgtNeedleAngle(0)).toBeCloseTo(-128 * Math.PI / 180);
    expect(apuEgtNeedleAngle(1000)).toBeCloseTo(128 * Math.PI / 180);
    expect(apuEgtNeedleAngle(5000)).toBeCloseTo(128 * Math.PI / 180);
  });
});
