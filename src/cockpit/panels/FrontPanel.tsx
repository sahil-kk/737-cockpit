"use client";

import { useEffect, useMemo, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { playControlSound } from './controlSound';
import { frontPanelData } from './frontPanelData';
import { canvasSignature } from './displaySignature';
import { drawFrontDisplay } from './drawFrontDisplay';

import { leDeviceLights } from '@/simulation/systems/leDevices';

const PATH = '/models/front-panel.glb';

function control(object: THREE.Object3D): THREE.Object3D | null {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (node.userData.controlId) return node;
  }
  return null;
}

interface ButtonRef {
  object: THREE.Object3D;
  id: string;
  subType: 'latching' | 'momentary';
  pressed: boolean;
}

interface FrontDisplay { name: string; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; signature: string }

/** Redraws a display and re-uploads its texture only when what it shows has
 * changed (the clocks change every second). */
function redrawDisplay(display: FrontDisplay, data: ReturnType<typeof frontPanelData>) {
  const { width, height } = display.canvas;
  const signature = canvasSignature(width, height, ctx => drawFrontDisplay(ctx, display.name, data));
  if (signature === display.signature) return;
  display.signature = signature;
  const ctx = display.canvas.getContext('2d');
  if (ctx) drawFrontDisplay(ctx, display.name, data);
  display.texture.needsUpdate = true;
}

