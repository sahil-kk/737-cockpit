"use client";

import { useMemo, useEffect, useRef, useCallback } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useAircraftStore, type AircraftStore } from "@/store/aircraftStore";
import { playControlSound } from './controlSound';
import { nextControlValue } from './controlBinding';

function findControl(object: THREE.Object3D): string | null {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current.name.startsWith("CTRL_")) return current.name.slice(5);
    current = current.parent;
  }
  return null;
}

function updateAircraftState(aircraft: AircraftStore, controlId: string, value: number) {
  switch (controlId) {
    case "BATTERY": aircraft.toggleBattery(); break;
    case "APU_GEN": aircraft.toggleApuGenerator(); break;
    case "BUS_XFER": aircraft.toggleBusTransfer(); break;
    case "YAW_DAMPER": aircraft.setOverhead("yawDamper", value); break;
    case "APU_BLEED": aircraft.setOverhead("apuBleed", value); break;
    case "ISOL_VALVE": aircraft.setOverhead("isolation", value); break;
    case "PACK_L": aircraft.setOverhead("pack1", value); break;
    case "PACK_R": aircraft.setOverhead("pack2", value); break;
    case "TRIM_AIR": aircraft.setOverhead("trimAir", value); break;
    case "RECIRC_L": aircraft.setOverhead("recircFanL", value); break;
    case "RECIRC_R": aircraft.setOverhead("recircFanR", value); break;
    case "WING_AICE": aircraft.setOverhead("wingIce", value); break;
    case "ENG1_AICE": aircraft.setOverhead("engineIce1", value); break;
    case "ENG2_AICE": aircraft.setOverhead("engineIce2", value); break;
    case "SIDE_L": aircraft.setOverhead("windowHeat1", value); break;
    case "FWD_L": aircraft.setOverhead("windowHeat2", value); break;
    case "FWD_R": aircraft.setOverhead("windowHeat3", value); break;
    case "SIDE_R": aircraft.setOverhead("windowHeat4", value); break;
    case "CREW_OXY": aircraft.setOverhead("oxygen", value); break;
    case "PAX_OXY": aircraft.setOverhead("passengerOxygen", value); break;
    case "EMER_EXIT": aircraft.setOverhead("emerExitLights", value); break;
    case "NO_SMOKING": aircraft.setOverhead("noSmoking", value); break;
    case "FASTEN_BELTS": aircraft.setOverhead("fastenBelts", value); break;
    case "LOGO": aircraft.setOverhead("logoLight", value); break;
    case "POSITION": aircraft.setOverhead("positionLights", value); break;
    case "ANTI_COLL": aircraft.setOverhead("antiCollision", value); break;
    case "WING": aircraft.setOverhead("wingLight", value); break;
    case "WHEEL_WELL": aircraft.setOverhead("wheelWellLight", value); break;
    case "DOME_WHITE": aircraft.setOverhead("domeWhite", value); break;
    case "PANEL_BRIGHT": aircraft.setPanelBrightness(value * 50); break;
    case "FUEL_L_FWD": aircraft.toggleFuelPump("LEFT_FWD"); break;
    case "FUEL_L_AFT": aircraft.toggleFuelPump("LEFT_AFT"); break;
    case "FUEL_R_FWD": aircraft.toggleFuelPump("RIGHT_FWD"); break;
    case "FUEL_R_AFT": aircraft.toggleFuelPump("RIGHT_AFT"); break;
    case "HYD_ELEC1": aircraft.setOverhead("hydElec1", value); break;
    case "HYD_ELEC2": aircraft.setOverhead("hydElec2", value); break;
    case "HYD_ENG1": aircraft.setOverhead("hydEng1", value); break;
    case "HYD_ENG2": aircraft.setOverhead("hydEng2", value); break;
    case "CROSSFEED": aircraft.setOverhead("crossfeed", value); break;
    case "ENG_START": aircraft.setOverhead("engineStart", value); break;
    case "IRS_L": aircraft.setOverhead("irsLeft", value); break;
    case "IRS_R": aircraft.setOverhead("irsRight", value); break;
    case "VHF_NAV": aircraft.setOverhead("vhfNav", value); break;
    case "FMC": aircraft.setOverhead("fmc", value); break;
    case "FLT_ALT": aircraft.setOverhead("selectedAltitude", value * 5000); break;
    case "LAND_ALT": aircraft.setOverhead("landingAltitude", value * 1400); break;
    case "OUTFLOW": aircraft.setOverhead("outflow", value); break;
    case "SUPPLY": aircraft.setOverhead("equipSupply", value); break;
    case "EXHAUST": aircraft.setOverhead("equipExhaust", value); break;
    case "FIRE_ENG1": aircraft.setOverhead("fire1", value); break;
    case "FIRE_ENG2": aircraft.setOverhead("fire2", value); break;
    case "FIRE_APU": aircraft.setOverhead("fireApu", value); break;
    case "FIRE_TEST": aircraft.setOverhead("fireTest", value); break;
    case "OVHT_TEST": aircraft.setOverhead("ovhtTest", value); break;
    case "LAND_L": aircraft.setOverhead("landingLightL", value); break;
    case "LAND_R": aircraft.setOverhead("landingLightR", value); break;
    case "TAXI": aircraft.setOverhead("taxiLight", value); break;
    case "APU_LIGHT": aircraft.setOverhead("apuLight", value); break;
    default: console.log(`Control ${controlId} clicked, value: ${value}`);
  }
}

