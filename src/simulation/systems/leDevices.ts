import type { AircraftState } from '../AircraftState';
import { overheadOutputs } from './overhead';

export type LeDeviceLight = { transit: boolean; extended: boolean; fullExtended: boolean };

/** LE DEVICES annunciator (aft overhead). On the NG the four Krueger flaps go
 * full extended with any trailing-edge flap selection, the eight slats go to
 * EXT for flaps 1-5 and FULL EXT for flaps 10-40, all driven by system B.
 * Device motion is not modelled: with system B pressure (and DC for the lamps)
 * the devices follow the flap lever at once, so TRANSIT never lights in use. */
export function leDeviceLights(aircraft: AircraftState): { flaps: LeDeviceLight[]; slats: LeDeviceLight[] } {
  const out = overheadOutputs(aircraft);
  const index = aircraft.flightControls.flapIndex;
  const moved = out.dc && out.hydB && index > 0;
  const flap: LeDeviceLight = { transit: false, extended: false, fullExtended: moved };
  const slat: LeDeviceLight = { transit: false, extended: moved && index <= 3, fullExtended: moved && index >= 4 };
  return { flaps: Array.from({ length: 4 }, () => flap), slats: Array.from({ length: 8 }, () => slat) };
}
