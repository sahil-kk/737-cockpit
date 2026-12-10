import { describe, it, expect } from "vitest";
import {
  setBeacon,
  setStrobe,
  setNavigationLights,
  setLogoLight,
  setLandingLights,
  setTaxiLight,
  setRunwayTurnoff,
  setWingLight,
  setWheelWellLight,
} from "./lighting";
import type { LightingState } from '../AircraftState';

const baseState: LightingState = {
  beaconOn: false,
  strobeOn: false,
  navigationLightsOn: false,
  logoLightOn: false,
  landingLightsOn: false,
  taxiLightOn: false,
  runwayTurnoffOn: false,
  wingLightOn: false,
  wheelWellLightOn: false,
};

describe("lighting", () => {
  const cases = [
    { fn: setBeacon, prop: "beaconOn" as keyof LightingState },
    { fn: setStrobe, prop: "strobeOn" as keyof LightingState },
    { fn: setNavigationLights, prop: "navigationLightsOn" as keyof LightingState },
    { fn: setLogoLight, prop: "logoLightOn" as keyof LightingState },
    { fn: setLandingLights, prop: "landingLightsOn" as keyof LightingState },
    { fn: setTaxiLight, prop: "taxiLightOn" as keyof LightingState },
    { fn: setRunwayTurnoff, prop: "runwayTurnoffOn" as keyof LightingState },
    { fn: setWingLight, prop: "wingLightOn" as keyof LightingState },
    { fn: setWheelWellLight, prop: "wheelWellLightOn" as keyof LightingState },
  ] as const;

  for (const { fn, prop } of cases) {
    describe(fn.name, () => {
      it("turns the light on", () => {
        expect(fn({ ...baseState, [prop]: false }, true)).toEqual(expect.objectContaining({ [prop]: true }));
      });
      it("turns the light off", () => {
        expect(fn({ ...baseState, [prop]: true }, false)).toEqual(expect.objectContaining({ [prop]: false }));
      });
      it("does not mutate the input", () => {
        const input = { ...baseState, [prop]: false };
        fn(input, true);
        expect(input[prop]).toBe(false);
      });
    });
  }
});