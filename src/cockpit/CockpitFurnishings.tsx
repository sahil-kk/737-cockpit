"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useAircraftStore } from "@/store/aircraftStore";
import { operateControl } from "@/cockpit/panels/controlBinding";
import { playControlSound } from "@/cockpit/panels/controlSound";
import { DOME_LABELS, useDomeLevel } from "@/cockpit/deckLighting";
import { crewOxygenFlowing } from "@/simulation/systems/oxygen";

const PATH = "/models/cockpit-shell.glb";

/** Cockpit furnishings seen in real 737NG flight decks but missing from the
 * shell model: nosewheel tiller, crew oxygen mask stowage boxes, sliding-window
 * cranks, EFB mounts, gasper ("eyeball") vents and dome lights. They are
 * scenery only (no steering, oxygen or airflow behaviour) and are placed by
 * raycasting against the shell's liner so they sit on its real surfaces.
 * Shapes and sizes are representative, not measured. */

type Placement = { position: THREE.Vector3; quaternion: THREE.Quaternion };
const Z = new THREE.Vector3(0, 0, 1);

/** Find the liner surface along a ray (cockpit frame) and return a pose whose
 * local +z is the surface normal facing back toward the ray origin. */
function surfacePose(scene: THREE.Object3D, origin: [number, number, number], direction: [number, number, number]): Placement | null {
  scene.updateWorldMatrix(true, true);
  const toLocal = scene.matrixWorld.clone().invert();
  const o = new THREE.Vector3(...origin).applyMatrix4(scene.matrixWorld);
  const d = new THREE.Vector3(...direction).normalize().transformDirection(scene.matrixWorld);
  const raycaster = new THREE.Raycaster(o, d, 0, 1.5);
  const hits: THREE.Intersection[] = [];
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const material = Array.isArray(node.material) ? node.material[0] : node.material;
    if (!/liner|reveal/i.test(material?.name ?? '')) return;
    // The shell disables raycasting for clicks; call the real implementation.
    THREE.Mesh.prototype.raycast.call(node, raycaster, hits);
  });
  hits.sort((a, b) => a.distance - b.distance);
  const hit = hits[0];
  if (!hit?.face) return null;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).transformDirection(toLocal);
  if (normal.dot(new THREE.Vector3(...direction)) > 0) normal.negate();
  return { position: hit.point.clone().applyMatrix4(toLocal), quaternion: new THREE.Quaternion().setFromUnitVectors(Z, normal) };
}

function Mounted({ pose, children }: { pose: Placement | null; children: React.ReactNode }) {
  if (!pose) return null;
  return <group position={pose.position} quaternion={pose.quaternion}>{children}</group>;
}

const BLACK = <meshStandardMaterial color="#121314" roughness={.55} metalness={.1} />;

/** Captain's nosewheel steering tiller: black handwheel with a spinner knob on
 * a short pedestal, its face tilted up toward the seat. */
function Tiller() {
  return <group>
    <mesh position={[0, 0, .02]}><boxGeometry args={[.07, .09, .04]} />{BLACK}</mesh>
    <group position={[0, .01, .05]} rotation={[-.75, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .02]}><cylinderGeometry args={[.012, .014, .05, 16]} />{BLACK}</mesh>
      <group position={[0, 0, .045]}>
        <mesh><torusGeometry args={[.08, .0095, 12, 40]} /><meshStandardMaterial color="#0d0e0f" roughness={.4} /></mesh>
        {[0, 1, 2].map(i => <mesh key={i} rotation={[0, 0, i * Math.PI * 2 / 3]} position={[0, 0, 0]}>
          <boxGeometry args={[.16, .012, .008]} />{BLACK}</mesh>)}
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.022, .022, .02, 20]} />{BLACK}</mesh>
        <mesh position={[.068, 0, .03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.009, .009, .05, 12]} />{BLACK}</mesh>
      </group>
    </group>
  </group>;
}

/** Quick-donning oxygen mask stowage box with its yellow flow indicator. */
/** Crew oxygen mask stowage box. Click it to don or stow that seat's mask;
 * the flow indicator shows yellow while oxygen flows to the mask. */
function OxygenMaskBox({ seat }: { seat: 0 | 1 }) {
  const donned = useAircraftStore(s => s.oxygen.crewMaskOn[seat]);
  const flowing = useAircraftStore(s => crewOxygenFlowing(s, seat));
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const s = useAircraftStore.getState();
    s.setCrewMask(seat, !s.oxygen.crewMaskOn[seat]);
    void playControlSound('push');
  };
  return <group name={`CTRL_crewMask${seat}`} userData={{ controlId: `crewMask${seat}`, controlType: 'toggle' }}
    onClick={click} {...domeHover}>
    <mesh position={[0, 0, .035]}><boxGeometry args={[.14, .09, .07]} /><meshStandardMaterial color="#3b3f42" roughness={.7} /></mesh>
    {/* Stowage doors: they spring open when the mask is pulled out. */}
    <group position={[0, .045, .07]} rotation={[donned ? -1.1 : 0, 0, 0]}>
      <mesh position={[0, 0, -.022]}><boxGeometry args={[.13, .012, .045]} /><meshStandardMaterial color="#26292b" roughness={.6} /></mesh>
    </group>
    <mesh position={[.04, -.01, .0705]}><planeGeometry args={[.022, .022]} />
      <meshStandardMaterial color={flowing ? '#f2cc1c' : '#141516'} roughness={.5} /></mesh>
    <mesh position={[-.03, -.01, .0705]}><planeGeometry args={[.05, .016]} /><meshStandardMaterial color="#d9d9d2" roughness={.6} /></mesh>
  </group>;
}

