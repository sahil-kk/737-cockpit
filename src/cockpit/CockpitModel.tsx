"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

const MODEL_PATH = "/models/737-cockpit.glb";

interface CockpitModelProps {
  position?: THREE.Vector3Tuple;
  rotation?: THREE.Vector3Tuple;
  scale?: number;
}

export function CockpitModel({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: CockpitModelProps) {
  const { scene } = useGLTF(MODEL_PATH);

  useMemo(() => {
    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.frustumCulled = false;
      child.geometry.computeBoundingSphere();
      child.geometry.computeBoundingBox();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        material.side = THREE.DoubleSide;
      }
      child.raycast = () => {};
    });
  }, [scene]);

  return (
    <primitive
      object={scene}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}

useGLTF.preload(MODEL_PATH);
