"use client";
import { playControlSound } from './controlSound';

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useAircraftStore } from "@/store/aircraftStore";
import { toggleAngle } from './toggleMotion';

const MODEL_PATH = "/models/overhead-electrical-panel.glb";
const ACTIVE_ANGLE = toggleAngle(true);
const INACTIVE_ANGLE = toggleAngle(false);

type ControlId =
  | "BATTERY"
  | "STANDBY_POWER"
  | "GROUND_POWER"
  | "BUS_TRANSFER"
  | "APU_START"
  | "APU_GENERATOR";

function findControl(object: THREE.Object3D): ControlId | null {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current.name.startsWith("CTRL_")) {
      return current.name.slice(5) as ControlId;
    }
    current = current.parent;
  }
  return null;
}

export function OverheadElectricalPanel() {
  const { scene } = useGLTF(MODEL_PATH);
  const panel = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => material.clone())
        : object.material.clone();
      // Make labels emissive for visibility
      if (object.name.startsWith("LBL_") || object.name.startsWith("ANN_")) {
        const mat = object.material as THREE.MeshStandardMaterial;
        mat.emissive = new THREE.Color('#ffffff');
        mat.emissiveIntensity = 0.8;
        mat.color.set('#ffffff');
      }
    });
    return clone;
  }, [scene]);

  const electrical = useAircraftStore((state) => state.electrical);
  const toggleBattery = useAircraftStore((state) => state.toggleBattery);
  const toggleStandbyPower = useAircraftStore((state) => state.toggleStandbyPower);
  const toggleGroundPower = useAircraftStore((state) => state.toggleGroundPower);
  const toggleBusTransfer = useAircraftStore((state) => state.toggleBusTransfer);
  const setApuSwitch = useAircraftStore((state) => state.setApuSwitch);
  const toggleApuGenerator = useAircraftStore((state) => state.toggleApuGenerator);
  const tickApu = useAircraftStore((state) => state.tickApu);

  const controlStates: Record<ControlId, boolean> = {
    BATTERY: electrical.batteryOn,
    STANDBY_POWER: electrical.standbyPowerOn,
    GROUND_POWER: electrical.groundPowerOn,
    BUS_TRANSFER: electrical.busTransferAuto,
    APU_START: electrical.apuSwitchOn,
    APU_GENERATOR: electrical.apuGeneratorOn,
  };

  useEffect(() => {
    const setLamp = (name: string, active: boolean, color: string) => {
      const object = panel.getObjectByName(`ANN_${name}`);
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        material.color.set(active ? color : "#171a1b");
        material.emissive.set(active ? color : "#000000");
        material.emissiveIntensity = active ? 1.8 : 0;
      }
    };

    setLamp("BUS_POWERED", electrical.busPowered, "#34d058");
    setLamp("APU_RUNNING", electrical.apuPhase === "running", "#34d058");
    setLamp("APU_GENERATOR_ON", electrical.apuGeneratorOn, "#34d058");
    setLamp(
      "BAT_DISCHARGE",
      electrical.batteryOn && !electrical.groundPowerOn && !electrical.apuGeneratorOn,
      "#ff9f1a",
    );
    setLamp("GROUND_CONNECTED", electrical.groundPowerOn, "#34d058");
  }, [electrical, panel]);

  useFrame((_, delta) => {
    tickApu(delta);

    for (const [id, active] of Object.entries(controlStates) as [ControlId, boolean][]) {
      const control = panel.getObjectByName(`CTRL_${id}`);
      if (!control) continue;
      if (control.userData.controlType === "toggle") {
        control.rotation.x = THREE.MathUtils.damp(
          control.rotation.x,
          active ? ACTIVE_ANGLE : INACTIVE_ANGLE,
          18,
          delta,
        );
      } else {
        const restZ = Number(control.userData.restZ ?? control.position.z);
        control.userData.restZ = restZ;
        control.position.z = THREE.MathUtils.damp(
          control.position.z,
          restZ + (active ? -0.008 : 0),
          22,
          delta,
        );
      }
    }
  });

  const activate = (id: ControlId) => {
    // const before = controlStates[id];
    switch (id) {
      case "BATTERY":
        toggleBattery();
        break;
      case "STANDBY_POWER":
        toggleStandbyPower();
        break;
      case "GROUND_POWER":
        toggleGroundPower();
        break;
      case "BUS_TRANSFER":
        toggleBusTransfer();
        break;
      case "APU_START":
        setApuSwitch(!electrical.apuSwitchOn);
        break;
      case "APU_GENERATOR":
        toggleApuGenerator();
        break;
    }
  };

  return (
    // Source overhead column: x=.014..070, z=.581..765. Its surface slopes
    // 0.5 units downward per forward unit; keep the replacement on that plane.
    <group
      position={[0.0423, 1.391, 0.674]}
      rotation={[THREE.MathUtils.degToRad(116.565), 0, Math.PI]}
      scale={[0.23, 0.30, 0.12]}
    >
      <primitive
        object={panel}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          const control = findControl(event.object);
          if (!control) return;
          event.stopPropagation();
          void playControlSound(panel.getObjectByName(`CTRL_${control}`)?.userData.controlType);
          activate(control);
        }}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          if (!findControl(event.object)) return;
          event.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      />
    </group>
  );
}

useGLTF.preload(MODEL_PATH);
