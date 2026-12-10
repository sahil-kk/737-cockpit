import type { AircraftState } from '../AircraftState';

export const NAVIGATION_SELECTORS = ['vhfNav', 'irsSource', 'fmcSource'] as const;
export type NavigationSource = 1 | 2;

/** Source selection only: no invented receiver signals or navigation solutions. */
export function navigationSources(state: AircraftState) {
  const route = (selection: number): [NavigationSource, NavigationSource] =>
    selection === 0 ? [1, 1] : selection === 2 ? [2, 2] : [1, 2];
  const c = state.overhead.controls;
  return { vhfNav: route(c.vhfNav), irs: route(c.irsSource), fmc: route(c.fmcSource) };
}
