"use client";
import { playControlSound } from './controlSound';
import { toggleAngle } from './toggleMotion';

import { useMemo, useEffect, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import catalog from './overhead-panels.json';
import consoleLayout from './centre-console-layout.json';
import { useAircraftStore } from '@/store/aircraftStore';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { ThrottleQuadrant } from './ThrottleQuadrant';
import { PEDESTAL_PLACEMENTS } from '@/cockpit/homebuilderPlacement';
import { transponderReadout } from '@/simulation/systems/transponder';
import { FirePanel } from './FirePanel';
import { PedestalCabinPanels } from './PedestalCabinPanels';

// The reference-guided overhead now owns these controls in one contiguous GLB.
const replacedOverhead = new Set([
  'quadrant', 'fuel-cutoff', 'fire',
  'mcp', 'efis-captain', 'efis-fo', 'engine-display', 'fuel-display', 'air-display',
  'hydraulics', 'bleed', 'air-conditioning', 'pressurization', 'anti-ice',
  'window-heat', 'flight-controls', 'exterior-lights', 'engine-start',
  'oxygen', 'irs', 'panel-lighting',
  // The aft pedestal modules are rebuilt in PedestalCabinPanels.
  'vhf-radio', 'nav-radio', 'audio', 'transponder', 'trim',
]);

interface PanelDefinition {
  id: string; title: string; position: number[]; size: number[];
  rotation?: number[];
  displayOnly?: boolean; keypad?: boolean;
  controls: (string | number)[][]; lamps: string[][];
}

function SystemPanel({ definition, source }: { definition: PanelDefinition; source: THREE.Object3D }) {
  const panel = useMemo(() => {
    const clone = source.clone(true);
    clone.position.set(0, 0, 0);
    clone.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.material = Array.isArray(object.material) ? object.material.map((m) => m.clone()) : object.material.clone();
        // Make label/text meshes emissive so they're visible like backlit cockpit labels
        if (object.name.startsWith('LBL_') || object.name.startsWith('ANN_')) {
          const mat = object.material as THREE.MeshStandardMaterial;
          mat.emissive = new THREE.Color('#ffffff');
          mat.emissiveIntensity = 0.8;
          mat.color.set('#ffffff');
        }
        // Make panel background dark but visible
        if (object.name.startsWith('BG_') || object.name.startsWith('PANEL_')) {
          const mat = object.material as THREE.MeshStandardMaterial;
          mat.color.set('#1a1d1e');
          mat.emissive = new THREE.Color('#1a1d1e');
          mat.emissiveIntensity = 0.3;
        }
      }
    });
    return clone;
  }, [source]);
  const aircraft = useAircraftStore();
  const pressFmcKey = aircraft.pressFmcKey;
  const setOverhead = aircraft.setOverhead;
  const outputs = overheadOutputs(aircraft);
  const display = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = definition.displayOnly || definition.keypad ? 640 : 96;
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, [definition.displayOnly, definition.keypad]);
  useEffect(() => () => display.texture.dispose(), [display]);
  const numeric = definition.controls.filter((c) => c.length > 2)
    .map((c) => `${c[1]} ${controlValue(aircraft, String(c[0]))}`);
  const summaries: Record<string, string> = {
    hydraulics: `A ${outputs.hydPressureA} PSI   B ${outputs.hydPressureB} PSI`,
    bleed: `DUCT ${outputs.ductPressure} PSI`,
    'air-conditioning': `CABIN ${outputs.cabinTemperatureC.toFixed(1)} C / SET ${aircraft.overhead.controls.cabinTemp} C`,
    pressurization: `CAB ${Math.round(outputs.cabinAltitudeFt)} / LAND ${aircraft.overhead.controls.landingAltitude} FT`,
    'engine-start': `N2  ${aircraft.overhead.n2.map((n) => n.toFixed(1)).join(' / ')} %`,
    irs: `ALIGN L ${Math.round(aircraft.overhead.irsElapsed[0])}/60  R ${Math.round(aircraft.overhead.irsElapsed[1])}/60`,
    'vhf-radio': `${(aircraft.overhead.controls.comActive / 1000).toFixed(3)}  STBY ${(aircraft.overhead.controls.comStandby / 1000).toFixed(3)}`,
    'nav-radio': `${(aircraft.overhead.controls.navActive / 100).toFixed(2)}  STBY ${(aircraft.overhead.controls.navStandby / 100).toFixed(2)}`,
    transponder: transponderReadout(aircraft.transponder),
    'engine-display': `GROUND OPERATIONS\nN2 L ${aircraft.overhead.n2[0].toFixed(1)} %\nN2 R ${aircraft.overhead.n2[1].toFixed(1)} %\nAPU ${aircraft.electrical.apuPhase.toUpperCase()}\nAC ${outputs.ac ? 'POWERED' : 'OFF'}`,
    'fuel-display': `FUEL KG\nLEFT ${aircraft.fuel.tankKg.LEFT}\nCENTER ${aircraft.fuel.tankKg.CENTER}\nRIGHT ${aircraft.fuel.tankKg.RIGHT}\nHYD A ${outputs.hydPressureA} PSI\nHYD B ${outputs.hydPressureB} PSI`,
    'air-display': `DUCT ${outputs.ductPressure} PSI\nPACK L ${outputs.pack1 ? 'ON' : 'OFF'}\nPACK R ${outputs.pack2 ? 'ON' : 'OFF'}\nCABIN ${outputs.cabinTemperatureC.toFixed(1)} C\nCAB ALT ${Math.round(outputs.cabinAltitudeFt)} FT`,
    cdu: `ORIGIN ${aircraft.fmc.origin || '----'}\nDEST ${aircraft.fmc.destination || '----'}\nCRZ ${aircraft.fmc.cruiseAltitude} FT\n${aircraft.fmc.activeRoute ? 'ACTIVE' : 'MOD'} ROUTE\n${aircraft.fmc.message}\n[${aircraft.fmc.scratchpad}]`,
  };
  const text = summaries[definition.id] ?? (numeric.join(' / ') || definition.lamps
    .map(([key, label]) => `${label} ${outputs[key as keyof typeof outputs] ? 'ON' : 'OFF'}`).join('   '));
  const powered = outputs.dc;
  // Redraw and re-upload only when the shown text changes, not on every
  // store update (the systems tick runs ten times a second).
  useEffect(() => {
    const context = display.canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#071015'; context.fillRect(0, 0, 1024, display.canvas.height);
    if (powered) {
      context.fillStyle = '#85edbc'; context.font = definition.displayOnly || definition.keypad ? '48px monospace' : '36px monospace'; context.textAlign = 'center';
      text.split('\n').forEach((line, i) => context.fillText(line, 512, 63 + i * 85, 990));
    }
    // Three.js requires this imperative upload flag after drawing into a canvas.
     
    display.texture.needsUpdate = true;
  }, [definition.displayOnly, definition.keypad, display, powered, text]);
  // Attach the readout texture once (a material change forces a shader check).
  useEffect(() => {
    panel.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.userData.readout) return;
      const mat = object.material as THREE.MeshStandardMaterial;
      mat.map = display.texture; mat.emissiveMap = display.texture;
      mat.color.set('#ffffff'); mat.emissive.set('#ffffff'); mat.emissiveIntensity = .7;
      mat.needsUpdate = true;
    });
  }, [display, panel]);
  // Add panel title label
  useEffect(() => {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512; labelCanvas.height = 64;
    const ctx = labelCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1a1d1e'; ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(definition.title, 256, 42);
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    labelTexture.flipY = false;
    panel.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.userData.label) return;
      const mat = object.material as THREE.MeshStandardMaterial;
      mat.map = labelTexture; mat.emissiveMap = labelTexture;
      mat.color.set('#ffffff'); mat.emissive.set('#ffffff'); mat.emissiveIntensity = 1.0;
      mat.needsUpdate = true;
    });
    return () => { labelTexture.dispose(); };
  }, [definition, panel]);
  useEffect(() => {
    if (!definition.keypad) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLInputElement) return;
      const key = event.key.toUpperCase();
      if (/^[A-Z0-9]$/.test(key)) pressFmcKey(key);
      else if (event.key === 'Backspace') { event.preventDefault(); pressFmcKey('CLR'); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [definition.keypad, pressFmcKey]);
  useEffect(() => {
    if (definition.id !== 'fire') return;
    const release = () => setOverhead('fireTest', 0);
    window.addEventListener('pointerup', release);
    window.addEventListener('blur', release);
    return () => { window.removeEventListener('pointerup', release); window.removeEventListener('blur', release); };
  }, [definition.id, setOverhead]);
  useEffect(() => {
    panel.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.userData.annunciator) return;
      const on = Boolean(outputs[object.userData.annunciator as keyof typeof outputs]);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of materials) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.color.set(on ? '#34d058' : '#171a1b');
          mat.emissive.set(on ? '#34d058' : '#000000');
          mat.emissiveIntensity = on ? 1.5 : 0;
        }
      }
    });
  }, [panel, outputs]);
  useFrame((_, delta) => {
    panel.traverse((object) => {
      const id = object.userData.controlId as string | undefined;
      if (!id) return;
      const value = controlValue(aircraft, id);
      const control = definition.controls.find((c) => c[0] === id)!;
      if (control.length > 2) {
        const t = (value - Number(control[2])) / (Number(control[3]) - Number(control[2]));
        const axis = object.userData.controlType === 'lever' ? 'x' : 'z';
        object.rotation[axis] = THREE.MathUtils.damp(object.rotation[axis], (t - .5) * (axis === 'x' ? 1 : 4), 18, delta);
      } else {
        const target = object.userData.controlType === 'toggle' ? toggleAngle(Boolean(value)) : value ? -.33 : .33;
        object.rotation.x = THREE.MathUtils.damp(object.rotation.x, target, 18, delta);
      }
    });
  });
  function controlFor(object: THREE.Object3D) {
    for (let node: THREE.Object3D | null = object; node; node = node.parent) {
      if (node.userData.controlId) return definition.controls.find((c) => c[0] === node.userData.controlId);
    }
  }
  return <group position={definition.position as [number, number, number]}
    rotation={(definition.rotation ?? [116.565, 0, 180]).map(THREE.MathUtils.degToRad) as [number, number, number]}
    scale={[definition.size[0] / .6, definition.size[1] / .4, .09]}>
    <primitive object={panel} onClick={(e: ThreeEvent<MouseEvent>) => {
      const control = controlFor(e.object);
      if (!control) return;
      e.stopPropagation();
      const id = String(control[0]);
      if (id === 'fireTest') return;
      const current = controlValue(aircraft, id);
      const value = control.length > 2
        ? nextControlValue(aircraft, id, current, Number(control[4]), e.shiftKey)
        : current ? 0 : 1;
      if (value !== current) void playControlSound(panel.getObjectByName(`CTRL_${id}`)?.userData.controlType);
      operateControl(aircraft, id, value);
    }} onPointerDown={(e: ThreeEvent<PointerEvent>) => {
      if (controlFor(e.object)?.[0] === 'fireTest') { e.stopPropagation(); void playControlSound('push'); setOverhead('fireTest', 1); }
    }} onPointerOver={(e: ThreeEvent<PointerEvent>) => {
      if (controlFor(e.object)) { e.stopPropagation(); document.body.style.cursor = 'pointer'; }
    }} onPointerOut={() => { document.body.style.cursor = 'default'; }} />
  </group>;
}

export function SystemPanels() {
  const { scene } = useGLTF('/models/overhead-systems.glb');
  const tick = useAircraftStore((s) => s.tickSystems);
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    elapsed.current += delta;
    if (elapsed.current >= .1) { tick(elapsed.current); elapsed.current = 0; }
  });
  return <><ThrottleQuadrant /><FirePanel /><PedestalCabinPanels />{catalog.map((definition) => {
    if (consoleLayout.replacedPanels.includes(definition.id) || replacedOverhead.has(definition.id)) return null;
    const source = scene.getObjectByName('PANEL_' + definition.id);
    const placed = { ...definition, ...PEDESTAL_PLACEMENTS[definition.id] };
    return source ? <SystemPanel key={definition.id} definition={placed} source={source} /> : null;
  })}</>;
}
useGLTF.preload('/models/overhead-systems.glb');
