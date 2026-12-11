"use client";

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useTimeLighting } from './timeOfDay';

/** Gate scenery seen from the flight deck: terminal ahead of the nose, a jet
 * bridge at the forward left (L1) door, generic narrowbodies at the adjacent
 * gates, ground equipment, apron flood-light masts and a distant tower.
 *
 * Frame: +z forward, +x captain (left) side, flight-deck floor y = 0, the
 * apron at y = -ground. Everything is procedural and generic (no airline
 * liveries or real airport); sizes are representative, not surveyed. */

const TERMINAL_FACADE_Z = 30;
/** L1 door: left side, about 4 m behind the flight-deck floor datum. */
const L1_DOOR: [number, number] = [1.95, -4.2];

function facadeTexture() {
  const w = 1024, h = 256, canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d')!;
  // Two storeys of curtain-wall glazing with mullions and floor slabs.
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#7f97a6'); sky.addColorStop(.55, '#4f6371'); sky.addColorStop(1, '#2d3a43');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < w; x += 32) {
    for (let y = 0; y < h; y += 64) {
      c.fillStyle = `rgba(255,255,255,${.03 + random() * .07})`;
      c.fillRect(x + 2, y + 2, 28, 60);
      // Interior lights and people/columns behind the glass on the lower floor.
      if (y >= 128 && random() < .35) { c.fillStyle = 'rgba(255,236,200,.25)'; c.fillRect(x + 4, y + 8, 24, 10); }
      if (y >= 128 && random() < .2) { c.fillStyle = 'rgba(20,24,28,.6)'; c.fillRect(x + 10 + random() * 10, y + 30, 5, 30); }
    }
  }
  c.fillStyle = '#c9ccc9';
  for (let x = 0; x <= w; x += 32) c.fillRect(x - 1, 0, 3, h);
  for (const y of [0, 64, 128, 192]) c.fillRect(0, y - 2, w, y === 128 ? 8 : 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(8, 1);
  texture.anisotropy = 8;
  return texture;
}

/** The terminal's interior lights seen through the glazing after dark: warm
 * panes on the same 32 px grid as the facade, most lit, some dark. */
