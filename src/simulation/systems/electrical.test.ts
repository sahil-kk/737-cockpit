import { describe, it, expect } from "vitest";
import {
  toggleApuGenerator,
  toggleBattery,
  toggleBusTransfer,
  toggleGroundPower,
  toggleStandbyPower,
} from "./electrical";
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

describe("toggleBattery", () => {
  it("flips OFF to ON and powers the bus", () => {
    const result = toggleBattery(base);
    expect(result.batteryOn).toBe(true);
    expect(result.busPowered).toBe(true);
  });

  it("flips ON to OFF and unpowers the bus when the APU generator is also off", () => {
    const result = toggleBattery({ ...base, batteryOn: true, busPowered: true });
    expect(result.batteryOn).toBe(false);
    expect(result.busPowered).toBe(false);
  });

  it("keeps the bus powered when the APU generator is running", () => {
    const result = toggleBattery({
      ...base,
      batteryOn: true,
      apuPhase: "running",
      apuGeneratorOn: true,
      busPowered: true,
    });
    expect(result.batteryOn).toBe(false);
    expect(result.busPowered).toBe(true);
  });

  it("does not mutate the input", () => {
    const input = { ...base };
    toggleBattery(input);
    expect(input.batteryOn).toBe(false);
  });
});

describe("overhead electrical controls", () => {
  it("records standby-power and bus-transfer switch positions", () => {
    expect(toggleStandbyPower(base).standbyPowerOn).toBe(true);
    expect(toggleBusTransfer(base).busTransferAuto).toBe(false);
  });

  it("connects available ground power to the bus", () => {
    const result = toggleGroundPower(base);
    expect(result.groundPowerOn).toBe(true);
    expect(result.busPowered).toBe(true);
  });

  it("cannot connect unavailable ground power", () => {
    expect(toggleGroundPower({ ...base, groundPowerAvailable: false })).toEqual({
      ...base,
      groundPowerAvailable: false,
    });
  });

  it("connects the APU generator only after the APU is running", () => {
    expect(toggleApuGenerator(base)).toEqual(base);
    const result = toggleApuGenerator({ ...base, apuPhase: "running" });
    expect(result.apuGeneratorOn).toBe(true);
    expect(result.busPowered).toBe(true);
  });
});
