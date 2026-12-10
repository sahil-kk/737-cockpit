"use client";

import { useEffect, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { fireDetection, fireHandleUnlocked, type FireTarget } from '@/simulation/systems/fireProtection';
import type { OverheadControl } from '@/simulation/systems/overhead';
import { Legend } from './AftOverhead';
import { playControlSound } from './controlSound';
import { operateControl } from './controlBinding';
import { PEDESTAL_PLACEMENTS } from '@/cockpit/homebuilderPlacement';

const pointer = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = 'default'; },
};

function Handle({target, x}: {target: FireTarget; x: number}) {
  const id = target === 'engine1' ? 'fire1' : target === 'engine2' ? 'fire2' : 'fireApu';
  const pulled = useAircraftStore(s => s.overhead.controls[id]);
  const warning = useAircraftStore(s => fireDetection(s).fire[target]);
  const grip = useRef<THREE.Group>(null);
  const twist = useRef({angle: 0, remaining: 0});
  useFrame((_, delta) => {
    if (!grip.current) return;
    twist.current.remaining = Math.max(0, twist.current.remaining - delta);
    grip.current.position.z = THREE.MathUtils.damp(grip.current.position.z, pulled ? .025 : .008, 18, delta);
    grip.current.rotation.z = THREE.MathUtils.damp(grip.current.rotation.z,
      twist.current.remaining > 0 ? twist.current.angle : 0, 18, delta);
  });
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const s = useAircraftStore.getState();
    if (s.overhead.controls[id]) { operateControl(s, id, 0); void playControlSound('toggle'); return; }
    // Locked unless its warning is lit; Shift-click presses the manual OVERRIDE first.
    if (e.shiftKey) s.setOverhead('fireOverride', 1);
    const unlocked = fireHandleUnlocked(useAircraftStore.getState(), target);
    operateControl(useAircraftStore.getState(), id, 1);
    if (e.shiftKey) useAircraftStore.getState().setOverhead('fireOverride', 0);
    if (unlocked) void playControlSound('toggle');
  };
  const turn = (e: ThreeEvent<WheelEvent>) => {
    e.stopPropagation();
    if (!useAircraftStore.getState().overhead.controls[id]) return;
    const bottle = e.deltaY < 0 ? 0 : 1;
    twist.current = {angle: bottle === 0 ? .65 : -.65, remaining: .7};
    useAircraftStore.getState().dischargeFireBottle(target, bottle);
    void playControlSound('rotary');
  };
  return <group position={[x, .002, 0]}>
    <mesh><boxGeometry args={[.048, .035, .005]} /><meshStandardMaterial color="#080a0c" roughness={.7} metalness={.1} /></mesh>
    <group name={`CTRL_${id}`} userData={{controlId: id, controlType: 'fireHandle'}} onClick={click} onWheel={turn} {...pointer}>
      <group ref={grip}>
        {/* T-handle: a stem from the panel and a crossbar grip carrying the
            number; the grip's lamp lights red on a detected fire. */}
        <mesh name={`FIRE_STEM_${id}`} position={[0, -.004, .004]}><boxGeometry args={[.010, .014, .010]} /><meshStandardMaterial color="#5a0709" roughness={.5} metalness={.15} /></mesh>
        <mesh name={`FIRE_GRIP_${id}`} position={[0, .004, .012]}><boxGeometry args={[.046, .014, .012]} /><meshStandardMaterial color="#8b0a0d" roughness={.45} metalness={.15} emissive="#ff2222" emissiveIntensity={warning ? 1.2 : 0} /></mesh>
        <Legend text={target === 'apu' ? 'APU' : target === 'engine1' ? '1' : '2'} position={[0, .004, .0185]} width={.022} />
      </group>
    </group>
  </group>;
}

/** Spring-loaded button: sets a value while held; every one releases on pointer-up. */
function Momentary({id, value = 1, position, label, color = '#151a1b'}: {
  id: OverheadControl; value?: number; position: [number, number, number]; label: string; color?: string;
}) {
  const held = useAircraftStore(s => s.overhead.controls[id] === value);
  return <group position={position}>
    <mesh name={value === 1 ? `CTRL_${id}` : `CTRL_${id}_${value}`} position={[0, 0, held ? .003 : .005]} userData={{controlId: id, controlType: 'momentary'}} {...pointer}
      onPointerDown={e => { e.stopPropagation(); if (e.button !== 0) return;
        operateControl(useAircraftStore.getState(), id, value); void playControlSound('push'); }}>
      <boxGeometry args={[.011, .009, .006]} /><meshStandardMaterial color={color} />
    </mesh>
    <Legend text={label} position={[0, -.009, .004]} width={.026} />
  </group>;
}