function windowLightTexture() {
  const w = 1024, h = 256, canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < w; x += 32) {
    for (let y = 0; y < h; y += 64) {
      if (random() < .35) continue;
      const level = 60 + random() * 150;
      c.fillStyle = `rgb(${level},${level * .86},${level * .62})`;
      c.fillRect(x + 2, y + 2, 28, 60);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(8, 1);
  return texture;
}

function signTexture(text: string, sub: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#1c2a39'; c.fillRect(0, 0, 256, 128);
  c.fillStyle = '#f4c623'; c.font = 'bold 64px Arial'; c.textAlign = 'center'; c.fillText(text, 128, 72);
  c.fillStyle = '#e8edf2'; c.font = 'bold 22px Arial'; c.fillText(sub, 128, 110);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function Terminal({ ground }: { ground: number }) {
  const facade = useMemo(() => facadeTexture(), []);
  const windows = useMemo(() => windowLightTexture(), []);
  const sign = useMemo(() => signTexture('12', 'GATE'), []);
  const { darkness } = useTimeLighting();
  useEffect(() => () => { facade.dispose(); windows.dispose(); sign.dispose(); }, [facade, windows, sign]);
  const height = 13, depth = 30, length = 320;
  const concrete = <meshStandardMaterial color="#b9b6ad" roughness={.9} />;
  return <group name="TERMINAL" position={[0, ground, TERMINAL_FACADE_Z]}>
    {/* Concrete base storey (ramp level: baggage, ops rooms, doors). */}
    <mesh position={[0, 2.5, depth / 2]}><boxGeometry args={[length, 5, depth]} />{concrete}</mesh>
    {[-60, -24, 24, 60].map(x => <mesh key={x} position={[x, 1.8, -.02]}>
      <planeGeometry args={[6, 3.6]} /><meshStandardMaterial color="#5d6166" metalness={.4} roughness={.5} side={THREE.DoubleSide} />
    </mesh>)}
    {/* Glazed departure level. */}
    <mesh position={[0, 5 + (height - 5) / 2, depth / 2 + 1]}>
      <boxGeometry args={[length, height - 5, depth - 2]} />
      {[0, 1, 2, 3, 4, 5].map(i => i === 5
        ? <meshStandardMaterial key={i} attach={`material-${i}`} map={facade} roughness={.15} metalness={.3}
          emissiveMap={windows} emissive="#ffffff" emissiveIntensity={darkness * .45} />
        : <meshStandardMaterial key={i} attach={`material-${i}`} color="#8d9399" roughness={.6} />)}
    </mesh>
    {/* Overhanging roof with a light fascia. */}
    <mesh position={[0, height + .4, depth / 2 - 2]}><boxGeometry args={[length + 4, .8, depth + 6]} />
      <meshStandardMaterial color="#d7d8d6" roughness={.7} /></mesh>
    <mesh position={[0, height - .2, -4.9]}><boxGeometry args={[length + 4, .5, .3]} />
      <meshStandardMaterial color="#9aa0a5" metalness={.5} roughness={.4} /></mesh>
    {/* Gate number board on the facade, right of the nose. */}
    <mesh position={[-6, 9, -.05]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[3, 1.5]} /><meshStandardMaterial map={sign} roughness={.6}
        emissiveMap={sign} emissive="#ffffff" emissiveIntensity={darkness * .7} />
    </mesh>
    {/* Stand guidance display (docking system) above the lead-in line. */}
    <mesh position={[0, 7.5, -.4]}><boxGeometry args={[1.6, 2.2, .5]} />
      <meshStandardMaterial color="#25292d" roughness={.6} /></mesh>
    <mesh position={[0, 7.6, -.66]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.2, 1.4]} />
      <meshStandardMaterial color="#0c0f10" emissive="#f0b020" emissiveIntensity={.25} /></mesh>
  </group>;
}

/** Ribbed (corrugated) metal cladding of a jet-bridge tunnel. */
function ribTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, '#b4b8bb'); g.addColorStop(.45, '#d4d7d9'); g.addColorStop(.55, '#d4d7d9'); g.addColorStop(1, '#9fa4a8');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Apron-drive jet bridge from a rotunda at the terminal to the L1 door. */
function JetBridge({ ground }: { ground: number }) {
  const rotunda = new THREE.Vector3(19, 0, TERMINAL_FACADE_Z - 4);
  const cab = new THREE.Vector3(L1_DOOR[0] + 1.9, 0, L1_DOOR[1]);
  const span = cab.clone().sub(rotunda);
  const length = span.length();
  const yaw = Math.atan2(span.x, span.z);
  const floor = 2.4; // door sill height above the apron
  const mid = rotunda.clone().add(cab).multiplyScalar(.5);
  const ribs = useMemo(() => { const t = ribTexture(); t.repeat.set(length * 3, 1); return t; }, [length]);
  useEffect(() => () => ribs.dispose(), [ribs]);
  const panel = <meshStandardMaterial color="#c4c8cb" metalness={.35} roughness={.45} />;
  const ribbed = <meshStandardMaterial map={ribs} metalness={.35} roughness={.5} />;
  return <group name="JET_BRIDGE" position={[0, ground, 0]}>
    <mesh position={[rotunda.x, (floor + 3) / 2, rotunda.z]}><cylinderGeometry args={[2.4, 2.4, floor + 3, 24]} />{panel}</mesh>
    <mesh position={[rotunda.x, floor / 2, rotunda.z]}><cylinderGeometry args={[.5, .6, floor, 12]} />
      <meshStandardMaterial color="#6b7075" /></mesh>
    {/* Telescoping tunnel: metal body with a glazed side strip. */}
    <group position={[mid.x, floor + 1.5, mid.z]} rotation={[0, yaw, 0]}>
      <mesh><boxGeometry args={[2.6, 3, length - 4]} />{ribbed}</mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 1.31, .3, 0]} rotation={[0, s * Math.PI / 2, 0]}>
        <planeGeometry args={[length - 6, 1.2]} />
        <meshStandardMaterial color="#3b4a55" metalness={.5} roughness={.1} />
      </mesh>)}
      {/* Drive column and wheel bogie at two thirds of the way out. */}
      <mesh position={[0, -2.2, length * .18]}><boxGeometry args={[.5, floor + .5, .5]} />
        <meshStandardMaterial color="#45494d" /></mesh>
      <mesh position={[0, -floor - .9, length * .18]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[.45, .45, 2.4, 16]} /><meshStandardMaterial color="#1b1c1d" roughness={.9} /></mesh>
    </group>
    {/* Cab and canopy against the fuselage. */}
    <mesh position={[cab.x, floor + 1.5, cab.z]} rotation={[0, yaw, 0]}><boxGeometry args={[3.4, 3.2, 3]} />{panel}</mesh>
    <mesh position={[cab.x - 1.5, floor + 1.4, cab.z]}><boxGeometry args={[.6, 2.4, 2.4]} />
      <meshStandardMaterial color="#2a2d30" roughness={.8} /></mesh>
  </group>;
}

