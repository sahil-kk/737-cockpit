import { createContext, useContext } from 'react';
import * as THREE from 'three';

export type TimeOfDay = 'day' | 'dusk' | 'night';
export const TIMES_OF_DAY: TimeOfDay[] = ['day', 'dusk', 'night'];

/** Everything that changes with the time of day. Values are chosen by eye for
 * a believable look, not from photometric data. */
export interface TimeLighting {
  /** Direction towards the sun (or moon at night). Runtime frame: +x captain side, +z forward. */
  sunDirection: THREE.Vector3;
  sunColor: string;
  /** Sun intensity with GRAPHICS HIGH (tone mapped) and LOW. */
  sunIntensity: { high: number; low: number };
  /** Atmospheric sky shader; at night a plain dark background instead. */
  sky: { turbidity: number; rayleigh: number } | null;
  background: string;
  fog: { color: string; near: number; far: number };
  ambient: number;
  hemisphere: { sky: string; ground: string; intensity: number };
  /** Multiplier for the flight deck's daylight fill lights. */
  interiorFill: number;
  /** 0 = full daylight, 1 = full night: drives panel backlighting, terminal
   * window lights and apron floodlights. */
  darkness: number;
}

export const TIME_LIGHTING: Record<TimeOfDay, TimeLighting> = {
  // Morning sun low on the captain's side, through the side and front windows.
  day: {
    sunDirection: new THREE.Vector3(.78, .55, .45).normalize(),
    sunColor: '#fff1dc', sunIntensity: { high: 2.6, low: 1.7 },
    sky: { turbidity: 5, rayleigh: 1.1 }, background: '#829aa6',
    fog: { color: '#c3d0d9', near: 350, far: 2600 },
    ambient: .28, hemisphere: { sky: '#bccbd8', ground: '#3a352e', intensity: .5 },
    interiorFill: 1, darkness: 0,
  },
  // Sun a few degrees above the horizon ahead and to the right: long warm
  // light across the glareshield and the F/O side.
  dusk: {
    sunDirection: new THREE.Vector3(-.5, .1, .86).normalize(),
    sunColor: '#ffaa66', sunIntensity: { high: 1.9, low: 1.3 },
    sky: { turbidity: 9, rayleigh: 2.6 }, background: '#8a6f63',
    fog: { color: '#b88f78', near: 250, far: 2200 },
    ambient: .16, hemisphere: { sky: '#d0a68c', ground: '#2b241f', intensity: .34 },
    interiorFill: .55, darkness: .45,
  },
  // Dim moonlight; the apron is lit by its flood masts, the deck by panel lighting.
  night: {
    sunDirection: new THREE.Vector3(.35, .7, -.3).normalize(),
    sunColor: '#8ea4d4', sunIntensity: { high: .22, low: .18 },
    sky: null, background: '#060a11',
    fog: { color: '#0a0f17', near: 150, far: 1400 },
    // A little above true darkness so shapes stay readable with every light off.
    ambient: .075, hemisphere: { sky: '#33425e', ground: '#1c160e', intensity: .24 },
    interiorFill: .18, darkness: 1,
  },
};

export const TimeContext = createContext<TimeOfDay>('day');
export const useTimeLighting = () => TIME_LIGHTING[useContext(TimeContext)];
