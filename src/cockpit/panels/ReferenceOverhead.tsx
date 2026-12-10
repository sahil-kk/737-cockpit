"use client";

import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useAircraftStore } from "@/store/aircraftStore";
import { FUEL_PUMPS, fuelPumpHasPressure } from "@/simulation/systems/fuel";
import { overheadOutputs } from "@/simulation/systems/overhead";
import { controlValue, nextControlValue, operateControl } from "./controlBinding";
import { playControlSound } from "./controlSound";
import { electricalMeterValues, meterSegmentLit } from './electricalMeter';
import { toggleAngle } from './toggleMotion';
import { applyAmberLegend, applyBlackAnnunciatorFace } from './annunciatorAppearance';
import { standbyBusPowered } from '@/simulation/systems/electrical';
import { OVERHEAD_SCALE, OVERHEAD_POSITION, OVERHEAD_TILT_DEG } from "./referenceOverheadPlacement";
import { bindReferenceHardware, referenceLamps } from './referenceOverheadBindings';
import { aircraftApuEgt, apuEgtNeedleAngle } from '@/simulation/systems/apu';

const PATH = "/models/reference-overhead.glb";
const FUEL_PATH = "/models/fuel-pump-reference.glb";

function cloneWithMaterials(scene: THREE.Group) {
  const clone = scene.clone(true);
  clone.traverse((node) => {
    if (node.userData.controlType === 'stripHorizontal') node.userData.baseX = node.position.x;
    if (node instanceof THREE.Mesh) {
      node.material = Array.isArray(node.material)
        ? node.material.map((material) => material.clone()) : node.material.clone();
      if (node.userData.annunciatorAmberLegend) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) if (material instanceof THREE.MeshStandardMaterial) {
          // Unmodeled warnings must not masquerade as active aircraft faults.
          // Bound legends are energized from real derived outputs below.
          applyAmberLegend(material, false, Boolean(node.userData.annunciatorBorder));
        }
      }
      // The overhead is seen at a grazing angle under the cockpit's small
      // point lights. A restrained material fill keeps the fuel insert's
      // pale plates legible without overexposing its switches or lenses.
      if (node.name === "FUEL_PUMPS_FACE" || node.name === "FUEL_CROSSFEED_FACE") {
        const material = node.material as THREE.MeshStandardMaterial;
        material.color.set(node.name === "FUEL_PUMPS_FACE" ? "#d3d3d3" : "#dddddd");
        material.emissive.set("#888b87");
        material.emissiveIntensity = .36;
      } else if (node.name === "FUEL_TOP_FACE") {
        const material = node.material as THREE.MeshStandardMaterial;
        material.emissive.set("#626f7a");
        material.emissiveIntensity = .28;
      } else if (node.name.startsWith("SECTION_") || node.name === "OVERHEAD_UNIFIED_FACE" || node.name === 'HYD_PUMP_PALE_TRAY') {
        const material = node.material as THREE.MeshStandardMaterial;
        if (material.name === "Pale fuel and pneumatic inserts") {
          material.color.set("#c9c9c9");
          material.emissive.set('#a0a19b');
          material.emissiveIntensity = .40;
        } else {
          material.emissive.set("#5c6669");
          material.emissiveIntensity = .20;
        }
      }
    }
  });
  return clone;
}

function controlAt(object: THREE.Object3D): THREE.Object3D | null {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (node.userData.controlId) return node;
  }
  return null;
}

