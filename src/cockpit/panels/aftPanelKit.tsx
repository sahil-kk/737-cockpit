"use client";

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { panelFont } from '@/app/fonts';

/** Shared parts for the aft overhead modules (IRS, flight recorder, oxygen):
 * canvas-drawn DZUS faceplates in millimetres with 3D lights and controls on
 * top. Layouts follow published 737NG panel artwork; sizes are scaled from it
 * to the 146 mm DZUS module width. */

export const PX = 8; // canvas pixels per millimetre
export const FONT = panelFont.style.fontFamily;
/** Overhead slate grey (same tone as the forward overhead modules), the
 * lighter knob plate of the IRS mode selector, and engraved white lettering. */
export const PLATE = '#5d6265', PLATE_LIGHT = '#8e9294', INK = '#eceee9', DARK_INK = '#1c1f21';

export type Ctx = CanvasRenderingContext2D;

/** Legend text; `size` is the cap height in mm (real legends are about 2.5–3 mm). */
export function text(c: Ctx, s: string, x: number, y: number, size = 2.6,
  align: CanvasTextAlign = 'center', color = INK, weight = 500) {
  const px = size / .7; // Jost caps are ~70% of the em
  c.fillStyle = color; c.font = `${weight} ${px}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
  s.split('\n').forEach((line, i, all) => c.fillText(line, x, y + (i - (all.length - 1) / 2) * px * 1.12));
}

export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, color = INK, width = .45) {
  c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}

export function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = .4; c.stroke(); }
}

/** Slotted DZUS fastener (quarter-turn stud) or a Phillips screw. */
export function fastener(c: Ctx, x: number, y: number, r = 2.6) {
  const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .2, x, y, r);
  g.addColorStop(0, '#6b7073'); g.addColorStop(1, '#2a2d30');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#17191b'; c.lineWidth = .5; c.stroke();
  line(c, x - r * .7, y + r * .25, x + r * .7, y - r * .25, '#141618', .6);
}
export function screw(c: Ctx, x: number, y: number, r = 1.7) {
  c.fillStyle = '#3d4144'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#1a1c1e'; c.lineWidth = .35; c.stroke();
  line(c, x - r * .6, y, x + r * .6, y, '#151719', .4); line(c, x, y - r * .6, x, y + r * .6, '#151719', .4);
}

/** Plain module face: slate plate, edge shading and four corner DZUS fasteners. */
export function plate(c: Ctx, w: number, h: number, fill = PLATE) {
  c.fillStyle = fill; c.fillRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .6; c.strokeRect(.3, .3, w - .6, h - .6);
  for (const [x, y] of [[4.5, 4.5], [w - 4.5, 4.5], [4.5, h - 4.5], [w - 4.5, h - 4.5]]) fastener(c, x, y);
}

/** Dial legends around a rotary: a short tick at each detent and its word beyond. */
export function detents(c: Ctx, x: number, y: number, r: number, entries: [string, number][], size = 2.5, color = DARK_INK) {
  for (const [label, deg] of entries) {
    const a = THREE.MathUtils.degToRad(deg);
    line(c, x + Math.sin(a) * r, y - Math.cos(a) * r, x + Math.sin(a) * (r + 2), y - Math.cos(a) * (r + 2), color, .5);
    text(c, label, x + Math.sin(a) * (r + 4.8 + label.length * .55), y - Math.cos(a) * (r + 4.6), size, 'center', color);
  }
}

/** Draw a face and flag its texture for upload (Three.js textures are
 * imperative GPU resources, not React state). */
function paintFace(face: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture },
  draw: (c: Ctx, w: number, h: number) => void, w: number, h: number) {
  const c = face.canvas.getContext('2d');
  if (!c) return;
  c.setTransform(PX, 0, 0, PX, 0, 0);
  draw(c, w, h);
  face.texture.needsUpdate = true;
}

/** A module face drawn on a canvas. Position and size in tray millimetres
 * (tray centre origin, +y up); children use the face's own millimetres with
 * +x right and +y down from its top-left corner, +z out of the panel. */
export function Faceplate({ name, x, y, w, h, draw, children }: {
  name: string; x: number; y: number; w: number; h: number;
  draw: (c: Ctx, w: number, h: number) => void; children?: ReactNode;
}) {
  const face = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * PX); canvas.height = Math.round(h * PX);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    return { canvas, texture };
  }, [w, h]);
  useEffect(() => () => face.texture.dispose(), [face]);
  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; });
  useEffect(() => {
    let cancelled = false;
    const paint = () => { if (!cancelled) paintFace(face, drawRef.current, w, h); };
    paint();
    // Repaint once the panel font has arrived (first paint may use the fallback).
    void document.fonts.load(`500 20px ${FONT}`).then(paint, () => undefined);
    return () => { cancelled = true; };
  }, [face, w, h]);
  return <group name={name} position={[x / 1000, y / 1000, 0]}>
    <mesh position={[0, 0, .002]}><boxGeometry args={[w / 1000 - .0008, h / 1000 - .0008, .004]} />
      <meshStandardMaterial color="#2c3033" roughness={.8} /></mesh>
    <mesh position={[0, 0, .00405]}><planeGeometry args={[w / 1000 - .0008, h / 1000 - .0008]} />
      <meshStandardMaterial map={face.texture} roughness={.74} metalness={.05} /></mesh>
    <group position={[-w / 2000, h / 2000, .0041]} scale={[.001, -.001, .001]}>{children}</group>
  </group>;
}

export const LIGHT_COLORS = { amber: '#ffa31a', white: '#f4f1e8', blue: '#58b4ff', green: '#5dff7a' } as const;
export type LightColor = keyof typeof LIGHT_COLORS;
/** Dark lamp glass: the legend stays faintly readable, as on the aircraft. */
export const UNLIT_TINT = '#857d72';

function paintLamp(canvas: HTMLCanvasElement, w: number, h: number, label: string) {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(PX * 2, 0, 0, PX * 2, 0, 0);
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#fff'; c.lineWidth = .45; c.strokeRect(1.1, 1.1, w - 2.2, h - 2.2);
  const lines = label.split('\n');
  const size = Math.min(h * (lines.length > 1 ? .26 : .36), (w - 4) / (Math.max(...lines.map(l => l.length)) * .62));
  text(c, label, w / 2, h / 2 + .2, size, 'center', '#fff', 600);
}

function repaintLamp(texture: THREE.CanvasTexture, w: number, h: number, label: string) {
  paintLamp(texture.image as HTMLCanvasElement, w, h, label);
  texture.needsUpdate = true;
}

/** Press-to-test style annunciator: black glass with its legend, which glows
 * in its colour when lit and is faintly visible when dark. Face millimetres. */
export function Lamp({ at, size, label, color, on, name, materialName }: {
  at: [number, number]; size: [number, number]; label: string; color: LightColor; on: boolean;
  name?: string; materialName?: string;
}) {
  const [w, h] = size;
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * PX * 2); canvas.height = Math.round(h * PX * 2);
    paintLamp(canvas, w, h, label);
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
    // Lamps sit inside the face's y-down group, so the canvas must not be flipped again.
    t.flipY = false;
    return t;
  }, [w, h, label]);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    // Repaint with the panel font once it has loaded.
    void document.fonts.load(`600 20px ${FONT}`).then(() => repaintLamp(texture, w, h, label), () => undefined);
  }, [texture, w, h, label]);
  const lit = LIGHT_COLORS[color];
  return <group position={[at[0], at[1], 0]}>
    <mesh position={[0, 0, 1]}><boxGeometry args={[w + 1.6, h + 1.6, 2]} /><meshStandardMaterial color="#141618" roughness={.5} /></mesh>
    <mesh name={name} position={[0, 0, 2.05]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial name={materialName} map={texture} emissiveMap={texture}
        color={on ? lit : UNLIT_TINT} emissive={on ? lit : '#000000'} emissiveIntensity={on ? 1.5 : 0}
        roughness={.25} toneMapped={!on} />
    </mesh>
  </group>;
}

export const hover = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = 'default'; },
};

/** Boeing ivory pointer knob (face mm): round skirt with a raised bar and a
 * white index line. Rotation is applied by the caller's group. */
export function IvoryKnob({ radius = 7.5, gripName }: { radius?: number; gripName?: string }) {
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 3]}><cylinderGeometry args={[radius, radius * 1.04, 6, 40]} />
      <meshStandardMaterial color="#c9c7bc" roughness={.42} /></mesh>
    <mesh name={gripName} position={[0, -radius * .15, 8]}><boxGeometry args={[radius * .62, radius * 1.9, 5]} />
      <meshStandardMaterial color="#d6d4c9" roughness={.4} /></mesh>
    <mesh position={[0, -radius * .55, 10.55]}><boxGeometry args={[.9, radius * .9, .2]} /><meshBasicMaterial color="#1a1a1a" /></mesh>
  </group>;
}

/** Small black toggle lever on a satin ferrule (face mm). `up` tilts it toward −y. */
export function ToggleLever({ up }: { up: boolean }) {
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 1.5]}><cylinderGeometry args={[4.2, 4.4, 3, 28]} />
      <meshStandardMaterial color="#8f9497" metalness={.6} roughness={.35} /></mesh>
    <group position={[0, 0, 3]} rotation={[up ? .5 : -.5, 0, 0]}>
      <mesh position={[0, 0, 6]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.1, 1.5, 12, 16]} />
        <meshStandardMaterial color="#b9bdbf" metalness={.7} roughness={.3} /></mesh>
      <mesh position={[0, 0, 12.5]}><sphereGeometry args={[2.2, 18, 12]} />
        <meshStandardMaterial color="#d9d7cc" roughness={.35} /></mesh>
    </group>
  </group>;
}
