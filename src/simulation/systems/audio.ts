import type { AudioState } from "../AircraftState";

export function setRadioTransmit(state: AudioState, on: boolean): AudioState {
  return { ...state, radioTransmitOn: on };
}

export function setSpeaker(state: AudioState, on: boolean): AudioState {
  return { ...state, speakerOn: on };
}