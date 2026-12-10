import dimensions from './homebuilder-dimensions.json';

// Existing instrument assets were authored in mixed legacy units. These
// explicit adapters place them against the new metre-based airframe datums.
// They do not certify the legacy control geometry itself.
export const FRONT_SCALE = dimensions.mipWidth / (1950 * .00046);
export const FRONT_POSITION: [number, number, number] = [
  0, dimensions.pfdLowerEdgeHeight - (1.32 - 577.5 * .00046) * FRONT_SCALE,
  -.902 * FRONT_SCALE,
];
// Flight controls are authored full-size in cockpit coordinates
// (scripts/blender/build_flight_controls.py), so they need no adapter.
export const FLIGHT_CONTROL_SCALE: [number, number, number] = [1, 1, 1];
export const FLIGHT_CONTROL_POSITION: [number, number, number] = [0, 0, 0];
export const PEDESTAL_PLACEMENTS: Record<string, { position: number[]; size: number[] }> = {
  // Full-width engine/APU fire panel: first row of the aft pedestal.
  fire: { position: [0, .388, -.556], size: [.446, .076] },
  'vhf-radio': { position: [.15, .408, -.705], size: [.147, .065] },
  'nav-radio': { position: [-.15, .408, -.705], size: [.147, .065] },
  audio: { position: [.15, .419, -.86], size: [.147, .065] },
  transponder: { position: [-.15, .419, -.86], size: [.147, .065] },
  trim: { position: [0, .430, -1.015], size: [.441, .07] },
};
