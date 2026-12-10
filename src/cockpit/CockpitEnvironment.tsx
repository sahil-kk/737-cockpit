"use client";

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Image-based fill light generated locally (no HDR download): gives paint,
 * metal and glass the soft reflections of an enclosed flight deck instead of
 * flat, single-colour shading. */
export function CockpitEnvironment({ intensity = .18 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, .04);
    // Three.js scene properties are imperative renderer state, not React state.
    // eslint-disable-next-line react-hooks/immutability
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      target.dispose(); pmrem.dispose();
      room.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    };
  }, [gl, scene, intensity]);
  return null;
}
