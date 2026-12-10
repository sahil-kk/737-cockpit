import type * as THREE from "three";

export type CockpitView = "captain" | "centre" | "fo";

// The centre development view is above the throttle pedestal and aft of the
// front panel. It is not a third crew seat.
export const COCKPIT_VIEW_POSITIONS: Record<CockpitView, THREE.Vector3Tuple> = {
  captain: [0.51, 1.20, -0.60],
  centre: [0, 1.04, -1.10],
  fo: [-0.51, 1.20, -0.60],
};
