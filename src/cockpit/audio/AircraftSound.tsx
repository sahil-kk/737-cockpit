"use client";

import { useEffect, useMemo } from 'react';
import { useAircraftStore } from '@/store/aircraftStore';
import { AircraftAudio } from './aircraftAudio';

/** Headless aircraft sound: starts on the first click or key press (browsers
 * need a gesture) and has no on-screen controls. */
export function AircraftSound() {
  const audio = useMemo(() => new AircraftAudio(), []);
  useEffect(() => { audio.setOptions(.35, false); }, [audio]);
  useEffect(() => {
    let frame = 0, previous = performance.now();
    const update = (now: number) => {
      audio.update(useAircraftStore.getState(), (now - previous) / 1000);
      previous = now; frame = requestAnimationFrame(update);
    };
    const visibility = () => audio.setVisible(!document.hidden);
    visibility(); frame = requestAnimationFrame(update);
    document.addEventListener('visibilitychange', visibility);
    return () => {cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', visibility); audio.dispose();};
  }, [audio]);
  useEffect(() => {
    const unlock = () => { if (!audio.running) void audio.enable(); };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    return () => {window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock);};
  }, [audio]);
  return null;
}
