// 31 degrees TOTAL between ON and OFF; each endpoint is 15.5 from neutral.
export const TOGGLE_DETENT_ANGLE = 15.5 * Math.PI / 180;

// A Blender -Y handle exports along glTF +Z. Positive X rotation moves
// its tip DOWN the panel, toward ON; negative moves it toward OFF.
export function toggleAngle(active: boolean) {
  return active ? TOGGLE_DETENT_ANGLE : -TOGGLE_DETENT_ANGLE;
}
