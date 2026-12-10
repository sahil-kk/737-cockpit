import dimensions from '@/cockpit/homebuilder-dimensions.json';
import installation from '@/cockpit/cockpit-installation.json';

const panel = dimensions.forwardOverhead;
const rise = panel.aftHeight - panel.forwardHeight;
const run = Math.sqrt(panel.length ** 2 - rise ** 2);
export const OVERHEAD_POSITION: [number, number, number] = [0,
  (panel.forwardHeight + panel.aftHeight) / 2,
  -panel.forwardSetback - run / 2 + installation.forwardOverheadForwardShift];
export const OVERHEAD_TILT_DEG = 90 + Math.asin(rise / panel.length) * 180 / Math.PI;
export const OVERHEAD_SCALE: [number, number, number] = [panel.width / .4, panel.length / .398, 1];

export function overheadVerticalEdges() {
  return { forward: panel.forwardHeight, aft: panel.aftHeight };
}
