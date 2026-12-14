"use client";

import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from './controlBinding';
import { playControlSound } from './controlSound';
import { FONT } from './aftPanelKit';
import { FLAP_DETENTS } from '@/simulation/AircraftState';

/** Metres the deck and levers sit above the original datum (see build script). */
export const QUADRANT_LIFT = .06;
const PATH = '/models/throttle-quadrant.glb';

/** Authored deck profile (build_throttle_quadrant.py): height above the
 * quadrant datum at Blender Y (forward positive). */
const deckHeight = (y: number) => .018 - .040 * (y / .18) ** 2;

type QuadrantLegend = { text: string; x: number; y: number; size: number; align?: CanvasTextAlign; color?: string };
/** Printed legends in authored Blender coordinates (X = F/O side, Y = forward).
 * Real NG quadrants carry bold white engraving; these are drawn to canvas so
 * they read cleanly from the seats instead of thin 3D text. */
export const QUADRANT_LEGENDS: QuadrantLegend[] = [
  { text: 'SPEED BRAKE', x: -.112, y: .168, size: .0062 },
  ...([['DOWN', .095], ['ARMED', .068], ['FLIGHT\nDETENT', .004], ['UP', -.092]] as const)
    .map(([text, y]) => ({ text, x: -.128, y, size: .0052, align: 'right' as const })),
  { text: 'FLAP', x: .112, y: .168, size: .0068 },
  ...['UP', '1', '2', '5', '10', '15', '25', '30', '40']
    .map((text, i) => ({ text, x: .128, y: .10 - i * .024, size: .0068, align: 'left' as const })),
  ...[0, 5, 10, 15].map(v => ({ text: String(v), x: -.081, y: -.075 + v * .01, size: .005, align: 'right' as const })),
  { text: 'STAB\nTRIM', x: -.075, y: .095, size: .0045 },
  { text: 'IDLE', x: 0, y: -.112, size: .0068 },
  { text: 'CUTOFF', x: 0, y: -.157, size: .0064 },
  { text: 'ENG START LEVERS', x: 0, y: -.1025, size: .0038 },
  { text: 'STAB TRIM', x: .106, y: -.122, size: .0048 },
  { text: 'MAIN\nELECT', x: .090, y: -.134, size: .0034 },
  { text: 'AUTO\nPILOT', x: .122, y: -.134, size: .0034 },
  { text: 'NORMAL', x: .106, y: -.143, size: .0030 },
  { text: 'CUTOUT', x: .106, y: -.172, size: .0030 },
  { text: 'HORN\nCUTOUT', x: -.128, y: .174, size: .0038 },
];

/** One legend as a flat decal lying on the curved deck. The model space here
 * is glTF (x, z_up, -y) of the Blender authoring frame. */
function deckLegend({ text, x, y, size, align = 'center', color = '#f2f2ec' }: QuadrantLegend) {
  const lines = text.split('\n');
  const px = 64, canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = `600 ${px}px ${FONT}`;
  const width = Math.max(...lines.map(l => ctx.measureText(l).width)) + 12;
  canvas.width = Math.ceil(width); canvas.height = Math.ceil(px * 1.15 * lines.length + 8);
  ctx.font = `600 ${px}px ${FONT}`;
  ctx.fillStyle = color; ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const ax = align === 'left' ? 6 : align === 'right' ? canvas.width - 6 : canvas.width / 2;
  lines.forEach((line, i) => ctx.fillText(line, ax, 4 + px * 1.15 * (i + .5)));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const h = size * 1.15 * lines.length, w = h * canvas.width / canvas.height;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.name = `QUADRANT_LEGEND_${text.replace(/\W+/g, '_')}`;
  // Anchor the decal edge for left/right aligned text.
  const shift = align === 'left' ? w / 2 : align === 'right' ? -w / 2 : 0;
  const slope = -.08 * y / .0324; // d(deckHeight)/dy
  const up = new THREE.Vector3(0, slope, -1).normalize();      // text top points forward
  const normal = new THREE.Vector3(0, 1, slope).normalize();
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), up, normal));
  mesh.position.set(x + shift, deckHeight(y) + .0036, -y);
  mesh.raycast = () => {};
  return mesh;
}
function control(object: THREE.Object3D): THREE.Object3D | undefined {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (typeof o.userData.controlId === 'string') return o;
  }
}