/** Generic twin-engine narrowbody (no livery), nose toward the terminal. */
function Airliner({ x, z, ground, tail = '#2d5d8a' }: { x: number; z: number; ground: number; tail?: string }) {
  const white = <meshStandardMaterial color="#eef0f1" roughness={.45} metalness={.1} />;
  const grey = <meshStandardMaterial color="#9ea5ab" roughness={.6} metalness={.2} />;
  const r = 1.9, length = 36, cy = 3.6;
  return <group name="NEIGHBOUR_AIRLINER" position={[x, ground, z]}>
    <mesh position={[0, cy, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, length, 32]} />{white}</mesh>
    <mesh position={[0, cy - .9, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, .55]}>
      <cylinderGeometry args={[r * .98, r * .98, length * .9, 32, 1, false, Math.PI * .6, Math.PI * .8]} />{grey}</mesh>
    {/* Nose cone and cockpit windows; tail cone. */}
    <mesh position={[0, cy, length / 2 + 2.2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1]}>
      <sphereGeometry args={[r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />{white}</mesh>
    <mesh position={[0, cy + .55, length / 2 + 1.6]} rotation={[-.6, 0, 0]}><boxGeometry args={[1.9, .35, .05]} />
      <meshStandardMaterial color="#14191d" roughness={.1} /></mesh>
    <mesh position={[0, cy + .3, -length / 2 - 3]} rotation={[-Math.PI / 2 + .12, 0, 0]}>
      <coneGeometry args={[r, 6.5, 32]} />{white}</mesh>
    {/* Passenger window line and doors. */}
    {[-1, 1].map(s => <mesh key={s} position={[s * (r - .02), cy + .45, -1]} rotation={[0, s * Math.PI / 2, 0]}>
      <planeGeometry args={[30, .28]} /><meshStandardMaterial color="#2a3036" roughness={.3} side={THREE.DoubleSide} />
    </mesh>)}
    {/* Wings with slight sweep and dihedral, engines underneath. */}
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[s * 9, cy - 1.1, -2]} rotation={[0, s * -.45, s * .09]}><boxGeometry args={[16, .35, 4.2]} />{white}</mesh>
      <mesh position={[s * 5.6, cy - 2.2, 1.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.95, .85, 4, 24]} />{grey}</mesh>
      <mesh position={[s * 5.6, cy - 2.2, 3.21]}><circleGeometry args={[.78, 24]} />
        <meshStandardMaterial color="#202326" /></mesh>
      <mesh position={[s * 2.6, .55, -1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.55, .55, .5, 16]} />
        <meshStandardMaterial color="#141414" roughness={.9} /></mesh>
      <mesh position={[s * 5.5, cy - 1.6, -length / 2 + 1]} rotation={[0, s * -.5, 0]}><boxGeometry args={[6, .2, 2.2]} />{white}</mesh>
    </group>)}
    {/* Vertical fin with a plain coloured tail (generic, no airline marks). */}
    <mesh position={[0, cy + 4.4, -length / 2 + .5]} rotation={[.5, 0, 0]}><boxGeometry args={[.35, 7, 4.6]} />
      <meshStandardMaterial color={tail} roughness={.5} /></mesh>
    {/* Gear: nose and mains. */}
    <mesh position={[0, .55, length / 2 - 1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.4, .4, .7, 16]} />
      <meshStandardMaterial color="#141414" roughness={.9} /></mesh>
    <mesh position={[0, 1.9, length / 2 - 1]}><cylinderGeometry args={[.1, .1, 2.4, 8]} />{grey}</mesh>
  </group>;
}

