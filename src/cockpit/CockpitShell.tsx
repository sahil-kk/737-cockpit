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
      if (!(child instanceof THREE.Mesh)) return;
      child.raycast = () => {};
      // NG flight-deck sidewalls and ceiling are a cream/off-white lining,
      // not the mid grey the shell was authored in.
      const material = child.material as THREE.MeshStandardMaterial;
      if (material.name === 'Airframe moulded grey liner') material.color.set('#c9c1aa');
      if (material.name === 'Airframe warm roof liner') material.color.set('#d4cdb8');
      // Windshield glass: faint blue-green tint and visible sky reflections.
      if (material.name === 'Airframe neutral glazing') {
        material.color.set('#a7bcc0'); material.opacity = .1; material.transparent = true;
        material.roughness = .03; material.metalness = 0; material.envMapIntensity = 5;
        material.depthWrite = false;
      }
    });
  }, [scene]);
  return <primitive object={scene} />;
}

useGLTF.preload(PATH);
