"use client";

import { useEffect, useMemo, useState } from 'react';
import { useAircraftStore } from '@/store/aircraftStore';
import { AircraftAudio } from './aircraftAudio';

export function AircraftSound() {
  const audio = useMemo(() => new AircraftAudio(), []);
  const [volume, setVolume] = useState(35);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { audio.setOptions(volume / 100, muted); }, [audio, volume, muted]);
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
    let mounted = true;
    const unlock = (event: Event) => {
      // The explicit button owns its gesture. Auto-unlocking on its pointer-down
      // could rerender it as "Mute" before pointer-up, immediately muting again.
      if (event.target instanceof Element && event.target.closest('[data-aircraft-audio-controls]')) return;
      if (muted || audio.running) return;
      void audio.enable().then(ok => {if (mounted) {setReady(ok); setFailed(!ok);}});
    };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    return () => {mounted = false; window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock);};
  }, [audio, muted]);

  const toggle = async () => {
    if (!muted && ready && !failed) {setMuted(true); audio.setOptions(volume / 100, true); return;}
    setMuted(false); audio.setOptions(volume / 100, false);
    const ok = await audio.enable(); setReady(ok); setFailed(!ok);
  };

  return <section data-aircraft-audio-controls aria-label="APU and engine sound" className="absolute bottom-3 right-3 flex items-center gap-2 rounded bg-black/75 px-3 py-2 text-xs text-white">
    <button type="button" onClick={() => {void toggle();}} aria-label={muted ? 'Unmute aircraft sound' : ready ? 'Mute aircraft sound' : 'Enable aircraft sound'}
      aria-pressed={ready && !muted} className="rounded border border-white/30 px-2 py-1">
      {failed ? 'Retry sound' : muted ? 'Sound muted' : ready ? 'Sound on' : 'Enable sound'}
    </button>
    <label className="flex items-center gap-2">APU / engines
      <input aria-label="Aircraft sound volume" type="range" min="0" max="100" value={volume}
        onChange={event => setVolume(Number(event.target.value))} className="w-20" />
    </label>
    <span className="text-white/60">Synthesized</span>
  </section>;
}