export function ReferenceOverhead() {
  const { scene } = useGLTF(PATH);
  const { scene: fuelScene } = useGLTF(FUEL_PATH);
  const panel = useMemo(() => {
    const clone = cloneWithMaterials(scene);
    bindReferenceHardware(clone);
    return clone;
  }, [scene]);
  const fuelPanel = useMemo(() => cloneWithMaterials(fuelScene), [fuelScene]);
  const apuEgtNeedle = useRef<THREE.Object3D | null>(null);
  useEffect(() => { apuEgtNeedle.current = panel.getObjectByName('GAUGE_NEEDLE_PIVOT_APU_EGT') ?? null; }, [panel]);
  const apuEgtShown = useRef(0);
  const aircraft = useAircraftStore();
  const outputs = overheadOutputs(aircraft);
  const electrical = aircraft.electrical;
  const generatorCommands = useRef(new Map<string, number>());
  const momentary = useRef(new Set<string>());
  useEffect(() => {
    const release = () => {
      generatorCommands.current.clear();
      // Spring-loaded push buttons return when the pointer is released anywhere.
      for (const id of momentary.current) operateControl(useAircraftStore.getState(), id, 0);
      momentary.current.clear();
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => { window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('blur', release); };
  }, []);

  const switchValue = (id: string) => controlValue(aircraft, id);

  useEffect(() => {
    const ac = outputs.ac;
    const meterValues = electricalMeterValues(aircraft);
    const lamps: Record<string, boolean> = {
      BUS_POWERED: electrical.busPowered,
      APU_RUNNING: electrical.apuPhase === "running",
      APU_GENERATOR_ON: electrical.apuGeneratorOn,
      BAT_DISCHARGE: electrical.batteryOn && !ac,
      GROUND_CONNECTED: electrical.groundPowerOn,
      STANDBY_OFF: outputs.dc && !standbyBusPowered(electrical),
      PRESS_MANUAL: Boolean(aircraft.overhead.controls.pressMode),
      hydA: outputs.hydA,
      hydB: outputs.hydB,
      hydEng1_LOW_PRESSURE: outputs.dc && !!aircraft.overhead.controls.hydEng1 && !outputs.engine1,
      hydEng2_LOW_PRESSURE: outputs.dc && !!aircraft.overhead.controls.hydEng2 && !outputs.engine2,
      hydElec1_LOW_PRESSURE: outputs.dc && !!aircraft.overhead.controls.hydElec1 && !outputs.ac2,
      hydElec2_LOW_PRESSURE: outputs.dc && !!aircraft.overhead.controls.hydElec2 && !outputs.ac1,
      TRANSFER_BUS_OFF_1: outputs.dc && !outputs.ac1,
      TRANSFER_BUS_OFF_2: outputs.dc && !outputs.ac2,
      GEN_OFF_BUS_1: outputs.dc && !outputs.transferSources.includes('GEN1'),
      GEN_OFF_BUS_2: outputs.dc && !outputs.transferSources.includes('GEN2'),
      APU_GEN_OFF_BUS: electrical.apuPhase === 'running' && !outputs.transferSources.includes('APU'),
      ...referenceLamps(aircraft),
      VALVE_OPEN: outputs.dc && aircraft.fuel.crossfeedPosition > 0,
      ...Object.fromEntries(FUEL_PUMPS.map((pump) => [
        `${pump}_LOW_PRESSURE`, outputs.dc && aircraft.fuel.pumps[pump] && !fuelPumpHasPressure(aircraft, pump),
      ])),
    };
    for (const source of [panel, fuelPanel]) {
      source.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        if (node.userData.meterField) {
          const active = meterSegmentLit(meterValues[String(node.userData.meterField)] ?? '',
            Number(node.userData.meterDigit), Number(node.userData.meterSegment));
          node.visible = active;
          return;
        }
        if (node.userData.meterLegend) {
          const material = node.material as THREE.MeshStandardMaterial;
          material.color.set(outputs.ac ? "#23d044" : "#102316");
          material.emissive.set(outputs.ac ? "#23d044" : "#000000");
          material.emissiveIntensity = outputs.ac ? .7 : 0;
          return;
        }
        if (!node.userData.annunciator && !node.userData.annunciatorText) return;
        const name = String(node.userData.annunciator ?? node.userData.annunciatorText);
        const active = lamps[name];
        if (node.userData.annunciatorText) {
          const material = node.material as THREE.MeshStandardMaterial;
          if (node.userData.annunciatorAmberLegend || node.userData.annunciatorBorder) {
            applyAmberLegend(material, Boolean(active), Boolean(node.userData.annunciatorBorder));
          } else {
            material.color.set(active ? '#ffffff' : '#151c24');
            material.emissive.set(active ? '#ffffff' : '#000000');
            material.emissiveIntensity = active ? .7 : 0;
          }
          return;
        }
        const lowPressure = name.endsWith("_LOW_PRESSURE");
        const green = node.userData.annunciatorColor === "green";
        const amber = lowPressure || node.userData.annunciatorColor === 'amber' || node.userData.annunciatorStyle === 'legendOnly';
        const material = node.material as THREE.MeshStandardMaterial;
        if (amber) {
          // Incandescent annunciators backlight the stencil and perimeter;
          // the opaque black field must never become a glowing brown rectangle.
          applyBlackAnnunciatorFace(material);
          return;
        }
        const onColor = green ? "#2abf54" : "#2154bc";
        material.color.set(active ? onColor : green ? "#102518" : "#101924");
        material.emissive.set(active ? onColor : "#000000");
        material.emissiveIntensity = active ? 1.1 : 0;
      });
    }
  }, [aircraft, electrical, outputs, panel, fuelPanel]);

  useFrame((_, delta) => {
    aircraft.tickApu(delta);
    const needle = apuEgtNeedle.current;
    if (needle) {
      // Thermal lag: EGT climbs quickly but takes about a minute to cool.
      const target = aircraftApuEgt(useAircraftStore.getState());
      apuEgtShown.current = THREE.MathUtils.damp(apuEgtShown.current, target, target > apuEgtShown.current ? 1.5 : .08, delta);
      // Blender's gauge-face Y rotation exports as -Z in the glTF frame.
      needle.rotation.z = -apuEgtNeedleAngle(apuEgtShown.current);
      needle.userData.apuEgt = apuEgtShown.current;
    }
    for (const source of [panel, fuelPanel]) source.traverse((node) => {
      const id = node.userData.controlId as string | undefined;
      if (!id) return;
      const value = switchValue(id);
      if (node.userData.controlType === 'momentaryCommand') return;
      if (node.userData.controlType === 'momentary' && node.userData.momentaryTilt !== undefined) {
        node.rotation.x = THREE.MathUtils.damp(node.rotation.x,
          Number(node.userData.baseRotation ?? 0) + (value ? Number(node.userData.momentaryTilt) : 0), 25, delta);
        return;
      }
      if (node.userData.controlType === 'momentary') {
        node.position.z = THREE.MathUtils.damp(node.position.z, Number(node.userData.baseZ) - (value ? .0012 : 0), 25, delta);
        return;
      }
      if (node.userData.controlType === 'selectorPaddle') {
        node.rotation.z = THREE.MathUtils.damp(node.rotation.z,
          Number(node.userData.baseRotation ?? 0) + Number(node.userData.detentAngles[value] ?? 0), 16, delta);
        return;
      }
      if (node.userData.controlType === 'generatorCommand') {
        node.rotation.x = THREE.MathUtils.damp(node.rotation.x, generatorCommands.current.get(id) ?? 0, 16, delta);
        return;
      }
      if (Array.isArray(node.userData.detentAngles)) {
        const target = Number(node.userData.detentAngles[value] ?? 0);
        if (node.userData.controlType === 'stripRotary') {
          node.rotation.z = THREE.MathUtils.damp(node.rotation.z, target, 16, delta);
        } else if (node.userData.controlType === 'stripHorizontal') {
          node.position.x = THREE.MathUtils.damp(node.position.x, node.userData.baseX + target * .006, 16, delta);
        } else {
          const axis = node.userData.detentAxis === 'y' ? 'y' : 'x';
          node.rotation[axis] = THREE.MathUtils.damp(node.rotation[axis], target, 16, delta);
        }
      } else if (node.userData.controlType === 'stripCover') {
        node.rotation.x = THREE.MathUtils.damp(node.rotation.x, value ? -.45 : 0, 16, delta);
      } else if (node.userData.controlType === "rotary") {
        const min = Number(node.userData.minimum ?? 0);
        const max = Number(node.userData.maximum ?? 1);
        const target = (value - min) / (max - min) * 1.7 - .85;
        node.rotation.z = THREE.MathUtils.damp(node.rotation.z, target, 16, delta);
      } else if (node.userData.controlType === "rotaryBinary") {
        node.rotation.z = THREE.MathUtils.damp(node.rotation.z, value ? -.65 : .65, 16, delta);
      } else if (node.userData.controlType !== "push") {
        const target = node.userData.controlType === "toggle" ? toggleAngle(Boolean(value)) : value ? .27 : -.27;
        node.rotation.x = THREE.MathUtils.damp(node.rotation.x, target, 16, delta);
      }
    });
  });

  const activate = (id: string, value: number) => {
    operateControl(aircraft, id, value);
  };

  return (
    <group position={OVERHEAD_POSITION} rotation={[THREE.MathUtils.degToRad(OVERHEAD_TILT_DEG), 0, Math.PI]}
      scale={OVERHEAD_SCALE}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        const control = controlAt(event.object);
        if (!control) return;
        event.stopPropagation();
        if (['generatorCommand', 'momentary', 'momentaryCommand'].includes(control.userData.controlType)) return;
        const id = control.userData.controlId as string;
        const current = switchValue(id);
        const value = control.userData.minimum !== undefined
          ? nextControlValue(aircraft, id, current, Number(control.userData.step), event.shiftKey)
          : current ? 0 : 1;
        if (value !== current) {
          activate(id, value);
          void playControlSound(control.userData.controlType);
        }
      }} onPointerDown={(event: ThreeEvent<PointerEvent>) => {
        if (event.button !== 0) return;
        const control = controlAt(event.object);
        if (control?.userData.controlType === 'momentary' || control?.userData.controlType === 'momentaryCommand') {
          event.stopPropagation();
          const id = String(control.userData.controlId);
          momentary.current.add(id);
          activate(id, 1);
          void playControlSound('push');
          return;
        }
        if (control?.userData.controlType !== 'generatorCommand') return;
        event.stopPropagation();
        const id = String(control.userData.controlId);
        // Spring-centred source command: click ON, Shift-click OFF.
        const value = event.shiftKey ? 0 : 1;
        generatorCommands.current.set(id, (value ? 1 : -1) * THREE.MathUtils.degToRad(15.5));
        activate(id, value);
        void playControlSound('toggle');
      }} onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        if (controlAt(event.object)) { event.stopPropagation(); document.body.style.cursor = "pointer"; }
      }} onPointerOut={() => { document.body.style.cursor = "default"; }}>
      <primitive object={panel} />
      <primitive object={fuelPanel} position={[-.156, -.090, .020]} scale={[.95, 1, 1]} />
    </group>
  );
}

useGLTF.preload(PATH);
useGLTF.preload(FUEL_PATH);