function GroundEquipment({ ground }: { ground: number }) {
  const yellow = <meshStandardMaterial color="#d6a91e" roughness={.6} />;
  const dark = <meshStandardMaterial color="#26292b" roughness={.8} />;
  const tyre = <meshStandardMaterial color="#141414" roughness={.95} />;
  const wheels = (w: number, l: number) => [-1, 1].flatMap(sx => [-1, 1].map(sz =>
    <mesh key={`${sx}${sz}`} position={[sx * w / 2, .3, sz * l / 2]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[.3, .3, .2, 12]} />{tyre}</mesh>));
  return <group name="GROUND_EQUIPMENT" position={[0, ground, 0]}>
    {/* Ground power unit by the nose, cable to the aircraft. */}
    <group position={[-4.5, 0, 5]} rotation={[0, .3, 0]}>
      <mesh position={[0, .95, 0]}><boxGeometry args={[1.5, 1.3, 2.6]} />{yellow}</mesh>
      {wheels(1.5, 2)}
    </group>
    {/* Pushback tug parked off the lead-in line. */}
    <group position={[-7, 0, 14]} rotation={[0, -.2, 0]}>
      <mesh position={[0, .75, 0]}><boxGeometry args={[2.6, .9, 5.2]} />{yellow}</mesh>
      <mesh position={[.6, 1.7, -1.4]}><boxGeometry args={[1.2, 1.1, 1.3]} />{dark}</mesh>
      {wheels(2.6, 3.6)}
    </group>
    {/* Baggage tractor with two carts. */}
    <group position={[8, 0, 9]} rotation={[0, 1.3, 0]}>
      <mesh position={[0, .8, 0]}><boxGeometry args={[1.4, 1, 2.4]} /><meshStandardMaterial color="#e8e6df" roughness={.6} /></mesh>
      {wheels(1.4, 1.6)}
      {[1, 2].map(i => <group key={i} position={[0, 0, -i * 3.2]}>
        <mesh position={[0, .9, 0]}><boxGeometry args={[1.5, .1, 2.6]} />{dark}</mesh>
        <mesh position={[0, 1.4, 0]}><boxGeometry args={[1.5, 1, 2.6]} />
          <meshStandardMaterial color="#5b6b77" roughness={.7} transparent opacity={.85} /></mesh>
        {wheels(1.4, 2)}
      </group>)}
    </group>
    {/* Safety cones at the stand. */}
    {[[-3, 3], [3.5, 9], [-16, -8], [17, -8]].map(([x, z]) => <group key={`${x}${z}`} position={[x, 0, z]}>
      <mesh position={[0, .38, 0]}><coneGeometry args={[.2, .75, 12]} /><meshStandardMaterial color="#f05a1a" roughness={.6} /></mesh>
      <mesh position={[0, .45, 0]}><cylinderGeometry args={[.135, .155, .1, 12]} /><meshStandardMaterial color="#f2f2ee" /></mesh>
    </group>)}
  </group>;
}

/** Soft round pool of flood light, drawn additively on the apron. A real
 * light without shadows would shine through the fuselage into the flight
 * deck, so the masts light the ground with this instead. */
function lightPoolTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,226,176,1)'); g.addColorStop(.45, 'rgba(255,214,150,.45)'); g.addColorStop(1, 'rgba(255,200,130,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Apron flood-light mast. After dark its lamp head glows and it throws a
 * pool of light on the stand in front of it. */
function FloodMast({ x, z, ground, pool }: { x: number; z: number; ground: number; pool: THREE.Texture }) {
  const { darkness } = useTimeLighting();
  return <group position={[x, ground, z]}>
    <mesh position={[0, 12.5, 0]}><cylinderGeometry args={[.2, .35, 25, 10]} />
      <meshStandardMaterial color="#9ba0a4" metalness={.5} roughness={.5} /></mesh>
    <mesh position={[0, 25.4, 0]}><boxGeometry args={[3, .9, .6]} />
      <meshStandardMaterial color="#d8dadb" roughness={.4} emissive="#fff0d0" emissiveIntensity={darkness * 3} /></mesh>
    {darkness > .3 && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, .03, -24]}>
      <circleGeometry args={[34, 40]} />
      <meshBasicMaterial map={pool} transparent opacity={darkness * .55} blending={THREE.AdditiveBlending}
        depthWrite={false} toneMapped={false} />
    </mesh>}
  </group>;
}

function ControlTower({ ground }: { ground: number }) {
  return <group name="CONTROL_TOWER" position={[-260, ground, 420]}>
    <mesh position={[0, 20, 0]}><cylinderGeometry args={[3.2, 4.5, 40, 16]} />
      <meshStandardMaterial color="#c9c6bd" roughness={.8} /></mesh>
    <mesh position={[0, 42.5, 0]}><cylinderGeometry args={[7, 5, 5, 16]} />
      <meshStandardMaterial color="#25323b" roughness={.15} metalness={.4} /></mesh>
    <mesh position={[0, 45.6, 0]}><cylinderGeometry args={[7.6, 7.6, .8, 16]} />
      <meshStandardMaterial color="#e0dfda" /></mesh>
    <mesh position={[0, 49, 0]}><cylinderGeometry args={[.12, .12, 6, 6]} />
      <meshStandardMaterial color="#d03028" /></mesh>
  </group>;
}

export function AirportScenery({ ground }: { ground: number }) {
  const pool = useMemo(() => lightPoolTexture(), []);
  useEffect(() => () => pool.dispose(), [pool]);
  return <group name="AIRPORT_SCENERY">
    <Terminal ground={ground} />
    <JetBridge ground={ground} />
    <Airliner x={42} z={-6} ground={ground} />
    <Airliner x={-42} z={-6} ground={ground} tail="#8a3a2d" />
    <Airliner x={-84} z={-6} ground={ground} tail="#3d6b47" />
    <GroundEquipment ground={ground} />
    {[-70, -20, 25, 72].map(x => <FloodMast key={x} x={x} z={TERMINAL_FACADE_Z - 8} ground={ground} pool={pool} />)}
    <ControlTower ground={ground} />
  </group>;
}
