"use client";

import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';

/** Full-screen loading status shown until the cockpit's first rendered frame.
 * Progress comes from the three.js loading manager (GLB models, textures). */
export function LoadingOverlay({ ready }: { ready: boolean }) {
  const { progress, item } = useProgress();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setGone(true), 600);
    return () => clearTimeout(timer);
  }, [ready]);
  if (gone) return null;
  const pct = ready ? 100 : Math.min(99, Math.round(progress));
  const file = item?.split('/').pop()?.replace(/\.(glb|gltf|png|jpg)$/, '').replaceAll('-', ' ');
  return (
    <div role="status" aria-live="polite"
      className={`absolute inset-0 z-50 flex items-center justify-center bg-[#0b0f12] transition-opacity duration-500 ${ready ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
      <div className="w-64 font-mono text-white">
        <div className="mb-4 flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
          </span>
          <span className="text-xs tracking-[0.3em] text-white/80">PREPARING FLIGHT DECK</span>
        </div>
        <div className="h-px w-full overflow-hidden bg-white/10">
          <div className="h-full bg-amber-400 transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-white/40">
          <span className="truncate pr-2">{ready ? 'ready' : file ? `loading ${file}` : 'starting'}</span>
          <span>{pct}%</span>
        </div>
      </div>
    </div>
  );
}