export function FrontPanel() {
  const { scene } = useGLTF(PATH);
  const aircraft = useAircraftStore();
  const [activeMomentary, setActiveMomentary] = useState<string | null>(null);
  useEffect(() => {
    const release = () => setActiveMomentary(null);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
    };
  }, []);
  const model = useMemo(() => {
    const panel = scene.clone(true);
    const displays: FrontDisplay[] = [];
    const knobs: THREE.Object3D[] = [];
    const toggles: THREE.Object3D[] = [];
    const thumbwheels: THREE.Object3D[] = [];
    const buttons: ButtonRef[] = [];
    const lamps: THREE.Mesh[] = [];
    let gearLever: THREE.Object3D | undefined;
    panel.traverse((object) => {
      if (object.userData.controlId === 'gearLever') gearLever = object;
      if (object.userData.controlType === 'rotary') knobs.push(object);
      if (object.userData.controlType === 'toggle') toggles.push(object);
      if (object.userData.controlType === 'thumbwheel') thumbwheels.push(object);
      if (object.userData.controlType === 'button') {
        buttons.push({
          object,
          id: object.userData.controlId,
          subType: object.userData.controlSubType || 'latching',
          pressed: false,
        });
      }
      if (!(object instanceof THREE.Mesh)) return;
      object.material = Array.isArray(object.material) ? object.material.map(m => m.clone()) : object.material.clone();
      // Measured against the ATA 737-800 photo and the user's reference render:
      // the lit MIP reads about RGB 100-110 in a neutral grey; the authored paint
      // rendered at about 70,73,67 under the cockpit lights. (Neutral: a cooler
      // tint read blue-silver against the reference.)
      const paint = object.material as THREE.MeshStandardMaterial;
      // The MIP sits in the glareshield's shade with little direct light, so it
      // takes more of the bounced (environment) light as well as lighter paint.
      if (paint.name === 'MIP Boeing neutral grey paint') { paint.color.setRGB(1.45, 1.45, 1.4); paint.envMapIntensity = 1.6; }
      if (object.userData.status) lamps.push(object);
      if (!object.userData.display) return;
      const canvas = document.createElement('canvas');
      canvas.width = 768; canvas.height = object.userData.display.startsWith('mcp_') ? 128 : 768;
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = false;
      const previous = object.material as THREE.Material;
      object.material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }); previous.dispose();
      displays.push({ name: object.userData.display, canvas, texture, signature: '' });
    });
    return { panel, displays, knobs, toggles, thumbwheels, buttons, lamps, gearLever,
      gearBaseY: gearLever?.position.y ?? 0 };
  }, [scene]);
  useEffect(() => () => {
    model.displays.forEach(({ texture }) => texture.dispose());
    model.panel.traverse(o => {
      if (o instanceof THREE.Mesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
    });
  }, [model]);
  useEffect(() => {
    const data = frontPanelData(aircraft);
    // LE FLAPS EXT: every leading-edge device extended (any flap selection).
    const leExtended = leDeviceLights(aircraft).slats.every(slat => slat.extended || slat.fullExtended);
    for (const display of model.displays) redrawDisplay(display, data);
    for (const lamp of model.lamps) {
      const id = lamp.userData.status;
      // The red glareshield lamp is FIRE WARN: lit by a detected fire (or OVHT/FIRE test) until BELL CUTOUT.
      const on = id === 'masterCaution' ? data.masterCaution : id === 'fireTest' ? data.fireWarn
        : id === 'leFlapsExt' ? leExtended
        : Boolean(data.outputs[id as keyof typeof data.outputs]);
      const mat = lamp.material as THREE.MeshStandardMaterial;
      const color = id === 'fireTest' ? '#f32716' : id === 'masterCaution' ? '#ffb329' : '#54ec81';
      // Three.js materials are imperative objects, not React state.
      // eslint-disable-next-line react-hooks/immutability
      mat.color.set(on ? color : '#101614'); mat.emissive.set(on ? color : '#000000'); mat.emissiveIntensity = on ? .6 : 0;
    }
  }, [aircraft, model]);

  // Button press animation: latching follows state, momentary follows pointer
  useFrame((_, delta) => {
    for (const btn of model.buttons) {
      const value = controlValue(aircraft, btn.id);
      const isOn = value > 0.5;
      let targetPressed = false;
      if (btn.subType === 'latching') {
        targetPressed = isOn;
      } else {
        targetPressed = activeMomentary === btn.id;
      }
      // Animate rotation.x: 0 = released, -0.33 = pressed (matching toggle animation)
      // eslint-disable-next-line react-hooks/immutability
      btn.object.rotation.x = THREE.MathUtils.damp(btn.object.rotation.x, targetPressed ? -0.33 : 0, 25, delta);
    }
    for (const knob of model.knobs) {
      const value = controlValue(aircraft, knob.userData.controlId);
      // glTF converts the authored face-normal Y axis into the runtime Z axis.
      const id = knob.userData.controlId;
      // Bank ring: 20 degrees of ring travel per 5 degree bank-limit detent.
      knob.rotation.z = THREE.MathUtils.damp(knob.rotation.z,
        id === 'autobrakeSelector' ? (value - 1) * .28 : id === 'bankLimit' ? -(value - 20) * .0698 : value * .025, 18, delta);
    }
    for (const toggle of model.toggles) {
      // Lever up = ON (F/D ON, A/T ARM).
      const on = controlValue(aircraft, toggle.userData.controlId) > .5;
      toggle.rotation.x = THREE.MathUtils.damp(toggle.rotation.x, on ? .38 : -.38, 22, delta);
    }
    for (const wheel of model.thumbwheels) {
      // Thumbwheel turns about the panel's horizontal axis: 100 fpm per rib step.
      const value = controlValue(aircraft, wheel.userData.controlId);
      wheel.rotation.x = THREE.MathUtils.damp(wheel.rotation.x, value * .0045, 18, delta);
    }
    if (model.gearLever) {
      // Only the handle moves; gear-status lights remain unlit without gear feedback.
      model.gearLever.position.y = THREE.MathUtils.damp(model.gearLever.position.y,
        model.gearBaseY + [-.008, .030, .063][aircraft.flightControls.gearPosition], 18, delta);
    }
  });

  const click = (event: ThreeEvent<MouseEvent>) => {
    const node = control(event.object); if (!node) return;
    event.stopPropagation();
    const id = String(node.userData.controlId);
    operateControl(aircraft, id, nextControlValue(aircraft, id, controlValue(aircraft, id), 1, event.shiftKey));
    void playControlSound(['rotary', 'thumbwheel'].includes(node.userData.controlType) ? 'rotary' : 'toggle');
  };

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    const node = control(event.object); if (!node) return;
    if (node.userData.controlType === 'button' && node.userData.controlSubType === 'momentary') {
      event.stopPropagation();
      setActiveMomentary(node.userData.controlId);
    }
  };

  const onPointerUp = (event: ThreeEvent<PointerEvent>) => {
    const node = control(event.object);
    if (node && node.userData.controlType === 'button' && node.userData.controlSubType === 'momentary') {
      event.stopPropagation();
      setActiveMomentary(null);
    }
  };

  return <primitive object={model.panel} onClick={click} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerLeave={onPointerUp}
    onPointerOver={(event: ThreeEvent<PointerEvent>) => { if (control(event.object)) document.body.style.cursor = 'pointer'; }}
    onPointerOut={() => { document.body.style.cursor = 'default'; }} />;
}
useGLTF.preload(PATH);