interface ControlState { value: number; targetValue: number; animating: boolean; }

export function OverheadPanel() {
  const { scene } = useGLTF("/models/overhead-panel.glb");
  const panel = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    return clone;
  }, [scene]);

  const aircraft = useAircraftStore();
  const states = useRef<Map<string, ControlState>>(new Map());

  useEffect(() => {
    panel.traverse((o) => {
      if (o.name.startsWith("CTRL_") && !states.current.has(o.name.slice(5))) {
        states.current.set(o.name.slice(5), { value: 0, targetValue: 0, animating: false });
      }
    });
  }, [panel]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    states.current.forEach((s, id) => {
      if (!s.animating) return;
      const diff = s.targetValue - s.value;
      if (Math.abs(diff) < 0.01) { s.value = s.targetValue; s.animating = false; }
      else s.value += Math.sign(diff) * Math.min(Math.abs(diff), 8 * dt);
      const c = panel.getObjectByName("CTRL_" + id);
      if (c) {
        const pos = c.userData.positions || 2;
        if (c.userData.controlType === 'toggle') {
          const moving = c.getObjectByName('MOVING_' + id);
          if (moving) moving.rotation.x = THREE.MathUtils.degToRad(22 - 44 * s.value / (pos - 1));
        } else if (c.userData.controlType === 'rotary') {
          c.rotation.z = -s.value * Math.PI / 6;
        }
      }
    });
  });

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    const id = findControl(e.object);
    if (!id) return;
    e.stopPropagation();
    const c = panel.getObjectByName("CTRL_" + id);
    if (!c) return;
    const type = c.userData.controlType as string;
    const s = states.current.get(id) || { value: 0, targetValue: 0, animating: false };
    s.targetValue = nextControlValue(aircraft, id, s.targetValue, 1, e.shiftKey);
    s.animating = true;
    states.current.set(id, s);
    if (s.targetValue !== s.value) void playControlSound(type);
    updateAircraftState(aircraft, id, s.targetValue);
  }, [panel, aircraft]);

  const over = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (findControl(e.object)) { e.stopPropagation(); document.body.style.cursor = "pointer"; }
  }, []);

  const out = useCallback(() => { document.body.style.cursor = "default"; }, []);

  return (
    <group position={[0, 1.45, 0.65]} rotation={[THREE.MathUtils.degToRad(116.565), 0, Math.PI]} scale={0.35}>
      <primitive object={panel} onClick={handleClick} onPointerOver={over} onPointerOut={out} />
    </group>
  );
}

useGLTF.preload("/models/overhead-panel.glb");
