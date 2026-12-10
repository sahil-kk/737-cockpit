"use client";

import { useMemo, useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { FUEL_PUMPS, fuelPumpHasPressure, type FuelPump } from '@/simulation/systems/fuel';
import { playControlSound } from './controlSound';
import { toggleAngle } from './toggleMotion';

function pumpFromObject(object: THREE.Object3D): FuelPump | null {
  for (let current: THREE.Object3D | null = object; current; current = current.parent) {
    const id = current.name.replace(/^CTRL_/, '') as FuelPump;
    if (current.name.startsWith('CTRL_') && FUEL_PUMPS.includes(id)) return id;
  }
  return null;
}

export function OverheadFuelPanel() {
  const { scene } = useGLTF('/models/overhead-fuel-panel.glb');
  const panel = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => material.clone()) : object.material.clone();
      // Make labels emissive for visibility
      if (object.name.startsWith('LBL_') || object.name.startsWith('ANN_')) {
        const mat = object.material as THREE.MeshStandardMaterial;
        mat.emissive = new THREE.Color('#ffffff');
        mat.emissiveIntensity = 0.8;
        mat.color.set('#ffffff');
      }
    });
    return clone;
  }, [scene]);
  const aircraft = useAircraftStore();
  const {fuel, electrical} = aircraft;
  const togglePump = useAircraftStore((s) => s.toggleFuelPump);
  useEffect(() => {
    for (const pump of FUEL_PUMPS) {
      const lamp = panel.getObjectByName(`ANN_${pump}_LOW_PRESSURE`) as THREE.Mesh | undefined;
      if (!lamp) continue;
      const active = electrical.busPowered && fuel.pumps[pump] && !fuelPumpHasPressure(aircraft, pump);
      const materials = Array.isArray(lamp.material) ? lamp.material : [lamp.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        material.color.set(active ? '#ff9f1a' : '#171a1b');
        material.emissive.set(active ? '#ff9f1a' : '#000000');
        material.emissiveIntensity = active ? 1.8 : 0;
      }
    }
  }, [panel, fuel, aircraft, electrical.busPowered]);
  useFrame((_, delta) => {
    for (const pump of FUEL_PUMPS) {
      const control = panel.getObjectByName(`CTRL_${pump}`);
      if (control) control.rotation.x = THREE.MathUtils.damp(control.rotation.x, toggleAngle(fuel.pumps[pump]), 18, delta);
    }
  });
  return (
    <group position={[0.0957, 1.356, 0.743]} rotation={[THREE.MathUtils.degToRad(116.565), 0, Math.PI]} scale={0.23}>
      <primitive object={panel} onClick={(event: ThreeEvent<MouseEvent>) => {
        const pump = pumpFromObject(event.object);
        if (pump) { event.stopPropagation(); if (!fuel.pumps[pump]) void playControlSound(); togglePump(pump); }
      }} onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        if (pumpFromObject(event.object)) { event.stopPropagation(); document.body.style.cursor = 'pointer'; }
      }} onPointerOut={() => { document.body.style.cursor = 'default'; }} />
    </group>
  );
}
useGLTF.preload('/models/overhead-fuel-panel.glb');
