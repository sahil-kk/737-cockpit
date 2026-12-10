import type { MeshStandardMaterial } from 'three';

export function applyAmberLegend(material: MeshStandardMaterial, active: boolean, border = false) {
  // Keep amber saturated: filmic tone mapping washed bright stencil emission
  // toward pale yellow. This is a signal legend, not a lit brown glass field.
  material.color.set(active ? '#171009' : '#30220e');
  material.emissive.set(active ? border ? '#b45604' : '#ffa000' : '#000000');
  material.emissiveIntensity = active ? border ? .9 : 1 : 0;
  material.toneMapped = false;
}

export function applyBlackAnnunciatorFace(material: MeshStandardMaterial) {
  material.color.set('#080b0e');
  material.emissive.set('#000000');
  material.emissiveIntensity = 0;
}
