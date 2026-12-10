"use client";

import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useAircraftStore } from "@/store/aircraftStore";
import { playControlSound } from "@/cockpit/panels/controlSound";

const PATH = "/models/flight-controls.glb";
type Seat = 'captain' | 'fo';
const SEATS: [Seat, string, 'left' | 'right'][] = [['captain', 'Captain', 'left'], ['fo', 'FirstOfficer', 'right']];

/** Split stabilizer-trim switches on each outboard horn. The authored single
 * switch becomes ARM; a clone beside it is CONTROL. Both must move together to
 * trim. Positions follow the existing wheel model and remain provisional. */
function buildYokeSwitches(model: THREE.Object3D) {
  const switches: { seat: Seat; index: 0 | 1; node: THREE.Object3D }[] = [];
  for (const [seat, prefix, outboard] of SEATS) {
    const arm = model.getObjectByName(`${prefix}_${outboard}_trim_switch`);
    if (!arm?.parent) continue;
    const sign = outboard === 'left' ? 1 : -1; // pilot's left is +x
    const control = arm.clone();
    control.name = `${prefix}_trim_control_switch`;
    arm.parent.add(control);
    for (const [node, index] of [[arm, 0], [control, 1]] as const) {
      node.scale.x *= .6;
      node.position.x += (index === 0 ? sign : -sign) * .011;
      Object.assign(node.userData, { controlId: `yokeTrim_${seat}_${index}`, seat, switchIndex: index, controlType: 'yokeTrim' });
      switches.push({ seat, index, node });
    }
    // Autopilot disengage button on the same horn, behind the thumb rest.
    const rest = model.getObjectByName(`${prefix}_${outboard}_thumb_rest`);
    if (rest?.parent) {
      const button = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .008, 20),
        new THREE.MeshStandardMaterial({ color: '#b0181a', roughness: .5 }));
      button.name = `${prefix}_ap_disengage`;
      // Outboard horn, below the thumb rest on the pilot's side (sheet: ~80 mm above the lower yoke).
      button.position.copy(rest.position).add(new THREE.Vector3(sign * .012, -.045, -.018));
      button.rotation.x = Math.PI / 2;
      button.userData = { controlId: `apDisengage_${seat}`, controlType: 'apDisengage' };
      rest.parent.add(button);
    }
  }
  return switches;
}

/** Blender-authored controls animated from shared pilot input state. */
export function FlightControls() {
  const { scene } = useGLTF(PATH);
  const model = useMemo(() => scene.clone(true), [scene]);
  const controls = useMemo(() => {
    const wheels = ["Captain", "FirstOfficer"].map((seat) => model.getObjectByName(`${seat}_wheel_roll_pivot`));
    const pedals = ["Captain", "FirstOfficer"].flatMap((seat) => ["left", "right"].map((side) => ({
      rudder: model.getObjectByName(`${seat}_${side}_rudder_pivot`),
      brake: model.getObjectByName(`${seat}_${side}_toe_brake_pivot`),
    })));
    return { wheels, pedals, wheelBase: wheels.map(w => w?.position.z ?? 0), switches: buildYokeSwitches(model) };
  }, [model]);

  useEffect(() => {
    const release = () => {
      const s = useAircraftStore.getState();
      for (const seat of ['captain', 'fo'] as const) {
        if (s.flightControls.yokeTrim[seat].some(Boolean)) { s.setYokeTrim(seat, 0, 0); s.setYokeTrim(seat, 1, 0); }
      }
    };
    window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('blur', release);
    return () => { window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('blur', release); };
  }, []);

  useFrame((_, delta) => {
    const { pitch, roll, rudder, brakes, yokeTrim } = useAircraftStore.getState().flightControls;
    controls.wheels.forEach((wheel, i) => {
      if (!wheel) return;
      // Three.js scene nodes are intentionally animated imperatively each frame.
      wheel.rotation.z = THREE.MathUtils.damp(wheel.rotation.z, -roll * .55, 12, delta);
      // Pitch is a small fore/aft displacement of the wheel, not flight motion.
      wheel.position.z = THREE.MathUtils.damp(wheel.position.z, controls.wheelBase[i] - pitch * .09, 12, delta);
    });
    controls.pedals.forEach(({ rudder: pedal, brake }, index) => {
      if (pedal) pedal.rotation.x = THREE.MathUtils.damp(pedal.rotation.x,
        (index % 2 === 0 ? 1 : -1) * rudder * .2, 12, delta);
      if (brake) brake.rotation.x = THREE.MathUtils.damp(brake.rotation.x,
        -brakes[index % 2] * .35, 12, delta);
    });
    for (const { seat, index, node } of controls.switches) {
      // eslint-disable-next-line react-hooks/immutability
      node.rotation.x = THREE.MathUtils.damp(node.rotation.x, -yokeTrim[seat][index] * .35, 25, delta);
    }
  });

  const pointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return;
    let node: THREE.Object3D | null = event.object;
    while (node && !node.userData.controlType) node = node.parent;
    const s = useAircraftStore.getState();
    if (node?.userData.controlType === 'apDisengage') {
      event.stopPropagation(); s.disengageAutopilot(); void playControlSound('push'); return;
    }
    if (node?.userData.controlType !== 'yokeTrim') return;
    event.stopPropagation();
    // Hold = nose up, Shift-hold = nose down. A thumb moves both switches;
    // Ctrl moves only the clicked one (which by design does not trim).
    const direction = event.shiftKey ? -1 : 1;
    const seat = node.userData.seat as Seat;
    if (event.ctrlKey) s.setYokeTrim(seat, node.userData.switchIndex, direction);
    else { s.setYokeTrim(seat, 0, direction); s.setYokeTrim(seat, 1, direction); }
    void playControlSound('toggle');
  };

  return <primitive object={model} onPointerDown={pointerDown}
    onPointerOver={(e: ThreeEvent<PointerEvent>) => {
      let node: THREE.Object3D | null = e.object;
      while (node && !node.userData.controlType) node = node.parent;
      if (node && ['yokeTrim', 'apDisengage'].includes(node.userData.controlType)) { e.stopPropagation(); document.body.style.cursor = 'pointer'; }
    }} onPointerOut={() => { document.body.style.cursor = 'default'; }} />;
}

useGLTF.preload(PATH);
