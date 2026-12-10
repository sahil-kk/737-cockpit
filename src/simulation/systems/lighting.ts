import type { LightingState } from "../AircraftState";

export function setBeacon(state: LightingState, on: boolean): LightingState {
  return { ...state, beaconOn: on };
}

export function setStrobe(state: LightingState, on: boolean): LightingState {
  return { ...state, strobeOn: on };
}

export function setNavigationLights(state: LightingState, on: boolean): LightingState {
  return { ...state, navigationLightsOn: on };
}

export function setLogoLight(state: LightingState, on: boolean): LightingState {
  return { ...state, logoLightOn: on };
}

export function setLandingLights(state: LightingState, on: boolean): LightingState {
  return { ...state, landingLightsOn: on };
}

export function setTaxiLight(state: LightingState, on: boolean): LightingState {
  return { ...state, taxiLightOn: on };
}

export function setRunwayTurnoff(state: LightingState, on: boolean): LightingState {
  return { ...state, runwayTurnoffOn: on };
}

export function setWingLight(state: LightingState, on: boolean): LightingState {
  return { ...state, wingLightOn: on };
}

export function setWheelWellLight(state: LightingState, on: boolean): LightingState {
  return { ...state, wheelWellLightOn: on };
}