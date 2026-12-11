"use client";

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { AirportScenery } from './AirportScenery';
import { useAircraftStore } from '@/store/aircraftStore';
import { useTimeLighting } from './timeOfDay';

export type GraphicsQuality = 'high' | 'low';

/** Flight-deck floor height above the apron. Estimate for a 737-800 on its
 * gear (nose-door sill ~2.6 m); not a Boeing figure. */
export const DECK_HEIGHT_ABOVE_GROUND = 2.6;

/** Sun (moon at night) key light; direction and colour from the time of day. With shadows on, the roof and window frames shade the
 * interior and only the panes let direct sun in, as in the real flight deck. */
function Sun({ quality }: { quality: GraphicsQuality }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const sun = light.current; if (!sun) return;
    target.position.set(0, .9, -.4);
    sun.target = target;
    const cam = sun.shadow.camera;
    cam.left = -1.7; cam.right = 1.7; cam.top = 1.7; cam.bottom = -1.7; cam.near = .5; cam.far = 9;
    cam.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .015;
    sun.shadow.radius = 3;
  }, [target]);
  const lighting = useTimeLighting();
  const position = useMemo(() => lighting.sunDirection.clone().multiplyScalar(5).add(new THREE.Vector3(0, .9, -.4)), [lighting]);
  return <>
    <primitive object={target} />
    <directionalLight ref={light} position={position} intensity={lighting.sunIntensity[quality]}
      color={lighting.sunColor} castShadow={quality === 'high'} />
  </>;
}

/** Flags meshes for the shadow pass as models load. Glass and display
 * screens never cast; parts smaller than ~1 cm (legends, screws) are skipped
 * to keep the shadow pass cheap. */
function ShadowFlags({ quality }: { quality: GraphicsQuality }) {
  const { scene, gl } = useThree();
  const frame = useRef(0);
  useEffect(() => {
    // Three.js renderer/scene state is imperative, not React state.
    // eslint-disable-next-line react-hooks/immutability
    gl.shadowMap.enabled = quality === 'high';
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    // The flight deck is almost static: re-render the shadow map a few times a
    // second (moving levers catch up) instead of every frame.
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    scene.traverse(o => { if (o instanceof THREE.Mesh) delete o.userData.shadowFlagged; });
    scene.traverse(o => {
      const material = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (material) (Array.isArray(material) ? material : [material]).forEach(m => { m.needsUpdate = true; });
    });
  }, [quality, gl, scene]);
  // Re-render the shadow map only after something that casts shadows has
  // moved (switches, levers, yokes), at most ~6 times a second, plus a short
  // settle period for animations to finish. A full shadow pass every few
  // frames caused regular frame-time spikes on HIGH.
  const shadowsDirty = useRef(30);
  const lighting = useTimeLighting();
  useEffect(() => { shadowsDirty.current = 30; }, [lighting]);
  useEffect(() => useAircraftStore.subscribe((state, previous) => {
    if (state.overhead.controls !== previous.overhead.controls || state.flightControls !== previous.flightControls) shadowsDirty.current = 30;
  }), []);
  useFrame(({ gl: renderer }) => {
    if (quality === 'high' && shadowsDirty.current > 0 && frame.current % 10 === 0) {
      renderer.shadowMap.needsUpdate = true;
      shadowsDirty.current -= 10;
    }
    if (frame.current++ % 30) return;
    const world = new THREE.Vector3();
    scene.traverse(o => {
      if (!(o instanceof THREE.Mesh) || o.userData.shadowFlagged) return;
      o.userData.shadowFlagged = true;
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      const glass = materials.some(m => m.transparent && m.opacity < .5 || /glaz|glass/i.test(m.name));
      const screen = materials.some(m => m instanceof THREE.MeshBasicMaterial);
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.getWorldScale(world);
      const radius = (o.geometry.boundingSphere?.radius ?? 0) * Math.max(world.x, world.y, world.z);
      // Airport scenery sits outside the cockpit shadow frustum: never a caster.
      let outside = false;
      for (let n: THREE.Object3D | null = o; n; n = n.parent) if (n.name === 'OUTSIDE_WORLD') { outside = true; break; }
      o.castShadow = quality === 'high' && !glass && !screen && !outside && radius > .01;
      shadowsDirty.current = 30;
      o.receiveShadow = quality === 'high' && !glass;
    });
  });
  return null;
}

/** Concrete apron slabs with expansion joints, tyre marks and stains, drawn
 * once to a canvas (no downloaded textures). One tile = 10 m x 10 m. */
