"use client";

import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { playControlSound } from './controlSound';
import { FLAP_DETENTS } from '@/simulation/AircraftState';

const PATH = '/models/throttle-quadrant.glb';
function control(object: THREE.Object3D): THREE.Object3D | undefined {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (typeof o.userData.controlId === 'string') return o;
  }
}

export function ThrottleQuadrant() {
  const { scene } = useGLTF(PATH);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    // Real NG quadrants are dark grey; the black trim wheels keep their white stripes.
    clone.traverse(o => {
      if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).name !== 'Quadrant neutral grey paint') return;
      o.material = (o.material as THREE.MeshStandardMaterial).clone();
      (o.material as THREE.MeshStandardMaterial).color.set('#34383b');
    });
    return clone;
  }, [scene]);
  const controls = useMemo(() => {
    const result: THREE.Object3D[] = [];
    model.traverse(o => { if (o.userData.controlId) result.push(o); });
    return result;
  }, [model]);
  useFrame((_, delta) => {
    const state = useAircraftStore.getState();
    const index = model.getObjectByName('STAB_TRIM_INDEX');
    if (index) {
      const z = .075 - state.overhead.controls.stabilizerTrim * .01;
      // Export maps Blender deck Y to runtime -Z.
      index.position.z = z;
      index.position.y = .018 - .040 * (z / .18) ** 2 + .005;
    }
    for (const o of controls) {
      const id = o.userData.controlId as string;
      if (o.userData.controlType === 'push') continue;
      const selection = controlValue(state, id);
      if (o.userData.controlType === 'trimWheel') {
        // Both wheels are mechanically linked to the same stabilizer-trim state.
        // eslint-disable-next-line react-hooks/immutability
        o.rotation.x = THREE.MathUtils.damp(o.rotation.x, (selection - 5) * Math.PI / 2, 14, delta);
        continue;
      }
      const value = id === 'flaps' ? FLAP_DETENTS.indexOf(selection as typeof FLAP_DETENTS[number]) : selection;
      // +X rotation tips a lever aft (toward the crew). Thrust levers: idle aft,
      // full thrust forward. Flap and speed-brake levers run the other way:
      // flaps UP / speed brake DOWN forward; ARMED just aft of DOWN; UP full aft.
      const target = id === 'speedBrake' ? [-.42, -.30, .42][value] ?? -.42
        : id === 'flaps' ? -.42 + .84 * value / o.userData.maximum
        : o.userData.controlType === 'reverser' ? -value * .75
        : id.startsWith('fuel') || id.startsWith('trim') ? (value ? -.27 : .27)
        : .42 - .84 * value / o.userData.maximum;
      // Three.js scene nodes are animated imperatively, not React state.
      o.rotation.x = THREE.MathUtils.damp(o.rotation.x, target, 14, delta);
    }
  });
  const click = (e: ThreeEvent<MouseEvent>) => {
    const o = control(e.object); if (!o) return;
    e.stopPropagation();
    const state = useAircraftStore.getState();
    const id = o.userData.controlId as string;
    const value = nextControlValue(state, id, controlValue(state, id), id.startsWith('throttle') ? 5 : 1, e.shiftKey);
    operateControl(state, id, value);
    void playControlSound(o.userData.controlType);
  };
  // Raised so the stab trim wheel axle is 437 mm above the floor (homebuilder sheet).
  return <group position={[0, .462, -.3575]} rotation={[0, Math.PI, 0]}>
    <primitive object={model} onClick={click}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { if (control(e.object)) { e.stopPropagation(); document.body.style.cursor = 'pointer'; } }}
      onPointerOut={() => { document.body.style.cursor = 'default'; }} />
  </group>;
}
useGLTF.preload(PATH);
