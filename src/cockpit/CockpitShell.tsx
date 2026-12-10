"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

const PATH = "/models/cockpit-shell.glb";

export function CockpitShell() {
  const { scene } = useGLTF(PATH);
  useMemo(() => {
    // The enclosure is scenery, never a target for panel-control clicks.
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) child.raycast = () => {};
    });
  }, [scene]);
  return <primitive object={scene} />;
}

useGLTF.preload(PATH);
