"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { COCKPIT_VIEW_POSITIONS, type CockpitView } from "./cockpitViews";

export type CrewSeat = CockpitView;

// Aft-overhead controls sit behind the crew eye point; an 80° yaw clamp made
// them impossible to operate without an inspection-camera relocation.
const YAW_LIMIT = THREE.MathUtils.degToRad(150);
const PITCH_LIMIT_UP = THREE.MathUtils.degToRad(85);
const PITCH_LIMIT_DOWN = THREE.MathUtils.degToRad(50);
const LOOK_SMOOTHING = 6;

// Three's default camera gaze is -Z. In this model that direction faces aft (the
// circuit-breaker wall behind the seats), not forward toward the panel/windshield —
// confirmed by looking at it live. Rotate the base gaze 180° so mouse-centered = forward.
const BASE_YAW = Math.PI;

export function CockpitCamera({ seat }: { seat: CrewSeat }) {
  const { camera, gl } = useThree();
  const targetYaw = useRef(0);
  const targetPitch = useRef(0);
  const currentYaw = useRef(0);
  const currentPitch = useRef(0);

  useEffect(() => {
    camera.position.set(...COCKPIT_VIEW_POSITIONS[seat]);
    targetYaw.current = currentYaw.current = 0;
    targetPitch.current = currentPitch.current = 0;
  }, [camera, seat]);

  useEffect(() => {
    const el = gl.domElement;
    function handlePointerMove(e: PointerEvent) {
      if (e.altKey) {
        targetYaw.current = currentYaw.current;
        targetPitch.current = currentPitch.current;
        return;
      }
      const rect = el.getBoundingClientRect();
      const x = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
      const y = THREE.MathUtils.clamp(1 - (e.clientY - rect.top) / rect.height * 2, -1, 1);
      targetYaw.current = -x * YAW_LIMIT;
      targetPitch.current = y * (y >= 0 ? PITCH_LIMIT_UP : PITCH_LIMIT_DOWN);
    }

    function handleWheel(e: WheelEvent) {
      e.preventDefault();
      if (e.altKey) return; // Alt-wheel belongs to cockpit rotary/turn controls.
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * .035, 20, 75);
        camera.updateProjectionMatrix();
      }
    }

    el.addEventListener("pointermove", handlePointerMove);
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener("pointermove", handlePointerMove);
      el.removeEventListener('wheel', handleWheel);
    };
  }, [gl, camera]);

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-LOOK_SMOOTHING * delta);
    currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, targetYaw.current, t);
    currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, targetPitch.current, t);
    camera.quaternion.setFromEuler(
      new THREE.Euler(currentPitch.current, BASE_YAW + currentYaw.current, 0, "YXZ"),
    );
  });

  return null;
}
