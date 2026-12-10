"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { parseIrsPosition } from '@/simulation/systems/fmc';
import { useAircraftStore } from '@/store/aircraftStore';
import { playControlSound } from './controlSound';
import layout from './centre-console-layout.json';
import { cduPowered } from '@/simulation/systems/fmc';

type Page = 'RTE' | 'PERF' | 'MENU';
const PATH = '/models/centre-cdu.glb';

function keyFrom(object: THREE.Object3D): string | undefined {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (typeof node.userData.key === 'string') return node.userData.key;
  }
}

function Cdu({ placement, source }: { placement: typeof layout.cdus[number]; source: THREE.Group }) {
  const side = placement.id === 'fo' ? 'fo' : 'captain';
  const powered = useAircraftStore((s) => cduPowered(s, side));
  const route = useAircraftStore((s) => s.fmc);
  const pressFmcKey = useAircraftStore((s) => s.pressFmcKey);
  const [page, setPage] = useState<Page>('RTE');
  const [scratchpad, setScratchpad] = useState('');
  const [message, setMessage] = useState('');
  const [brightness, setBrightness] = useState(.8);
  const pressed = useRef<{ key: string; until: number } | null>(null);
  const display = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 600;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false; // glTF UVs: canvas top maps to v=0
    const panel = source.clone(true);
    panel.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.material = Array.isArray(obj.material) ? obj.material.map((m) => m.clone()) : obj.material.clone();
      if (obj.name === 'CDU_SCREEN') {
        const material = obj.material as THREE.MeshStandardMaterial;
        material.map = texture;
        material.emissiveMap = texture;
        material.color.set('#ffffff');
        material.emissive.set('#ffffff');
        material.emissiveIntensity = .5;
        material.roughness = .8;
      }
    });
    return { canvas, texture, panel };
  }, [source]);
  useEffect(() => () => {
    display.texture.dispose();
    display.panel.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => m.dispose());
      }
    });
  }, [display]);
  useEffect(() => {
    const ctx = display.canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#020505';
    ctx.fillRect(0, 0, 720, 600);
    if (powered) {
      ctx.globalAlpha = brightness;
      ctx.textBaseline = 'middle';
      const line = (body: string, x: number, y: number, small = false, align: CanvasTextAlign = 'left') => {
        ctx.font = `${small ? 22 : 29}px monospace`;
        ctx.textAlign = align;
        ctx.fillStyle = small ? '#8faaa3' : '#d3eedc';
        ctx.fillText(body, x, y);
      };
      line(page === 'RTE' ? `${route.activeRoute ? 'ACT' : 'MOD'} RTE 1` : page === 'PERF' ? 'PERF INIT' : 'MENU', 360, 28, false, 'center');
      line('1/1', 690, 28, true, 'right');
      if (page === 'RTE') {
        line('ORIGIN', 28, 57, true); line('DEST', 690, 57, true, 'right');
        line(route.origin || '□□□□', 28, 86); line(route.destination || '□□□□', 690, 86, false, 'right');
        line('ROUTE ENTRY', 360, 250, true, 'center');
        line('<PERF INIT', 28, 491); line('ACTIVATE>', 690, 491, false, 'right');
      } else if (page === 'PERF') {
        line('CRZ ALT', 28, 57, true);
        line(route.cruiseAltitude ? String(route.cruiseAltitude) : '□□□□□', 28, 86);
        line('<RTE', 28, 491);
      } else {
        line('<FMC', 28, 86);
        line('GROUND OPS PROTOTYPE', 360, 250, true, 'center');
        line('RTE / PERF ENTRY', 360, 290, true, 'center');
      }
      line('------------------------', 360, 528, true, 'center');
      line(message || scratchpad, 28, 568);
      ctx.globalAlpha = 1;
    }
    // Three.js requires this imperative upload flag after drawing into a canvas.
    // eslint-disable-next-line react-hooks/immutability
    display.texture.needsUpdate = true;
  }, [display, powered, page, route, scratchpad, message, brightness]);

  useFrame(() => {
    const active = pressed.current;
    display.panel.traverse((obj) => {
      if (!obj.userData.key) return;
      // Exported local +Z is the outward panel normal.
      obj.position.z = .012 - (active && active.key === obj.userData.key && performance.now() < active.until ? .0015 : 0);
    });
  });

  const click = (event: ThreeEvent<MouseEvent>) => {
    const key = keyFrom(event.object);
    if (!key) return;
    event.stopPropagation();
    void playControlSound('push');
    pressed.current = { key, until: performance.now() + 140 };
    if (!powered) return;
    if (key === 'BRT' || key === 'DIM') { setBrightness((v) => THREE.MathUtils.clamp(v + (key === 'BRT' ? .1 : -.1), .1, 1)); return; }
    if (key === 'CLR') { if (message) setMessage(''); else setScratchpad((v) => v.slice(0, -1)); return; }
    setMessage('');
    if (/^[A-Z0-9./]$/.test(key) || key === 'SP' || key === '±') {
      setScratchpad((v) => (v + (key === 'SP' ? ' ' : key === '±' ? '-' : key)).slice(0, 24)); return;
    }
    if (key === 'DEL') { setScratchpad('DELETE'); return; }
    if (key === 'RTE' || (page === 'MENU' && key === 'L1')) { setPage('RTE'); return; }
    if (key === 'MENU') { setPage('MENU'); return; }
    // INIT REF with a lat/lon in the scratchpad (e.g. N4727W12218) enters it as
    // the IRS present position, as on the POS INIT page's SET IRS POS line.
    if (key === 'INIT_REF' && parseIrsPosition(scratchpad)) { pressFmcKey('POS', scratchpad, side); setScratchpad(''); return; }
    if (key === 'INIT_REF' || key === 'CRZ') { setPage('PERF'); return; }
    if (key === 'L6') { setPage(page === 'RTE' ? 'PERF' : 'RTE'); return; }
    const action = key === 'EXEC' || (page === 'RTE' && key === 'R6') ? 'EXEC'
      : page === 'RTE' && key === 'L1' ? 'ORIGIN'
      : page === 'RTE' && key === 'R1' ? 'DEST'
      : page === 'PERF' && key === 'L1' ? 'CRZ' : undefined;
    if (action) {
      pressFmcKey(action, scratchpad, side);
      const result = useAircraftStore.getState().fmc;
      setScratchpad(result.scratchpad);
      setMessage(result.message);
    } else setMessage('KEY/FUNCTION INOP');
  };
  return <group position={placement.position as [number, number, number]}
    rotation={placement.rotation.map(THREE.MathUtils.degToRad) as [number, number, number]} scale={placement.scale}>
    <primitive object={display.panel} onClick={click} onPointerOver={(e: ThreeEvent<PointerEvent>) => {
      if (keyFrom(e.object)) { e.stopPropagation(); document.body.style.cursor = 'pointer'; }
    }} onPointerOut={() => { document.body.style.cursor = 'default'; }} />
  </group>;
}

export function CentreCdu() {
  const { scene } = useGLTF(PATH);
  return <>{layout.cdus.map((placement) => <Cdu key={placement.id} placement={placement} source={scene} />)}</>;
}
useGLTF.preload(PATH);