/** Three-position A / NORMAL / B overheat-detector selector. */
function DetectorSelector({id, x}: {id: 'ovhtDet1' | 'ovhtDet2'; x: number}) {
  const value = useAircraftStore(s => s.overhead.controls[id]);
  const lever = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (lever.current) lever.current.rotation.z = THREE.MathUtils.damp(lever.current.rotation.z, (1 - value) * .5, 16, delta);
  });
  return <group position={[x, .006, .005]}>
    <mesh ref={lever} name={`CTRL_${id}`} userData={{controlId: id, controlType: 'toggle', minimum: 0, maximum: 2}} {...pointer}
      onClick={e => { e.stopPropagation(); const s = useAircraftStore.getState();
        operateControl(s, id, Math.max(0, Math.min(2, s.overhead.controls[id] + (e.shiftKey ? -1 : 1)))); void playControlSound('toggle'); }}>
      <boxGeometry args={[.005, .016, .008]} /><meshStandardMaterial color="#d5d4c8" />
    </mesh>
    <Legend text="A  N  B" position={[0, -.013, 0]} width={.026} />
    <Legend text="OVHT DET" position={[0, .014, 0]} width={.03} />
  </group>;
}

/** Functional pull/turn assembly in the existing fire bay. Geometry remains
 * provisional pending a calibrated fire-panel reference. */
export function FirePanel() {
  const aircraft = useAircraftStore();
  const detection = fireDetection(aircraft);
  const {engineBottleDestination, apuBottleDischarged} = aircraft.fireProtection;
  const place = PEDESTAL_PLACEMENTS.fire;
  useEffect(() => {
    const release = () => {
      const s = useAircraftStore.getState();
      for (const id of ['fireTest', 'extTest', 'fireBellCutout'] as const) if (s.overhead.controls[id]) s.setOverhead(id, 0);
    };
    window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('blur', release);
    return () => {window.removeEventListener('pointerup', release);window.removeEventListener('pointercancel', release);window.removeEventListener('blur', release);};
  }, []);
  return <group name="FIRE_PANEL" position={place.position as [number,number,number]} rotation={[-Math.PI/2,0,Math.PI]}>
    <mesh><boxGeometry args={[place.size[0],place.size[1],.007]} /><meshStandardMaterial color="#63686b" roughness={.75} metalness={.08} /></mesh>
    <Handle target="engine1" x={-.078}/><Handle target="apu" x={0}/><Handle target="engine2" x={.078}/>
    <Legend text="ENG 1 OVERHEAT" position={[-.078,.029,.005]} width={.05} warning="OVHT_1" lit={detection.engineOverheat[0]}/>
    <Legend text="APU" position={[0,.029,.005]} width={.035}/>
    <Legend text="ENG 2 OVERHEAT" position={[.078,.029,.005]} width={.05} warning="OVHT_2" lit={detection.engineOverheat[1]}/>
    {['L BOTTLE','APU BOTTLE','R BOTTLE'].map((text,i) => {
      const spent = i===1 ? apuBottleDischarged : engineBottleDestination[i===0?0:1]!==null;
      return <group key={text}>
        <Legend text={`${text} DISCH`} position={[(i-1)*.078,-.024,.006]} width={.054} warning={`FIRE_${i}`} lit={detection.dc && spent}/>
        {/* Green squib-test light. */}
        <mesh position={[(i-1)*.078,-.033,.005]}><boxGeometry args={[.006,.003,.002]}/>
          <meshStandardMaterial color={detection.squibTest[i] ? '#3ddc5c' : '#0d1f12'} emissive={detection.squibTest[i] ? '#3ddc5c' : '#000000'} emissiveIntensity={1}/></mesh>
      </group>;
    })}
    <DetectorSelector id="ovhtDet1" x={-.175}/>
    <DetectorSelector id="ovhtDet2" x={.175}/>
    <Legend text="FAULT" position={[-.175,-.026,.006]} width={.026} warning="FIRE_FAULT" lit={detection.fault}/>
    <Legend text="APU DET INOP" position={[.175,-.026,.006]} width={.03} warning="APU_DET" lit={detection.apuDetInop}/>
    <Momentary id="fireTest" value={1} position={[-.039,.013,0]} label="OVHT/FIRE"/>
    <Momentary id="fireTest" value={2} position={[-.039,-.008,0]} label="FAULT/INOP"/>
    <Momentary id="fireBellCutout" position={[.039,.013,0]} label="BELL CUTOUT" color="#4b1210"/>
    <Momentary id="extTest" value={1} position={[.033,-.008,0]} label="EXT 1"/>
    <Momentary id="extTest" value={2} position={[.047,-.008,0]} label="2"/>
  </group>;
}
