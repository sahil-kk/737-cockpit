import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import dimensions from './homebuilder-dimensions.json';
import installation from './cockpit-installation.json';
import { FRONT_POSITION, FRONT_SCALE } from './homebuilderPlacement';

const data=readFileSync('public/models/cockpit-shell.glb');
const length=data.readUInt32LE(12);
const gltf=JSON.parse(data.toString('utf8',20,20+length));
const binary=20+length+8;
type Node={ name:string; mesh?:number; translation?:number[]; extras?:Record<string,unknown> };
const nodes=gltf.nodes as Node[];
function bounds(name:string) {
  const node=nodes.find(n=>n.name===name)!;
  const accessor=gltf.accessors[gltf.meshes[node.mesh!].primitives[0].attributes.POSITION];
  const view=gltf.bufferViews[accessor.bufferView];
  const points=Array.from({length:accessor.count},(_,i)=>Array.from({length:3},(_,j)=>
    data.readFloatLE(binary+(view.byteOffset ?? 0)+(accessor.byteOffset ?? 0)+i*(view.byteStride ?? 12)+j*4)));
  return { node, points, size:[0,1,2].map(axis=>Math.max(...points.map(p=>p[axis]))-Math.min(...points.map(p=>p[axis]))) };
}
describe('homebuilder airframe measured geometry',()=>{
  it('uses one floor datum, full 2450mm width and a raised 70mm rudder floor',()=>{
    expect(bounds('Cabin floor').size[0]).toBeCloseTo(2.45,5);
    for (const side of ['Captain','FirstOfficer']) {
      const b=bounds(`${side} rudder floor`);
      expect(b.size[1]).toBeCloseTo(.07,5);
      expect(b.node.translation![1]+b.size[1]/2).toBeCloseTo(.07,5);
    }
  });
  it('places the actual bulkheads and full-size door at the PDF datums',()=>{
    for (const side of ['Captain','FirstOfficer']) {
      expect(bounds(`${side} rear circuit breaker bulkhead`).node.translation![2]).toBeCloseTo(-1.325,5);
    }
    const door=bounds('Rear door inner panel');
    expect(door.size[0]).toBeCloseTo(.56,5);
    expect(door.size[1]).toBeCloseTo(1.89,5);
    expect(door.node.translation![2]).toBeCloseTo(-(1.325+.63),5);
  });
  it('matches all six measured glass-to-glass spans, not an arbitrary cabin taper',()=>{
    for (const [i,s] of dimensions.windowStations.entries()) {
      const panes=nodes.filter(n=>n.extras?.windowNumber===i+1);
      const corners=panes.map(n=>n.extras!.apertureCorners as number[][]);
      expect(Math.abs(corners[0][1][0]-corners[1][1][0])).toBeCloseTo(s.topGlassSpan,5);
      expect(Math.abs(corners[0][2][0]-corners[1][2][0])).toBeCloseTo(s.bottomGlassSpan,5);
      // Also read actual exported mesh position bounds, not just descriptive extras.
      for (const pane of panes) {
        const b=bounds(pane.name);
        const c=pane.extras!.apertureCorners as number[][];
        expect(b.size[0]).toBeCloseTo(Math.max(...c.map(p=>p[0]))-Math.min(...c.map(p=>p[0])),5);
      }
    }
  });
  it('fits the legacy MIP display datum and width into the new physical frame',()=>{
    expect(1950*.00046*FRONT_SCALE).toBeCloseTo(1.515,5);
    expect((1.32-577.5*.00046)*FRONT_SCALE+FRONT_POSITION[1]).toBeCloseTo(.63,5);
    expect(.902*FRONT_SCALE+FRONT_POSITION[2]).toBeCloseTo(0,5);
  });
  it('builds window-post faces at both the red clear spans and blue glass spans',()=>{
    const top=[1.28,1.5,1.6], bottom=[.98,1.03,1.1];
    for (const [i,s] of dimensions.windowStations.entries()) {
      const post=bounds(`Captain window post ${i+1}`);
      for (const [height,inner,outer] of [[top[i],s.topPostSpan,s.topGlassSpan],[bottom[i],s.bottomPostSpan,s.bottomGlassSpan]]) {
        const points=post.points.filter(p=>Math.abs(p[1]-height)<.00001);
        expect(Math.min(...points.map(p=>p[0]))*2).toBeCloseTo(inner,5);
        expect(Math.max(...points.map(p=>p[0]))*2).toBeCloseTo(outer,5);
      }
    }
  });
  it('builds the pictured black U-cushion seats, hardware, brown webbing and rear pockets',()=>{
    for (const side of ['Captain','FirstOfficer']) {
      for (const part of ['seat tapered lifting base','seat exposed notch tray','seat recline pivot',
        'seat red rear pocket','seat rear mechanism shroud','seat headrest retaining band','seat shoulder buckle']) {
        expect(nodes.some(n=>n.name.startsWith(`${side} ${part}`)),part).toBe(true);
      }
      const cushion=nodes.find(n=>n.name===`${side} seat cushion`)!;
      expect((cushion.extras?.cushionOutlineMetres as number[][]).filter(p=>Math.abs(p[0])<.11)).toHaveLength(6);
      expect(nodes.some(n=>n.name===`${side} seat reference seat`)).toBe(false);
      const root=nodes.find(n=>n.name===`${side} reference seat`)!;
      expect(root.translation![0]).toBeCloseTo((side==='Captain' ? 1 : -1)*.51,5);
      expect(root.extras?.dimensionStatus).toContain('no calibrated');
    }
    expect(gltf.materials.some((m:{name:string})=>m.name.includes('sheepskin'))).toBe(false);
  });
  it('bakes the upholstered radii into runtime geometry, not only Blender preview modifiers',()=>{
    for (const name of ['Captain seat cushion','Captain seat black back upholstery']) {
      const node=nodes.find(n=>n.name===name)!;
      const accessor=gltf.accessors[gltf.meshes[node.mesh!].primitives[0].attributes.POSITION];
      expect(accessor.count,name).toBeGreaterThan(100);
    }
  });
  it('keeps the overhead carrier aligned with the pilot-access forward relocation',()=>{
    const carrier=bounds('Overhead console upper carrier');
    const forward=dimensions.forwardOverhead.forwardSetback-installation.forwardOverheadForwardShift;
    expect(Math.max(...carrier.points.map(p=>p[2]))).toBeCloseTo(-forward,5);
    expect(carrier.size[0]).toBeCloseTo(dimensions.forwardOverhead.width,5);
  });
});
