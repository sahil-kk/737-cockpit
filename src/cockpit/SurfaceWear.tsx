"use client";

import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

/** Wear and surface grain for the flat procedural materials, done in the
 * shader from world-space noise so it needs no UVs (many shell and seat parts
 * have none). Every value here is chosen by eye.
 *
 * - grain: fine pattern (fabric weave, non-slip floor, rubber), cycles per metre
 * - smudge: broad patches (handling marks, uneven paint sheen), cycles per metre
 * - rough / tone: how far roughness and brightness vary */
interface Wear { grain: number; smudge: number; rough: number; tone: number }

const WEAR_RULES: [RegExp, Wear][] = [
  [/upholstery/i, { grain: 300, smudge: 9, rough: .22, tone: .14 }],
  [/armrest rubber|black rubber|hand grips|key rubber/i, { grain: 420, smudge: 14, rough: .3, tone: .1 }],
  [/nonslip floor/i, { grain: 260, smudge: 3, rough: .25, tone: .18 }],
  [/harness/i, { grain: 350, smudge: 10, rough: .15, tone: .12 }],
  [/liner/i, { grain: 160, smudge: 4, rough: .12, tone: .06 }],
  [/paint|slate grey|weathered charcoal|graphite|shroud|cast grey|light grey grips|CDU charcoal|MAT_PANEL|bezel charcoal|glareshield/i,
    { grain: 220, smudge: 6, rough: .16, tone: .07 }],
];

const NOISE = /* glsl */`
varying vec3 vWearPos;
uniform vec4 uWear;
float wearHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wearNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(wearHash(i), wearHash(i + vec3(1,0,0)), f.x), mix(wearHash(i + vec3(0,1,0)), wearHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wearHash(i + vec3(0,0,1)), wearHash(i + vec3(1,0,1)), f.x), mix(wearHash(i + vec3(0,1,1)), wearHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float wearSmudge(vec3 p) { return wearNoise(p) * .6 + wearNoise(p * 2.7 + 11.) * .4; }
`;

function applyWear(material: THREE.MeshStandardMaterial, wear: Wear) {
  material.userData.surfaceWear = true;
  material.customProgramCacheKey = () => 'surface-wear';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWear = { value: new THREE.Vector4(wear.grain, wear.smudge, wear.rough, wear.tone) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWearPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWearPos = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float wearGrain = wearNoise(vWearPos * uWear.x);
        float wearPatch = wearSmudge(vWearPos * uWear.y);
        // Multiplicative for light paint, plus a small additive part so
        // near-black upholstery and rubber show mottling too.
        float wearShade = (wearPatch - .5) * 1.4 + (wearGrain - .5) * .6;
        diffuseColor.rgb = max(diffuseColor.rgb * (1. + uWear.w * wearShade) + uWear.w * .06 * wearShade, 0.);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + uWear.z * ((wearGrain - .5) * .8 - (wearPatch - .5) * 1.2), .04, 1.);`);
  };
  material.needsUpdate = true;
}

/** Mount inside the models' Suspense boundary, before the shader warm-up:
 * it patches materials in a layout effect, so the warm-up compiles the
 * patched shaders and nothing recompiles once the cockpit is shown. */
export function SurfaceWear() {
  const { scene } = useThree();
  useLayoutEffect(() => {
    scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.surfaceWear || m.transparent) continue;
        const rule = WEAR_RULES.find(([pattern]) => pattern.test(m.name));
        if (rule) applyWear(m, rule[1]);
      }
    });
  }, [scene]);
  return null;
}
