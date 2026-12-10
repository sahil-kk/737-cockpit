import { describe, expect, it } from 'vitest';
import { MeshStandardMaterial } from 'three';
import { applyAmberLegend, applyBlackAnnunciatorFace } from './annunciatorAppearance';

describe('black-face amber annunciators', () => {
  it('lights the legend and border rather than filling the glass', () => {
    const face = new MeshStandardMaterial();
    const legend = new MeshStandardMaterial();
    const border = new MeshStandardMaterial();
    applyBlackAnnunciatorFace(face);
    applyAmberLegend(legend, true);
    applyAmberLegend(border, true, true);
    expect(face.color.getHexString()).toBe('080b0e');
    expect(face.emissiveIntensity).toBe(0);
    expect(legend.emissive.getHexString()).toBe('ffa000');
    expect(legend.emissiveIntensity).toBe(1);
    expect(legend.toneMapped).toBe(false);
    expect(border.emissiveIntensity).toBeLessThan(legend.emissiveIntensity);
  });
  it('extinguishes both legend and perimeter without changing the black face', () => {
    const legend = new MeshStandardMaterial();
    applyAmberLegend(legend, true);
    applyAmberLegend(legend, false);
    expect(legend.emissiveIntensity).toBe(0);
    expect(legend.emissive.getHexString()).toBe('000000');
  });
});