export function ThrottleQuadrant() {
  const { scene } = useGLTF(PATH);
  const model = useMemo(() => {
    // Body colour is authored (Boeing blue-grey, matched to the ATA 737-800 photo).
    const clone = scene.clone(true);
    for (const legend of QUADRANT_LEGENDS) clone.add(deckLegend(legend));
    return clone;
  }, [scene]);
  const controls = useMemo(() => {
    const result: THREE.Object3D[] = [];
    model.traverse(o => { if (o.userData.controlId) result.push(o); });
    return result;
  }, [model]);
  useFrame((_, delta) => {
    const state = useAircraftStore.getState();
    const index = model.getObjectByName('STAB_TRIM_INDEX');
    if (index) {
      const z = .075 - state.overhead.controls.stabilizerTrim * .01;
      // Export maps Blender deck Y to runtime -Z.
      index.position.z = z;
      index.position.y = .018 - .040 * (z / .18) ** 2 + .005;
    }
    for (const o of controls) {
      const id = o.userData.controlId as string;
      if (o.userData.controlType === 'push') continue;
      const selection = controlValue(state, id);
      if (o.userData.controlType === 'trimWheel') {
        // Both wheels are mechanically linked to the same stabilizer-trim state.
        // eslint-disable-next-line react-hooks/immutability
        o.rotation.x = THREE.MathUtils.damp(o.rotation.x, (selection - 5) * Math.PI / 2, 14, delta);
        continue;
      }
      const value = id === 'flaps' ? FLAP_DETENTS.indexOf(selection as typeof FLAP_DETENTS[number]) : selection;
      // +X rotation tips a lever aft (toward the crew). Thrust levers: idle aft,
      // full thrust forward. Flap and speed-brake levers run the other way:
      // flaps UP / speed brake DOWN forward; ARMED just aft of DOWN; UP full aft.
      const target = id === 'speedBrake' ? [-.42, -.30, .42][value] ?? -.42
        : id === 'flaps' ? -.42 + .84 * value / o.userData.maximum
        : o.userData.controlType === 'reverser' ? -value * .75
        : id.startsWith('fuel') || id.startsWith('trim') ? (value ? -.27 : .27)
        : .42 - .84 * value / o.userData.maximum;
      // Three.js scene nodes are animated imperatively, not React state.
      o.rotation.x = THREE.MathUtils.damp(o.rotation.x, target, 14, delta);
    }
  });
  const click = (e: ThreeEvent<MouseEvent>) => {
    const o = control(e.object); if (!o) return;
    e.stopPropagation();
    const state = useAircraftStore.getState();
    const id = o.userData.controlId as string;
    const value = nextControlValue(state, id, controlValue(state, id), id.startsWith('throttle') ? 5 : 1, e.shiftKey);
    operateControl(state, id, value);
    void playControlSound(o.userData.controlType);
  };
  // Raised so the stab trim wheel axle is 437 mm above the floor (homebuilder sheet).
  // The quadrant stands as a raised arched hump above the aft pedestal, its
  // deck level with the trim wheel tops (reference): lifted 60 mm, with the
  // trim wheels and housing foot lowered in the model to stay put.
  return <group position={[0, .462 + QUADRANT_LIFT, -.3575]} rotation={[0, Math.PI, 0]}>
    <primitive object={model} onClick={click}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { if (control(e.object)) { e.stopPropagation(); document.body.style.cursor = 'pointer'; } }}
      onPointerOut={() => { document.body.style.cursor = 'default'; }} />
  </group>;
}
useGLTF.preload(PATH);