function apronTexture() {
  const size = 512, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#a9a69d'; c.fillRect(0, 0, size, size);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) {
    const shade = 150 + random() * 40;
    c.fillStyle = `rgba(${shade},${shade - 3},${shade - 10},.25)`;
    c.fillRect(random() * size, random() * size, 1 + random() * 3, 1 + random() * 3);
  }
  // Two 5 m slabs per tile, separated by dark sealed joints.
  c.strokeStyle = 'rgba(60,58,54,.75)'; c.lineWidth = 2;
  for (const p of [0, size / 2]) {
    c.beginPath(); c.moveTo(p, 0); c.lineTo(p, size); c.stroke();
    c.beginPath(); c.moveTo(0, p); c.lineTo(size, p); c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const g = c.createRadialGradient(random() * size, random() * size, 2, random() * size, random() * size, 60 + random() * 60);
    g.addColorStop(0, 'rgba(70,66,60,.18)'); g.addColorStop(1, 'rgba(70,66,60,0)');
    c.fillStyle = g; c.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Outside the windows: atmospheric sky, a concrete apron with the yellow
 * taxi centreline under the nose gear, grass beyond, and distance haze. */
function Outside() {
  const { scene } = useThree();
  const lighting = useTimeLighting();
  const apron = useMemo(() => {
    const t = apronTexture(); t.repeat.set(30, 30); return t;
  }, []);
  useEffect(() => {
    // Three.js renderer/scene state is imperative, not React state.
    // eslint-disable-next-line react-hooks/immutability
    scene.fog = new THREE.Fog(lighting.fog.color, lighting.fog.near, lighting.fog.far);
    scene.background = new THREE.Color(lighting.background);
    return () => { scene.fog = null; scene.background = null; };
  }, [scene, lighting]);
  useEffect(() => () => apron.dispose(), [apron]);
  const y = -DECK_HEIGHT_ABOVE_GROUND;
  return <group name="OUTSIDE_WORLD">
    {lighting.sky && <Sky distance={2800} sunPosition={lighting.sunDirection.toArray()} turbidity={lighting.sky.turbidity}
      rayleigh={lighting.sky.rayleigh} mieCoefficient={.004} mieDirectionalG={.8} />}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, -40]} receiveShadow>
      <planeGeometry args={[400, 300]} />
      <meshStandardMaterial map={apron} roughness={.95} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y - .02, 0]}>
      <circleGeometry args={[2700, 48]} />
      <meshStandardMaterial color="#6f7a4c" roughness={1} />
    </mesh>
    {/* Stand lead-in line (15 cm yellow, black borders) ending at the stop bar. */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + .01, -48]}>
      <planeGeometry args={[.45, 144]} /><meshStandardMaterial color="#1b1b1a" roughness={.9} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + .015, -48]}>
      <planeGeometry args={[.15, 144]} /><meshStandardMaterial color="#e2b21c" roughness={.7} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + .015, 24]}>
      <planeGeometry args={[3, .25]} /><meshStandardMaterial color="#e2b21c" roughness={.7} />
    </mesh>
    {/* Red stand-boundary lines between this gate and its neighbours. */}
    {[-21, 21].map(x => <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, y + .01, -10]}>
      <planeGeometry args={[.2, 76]} /><meshStandardMaterial color="#b8322a" roughness={.8} />
    </mesh>)}
    {/* Service road along the terminal face. */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + .008, 27]}>
      <planeGeometry args={[400, 5]} /><meshStandardMaterial color="#6f706d" roughness={.95} />
    </mesh>
    <AirportScenery ground={y} />
  </group>;
}

/** Integral panel lighting: after dark the engraved legends glow warm white,
 * scaled by the PANEL brightness knob, as the real backlit lightplates do. */
const LEGEND_MATERIAL = /legend|lettering/i;
const NOT_BACKLIT = /amber|screenprint|annunciator/i;
function PanelLighting() {
  const { scene } = useThree();
  const { darkness } = useTimeLighting();
  const brightness = useAircraftStore((s) => s.instruments.panelBrightness);
  const frame = useRef(0);
  const glow = darkness * (.25 + .75 * brightness / 100);
  useFrame(() => {
    if (frame.current++ % 30) return;
    scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!(m instanceof THREE.MeshStandardMaterial) || !LEGEND_MATERIAL.test(m.name) || NOT_BACKLIT.test(m.name)) continue;
        if (m.userData.dayEmissive === undefined) {
          m.userData.dayEmissive = m.emissive.getHex();
          m.userData.dayEmissiveIntensity = m.emissiveIntensity;
        }
        if (glow > .01) { m.emissive.set('#ffe4b8'); m.emissiveIntensity = Math.max(m.userData.dayEmissiveIntensity, glow * .9); }
        else { m.emissive.setHex(m.userData.dayEmissive); m.emissiveIntensity = m.userData.dayEmissiveIntensity; }
      }
    });
  });
  return null;
}

/** Ambient occlusion darkens the gaps between panels, knobs and bezels;
 * bloom gives lit annunciators and display text their glow. */
function Effects() {
  return <EffectComposer multisampling={2}>
    <N8AO aoRadius={.12} distanceFalloff={.6} intensity={2.4} quality="performance" halfRes />
    <Bloom mipmapBlur luminanceThreshold={.85} luminanceSmoothing={.15} intensity={.55} />
    <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
  </EffectComposer>;
}

export function CockpitGraphics({ quality }: { quality: GraphicsQuality }) {
  return <>
    <Sun quality={quality} />
    <PanelLighting />
    <ShadowFlags quality={quality} />
    <Outside />
    {quality === 'high' && <Effects />}
  </>;
}
