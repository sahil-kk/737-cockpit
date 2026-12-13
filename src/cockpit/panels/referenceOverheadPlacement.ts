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

const aft = dimensions.aftOverhead;
const aftRise = aft.aftHeight - aft.forwardHeight;
const aftRun = Math.sqrt(aft.length ** 2 - aftRise ** 2);
/** Aft overhead (IRS/oxygen) panels continue straight on from the forward
 * overhead's aft edge, as one console (matches the shell's aft tray). */
export const AFT_OVERHEAD_POSITION_Y = (aft.aftHeight + aft.forwardHeight) / 2 - .012;
export const AFT_OVERHEAD_POSITION_Z = -(panel.forwardSetback + run - installation.forwardOverheadForwardShift + aftRun / 2);
export const AFT_OVERHEAD_ROTATION_X = Math.PI / 2 + Math.atan2(aftRise, aftRun);
/** Aft tray size (width across, length along the slope), metres. */
export const AFT_OVERHEAD_WIDTH = aft.width;
export const AFT_OVERHEAD_LENGTH = aft.length;
