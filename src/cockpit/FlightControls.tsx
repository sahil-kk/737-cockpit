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

/** Printed checklist card for the yoke clipboards: an off-white card with
 * section headings and dotted item lines, instead of a blank white slab.
 * Generic wording only; not an airline's checklist. */
function checklistMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 432;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#d9d5c6'; c.fillRect(0, 0, 256, 432);
  c.fillStyle = '#1c1c1c'; c.textAlign = 'center';
  c.font = 'bold 17px Arial'; c.fillText('NORMAL CHECKLIST', 128, 28);
  c.fillRect(16, 36, 224, 2);
  let y = 60;
  for (const [title, items] of [['PREFLIGHT', 5], ['BEFORE START', 6], ['BEFORE TAXI', 5], ['BEFORE TAKEOFF', 3], ['AFTER TAKEOFF', 3]] as const) {
    c.font = 'bold 13px Arial'; c.textAlign = 'left'; c.fillText(title, 16, y); y += 15;
    c.font = '10px Arial';
    for (let i = 0; i < items; i++) {
      c.fillStyle = '#333'; c.fillRect(22, y - 4, 40 + (i * 23) % 50, 3);
      for (let x = 120; x < 196; x += 5) c.fillRect(x, y - 2, 2, 1);
      c.fillRect(200, y - 4, 34, 3); c.fillStyle = '#1c1c1c'; y += 11;
    }
    y += 8;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // The Blender card box's face UVs run across the card; turn the print upright.
  texture.center.set(.5, .5); texture.rotation = Math.PI / 2;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: .85, name: 'Checklist card printed' });
}

/** Blender-authored controls animated from shared pilot input state. */
/** Column tilt at full pitch input, rad: 90 mm at the yoke, 0.86 m above the pivot. */
const COLUMN_TILT = .09 / .86;

export function FlightControls() {
  const { scene } = useGLTF(PATH);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    const card = checklistMaterial();
    clone.traverse(o => {
      if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'Checklist card') o.material = card;
    });
    return clone;
  }, [scene]);
  const controls = useMemo(() => {
    const wheels = ["Captain", "FirstOfficer"].map((seat) => model.getObjectByName(`${seat}_wheel_roll_pivot`));
    const columns = ["Captain", "FirstOfficer"].map((seat) => model.getObjectByName(`${seat}_column_pitch_pivot`));
    const pedals = ["Captain", "FirstOfficer"].flatMap((seat) => ["left", "right"].map((side) => ({
      rudder: model.getObjectByName(`${seat}_${side}_rudder_pivot`),
      brake: model.getObjectByName(`${seat}_${side}_toe_brake_pivot`),
    })));
    return { wheels, columns, pedals, switches: buildYokeSwitches(model) };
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
    controls.wheels.forEach((wheel) => {
      if (!wheel) return;
      // Three.js scene nodes are intentionally animated imperatively each frame.
      wheel.rotation.z = THREE.MathUtils.damp(wheel.rotation.z, -roll * .55, 12, delta);
    });
    // Pitch tilts the whole column (shroud, column, collar and wheel) about its
    // under-floor pivot; full input moves the yoke about 90 mm fore/aft.
    controls.columns.forEach((column) => {
      if (column) column.rotation.x = THREE.MathUtils.damp(column.rotation.x, -pitch * COLUMN_TILT, 12, delta);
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