/** Sliding No. 2 window crank: hub, arm and fold-out knob. */
function WindowCrank() {
  const metal = <meshStandardMaterial color="#9aa0a3" roughness={.35} metalness={.7} />;
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .01]}><cylinderGeometry args={[.022, .025, .02, 20]} />{metal}</mesh>
    <mesh position={[0, -.03, .024]}><boxGeometry args={[.014, .07, .008]} />{metal}</mesh>
    <mesh position={[0, -.062, .04]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.008, .008, .035, 12]} />{BLACK}</mesh>
  </group>;
}

/** Electronic flight bag on a side-wall arm. */
function EfbMount() {
  return <group>
    <mesh position={[0, 0, .015]}><boxGeometry args={[.05, .05, .03]} />{BLACK}</mesh>
    <group position={[0, .02, .06]} rotation={[-.35, 0, 0]}>
      <mesh><boxGeometry args={[.25, .175, .012]} /><meshStandardMaterial color="#1a1b1d" roughness={.5} /></mesh>
      <mesh position={[0, 0, .0062]}><planeGeometry args={[.225, .155]} /><meshStandardMaterial color="#0a0f16" roughness={.15} metalness={.2} /></mesh>
    </group>
  </group>;
}

function EyeballVent() {
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .004]}><cylinderGeometry args={[.03, .032, .008, 24]} /><meshStandardMaterial color="#cfc8b6" roughness={.6} /></mesh>
    <mesh position={[0, 0, .008]}><sphereGeometry args={[.019, 20, 12]} /><meshStandardMaterial color="#d8d3c4" roughness={.45} metalness={.2} /></mesh>
    <mesh position={[0, 0, .026]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.007, .007, .006, 14]} />{BLACK}</mesh>
  </group>;
}

/** Click either fixture to cycle DOME WHITE: OFF → DIM → BRIGHT (needs DC power).
 * Shift-click steps back. */
function cycleDome(e: ThreeEvent<MouseEvent>) {
  e.stopPropagation();
  const s = useAircraftStore.getState();
  const next = (s.overhead.controls.domeWhite + (e.shiftKey ? 2 : 1)) % 3;
  operateControl(s, 'domeWhite', next);
  void playControlSound('toggle');
}
const domeHover = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = 'default'; },
};

function DomeLight() {
  const level = useDomeLevel();
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, .005]}><cylinderGeometry args={[.07, .075, .01, 32]} /><meshStandardMaterial color="#d6d0bf" roughness={.6} /></mesh>
    <mesh position={[0, 0, .0105]} name="CTRL_domeWhite" userData={{ controlId: 'domeWhite', controlType: 'toggle',
      title: `DOME ${DOME_LABELS[Math.round(level * 2)]}` }} onClick={cycleDome} {...domeHover}>
      <circleGeometry args={[.058, 32]} />
      <meshStandardMaterial color="#f2efe4" emissive="#fff7e0" emissiveIntensity={.15 + level * .85} roughness={.3} />
    </mesh>
    {/* Warm white into the deck. The source sits 0.3 m below the lens: right
        at the lens the inverse-square falloff burnt out the surrounding liner. */}
    {level > 0 && <pointLight position={[0, 0, .3]} intensity={level * 1.1} distance={2.6} decay={2} color="#fff2dc" />}
  </group>;
}

export function CockpitFurnishings() {
  const { scene } = useGLTF(PATH);
  const poses = useMemo(() => {
    const side = (s: 1 | -1) => ({
      oxygen: surfacePose(scene, [.6 * s, .82, -.74], [s, 0, 0]),
      crank: surfacePose(scene, [.6 * s, .92, -.40], [s, 0, 0]),
      efb: surfacePose(scene, [.5 * s, .90, .05], [s, 0, 0]),
      vents: [surfacePose(scene, [.5 * s, 1.35, -.40], [0, 1, 0]), surfacePose(scene, [.62 * s, 1.45, -.75], [0, 1, 0])],
      // Outboard of the overhead housing cheeks (x ±0.34), on the roof liner.
      dome: surfacePose(scene, [.48 * s, 1.5, -.95], [0, 1, 0]),
    });
    return { // Wheel (r 80 mm) clears the side-console shelf top at 0.725 m.
    tiller: surfacePose(scene, [.6, .82, -.28], [1, 0, 0]), captain: side(1), fo: side(-1) };
  }, [scene]);
  return <group name="COCKPIT_FURNISHINGS">
    <group name="NOSEWHEEL_TILLER"><Mounted pose={poses.tiller}><Tiller /></Mounted></group>
    {[poses.captain, poses.fo].map((p, i) => <group key={i} name={i ? 'FO_FURNISHINGS' : 'CAPTAIN_FURNISHINGS'}>
      <Mounted pose={p.oxygen}><OxygenMaskBox seat={i === 0 ? 0 : 1} /></Mounted>
      <Mounted pose={p.crank}><WindowCrank /></Mounted>
      <Mounted pose={p.efb}><EfbMount /></Mounted>
      {p.vents.map((v, k) => <Mounted key={k} pose={v}><EyeballVent /></Mounted>)}
      <Mounted pose={p.dome}><DomeLight /></Mounted>
    </group>)}
  </group>;
}
