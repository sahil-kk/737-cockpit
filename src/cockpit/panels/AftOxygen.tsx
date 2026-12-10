"use client";

import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import dimensions from '@/cockpit/homebuilder-dimensions.json';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { Legend } from './AftOverhead';
import { playControlSound } from './controlSound';

export function AftOxygen() {
  const aircraft = useAircraftStore();
  const c = aircraft.overhead.controls;
  const out = overheadOutputs(aircraft);
  const guard = useRef<THREE.Group>(null);
  const a = dimensions.aftOverhead, rise = a.aftHeight-a.forwardHeight;
  const run = Math.sqrt(a.length**2-rise**2);
  useFrame((_, delta) => {
    if (guard.current) guard.current.rotation.x = THREE.MathUtils.damp(guard.current.rotation.x,
      c.passengerOxygenGuard ? -Math.PI*.65 : 0, 16, delta);
  });
  const toggle = (id: 'oxygen' | 'passengerOxygen' | 'passengerOxygenGuard') => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation(); const s=useAircraftStore.getState();
    s.setOverhead(id,s.overhead.controls[id]?0:1);void playControlSound('toggle');
  };
  return <group name="AFT_OXYGEN_PANEL" position={[-.16,(a.aftHeight+a.forwardHeight)/2-.012,
    -(dimensions.bulkheadSetback-run/2)]} rotation={[Math.PI/2+Math.atan2(rise,run),0,Math.PI]}>
    <mesh><boxGeometry args={[.29,.18,.008]}/><meshStandardMaterial color="#515b61" roughness={.8}/></mesh>
    <Legend text="OXYGEN" position={[0,.075,.006]} width={.11}/>
    <Legend text="CREW SUPPLY" position={[-.07,.042,.006]} width={.105}/>
    <Legend text="PASS OXYGEN" position={[.067,.042,.006]} width={.105}/>
    {(['oxygen','passengerOxygen'] as const).map((id,i)=><group key={id} position={[(i-.5)*.14,0,.005]}>
      <mesh name={`CTRL_${id}`} userData={{controlId:id,controlType:'toggle'}} rotation={[c[id]?-15.5*Math.PI/180:15.5*Math.PI/180,0,0]}
        onClick={toggle(id)}><boxGeometry args={[.009,.035,.012]}/><meshStandardMaterial color="#d5d4c8"/></mesh>
      <Legend text={id==='oxygen'?'OFF / ON':'NORMAL / ON'} position={[0,-.036,.002]} width={.105}/>
    </group>)}
    <group ref={guard} position={[.07,.025,.023]}>
      <mesh name="CTRL_passengerOxygenGuard" position={[0,-.025,0]} userData={{controlId:'passengerOxygenGuard',controlType:'guard'}}
        onClick={toggle('passengerOxygenGuard')}><boxGeometry args={[.045,.054,.005]}/><meshStandardMaterial color="#a01818"/></mesh>
    </group>
    <Legend text="PASS OXY ON" position={[.06,-.065,.006]} width={.12} warning="OXYGEN" lit={out.dc&&aircraft.oxygen.passengerMasksDeployed}/>
    {/* Crew oxygen bottle pressure (direct-reading gauge in the aircraft; shown as text here). */}
    <Legend text={`CREW OXY ${Math.round(aircraft.oxygen.crewBottlePsi / 10) * 10} PSI`} position={[-.07,-.05,.006]} width={.11}/>
    {([0, 1] as const).map(seat => <group key={seat} position={[-.1 + seat * .06, -.072, .005]}>
      <mesh name={`CTRL_crewMask${seat}`} userData={{controlId: `crewMask${seat}`, controlType: 'toggle'}}
        onClick={e => { e.stopPropagation(); const st = useAircraftStore.getState();
          st.setCrewMask(seat, !st.oxygen.crewMaskOn[seat]); void playControlSound('push'); }}>
        <boxGeometry args={[.03, .012, .006]}/>
        <meshStandardMaterial color={aircraft.oxygen.crewMaskOn[seat] ? '#d8c64a' : '#2c3134'}/>
      </mesh>
      <Legend text={seat === 0 ? 'CAPT MASK' : 'F/O MASK'} position={[0, 0, .004]} width={.028}/>
    </group>)}
  </group>;
}
