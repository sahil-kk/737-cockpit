import { afterEach, expect, it, vi } from 'vitest';
import { AircraftAudio } from './aircraftAudio';
import { initialAircraftState } from '@/simulation/AircraftState';

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
function mockAudio() {
  const param=(value=0)=>({value,setTargetAtTime:vi.fn(function(this:{value:number},next:number){this.value=next;}),
    setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()});
  const nodes: ReturnType<typeof node>[]=[];
  function node(){return {connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),gain:param(),frequency:param(),Q:param(),pan:param(),
    threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),type:'',buffer:null,loop:false};}
  const create=()=>{const n=node();nodes.push(n);return n;};
  const ctx={state:'suspended',currentTime:0,sampleRate:8000,destination:{},
    resume:vi.fn(async()=>{ctx.state='running';}),close:vi.fn(async()=>{ctx.state='closed';}),
    createGain:vi.fn(create),createDynamicsCompressor:vi.fn(create),createStereoPanner:vi.fn(create),
    createOscillator:vi.fn(create),createBiquadFilter:vi.fn(create),createBufferSource:vi.fn(create),
    createBuffer:vi.fn(()=>({getChannelData:()=>new Float32Array(16000)}))};
  const construct=vi.fn(function(){return ctx;});vi.stubGlobal('AudioContext',construct);
  return {ctx,nodes,construct};
}
it('creates no audio until a gesture enables it and reuses one graph for repeated starts',async()=>{
  const {ctx,construct}=mockAudio(),audio=new AircraftAudio();
  expect(construct).not.toHaveBeenCalled();await audio.enable();await audio.enable();
  expect(construct).toHaveBeenCalledOnce();expect(ctx.createOscillator).toHaveBeenCalledTimes(9); // 3 turbine voices x2 + fire-bell partials and hammer
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(3);expect(ctx.resume).toHaveBeenCalledOnce();
  const s=structuredClone(initialAircraftState);
  for(let i=0;i<100;i++){s.electrical.apuPhase=i%2?'running':'off';audio.update(s,.1);}
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(3);audio.dispose();
});
it('mute, zero volume and hidden pages silence the master; restoration preserves selected volume',async()=>{
  const {ctx}=mockAudio(),audio=new AircraftAudio();await audio.enable();
  const master=ctx.createGain.mock.results[0].value;
  audio.setOptions(.4,false);expect(master.gain.value).toBe(.4);
  audio.setOptions(.4,true);expect(master.gain.value).toBe(0);
  audio.setOptions(0,false);expect(master.gain.value).toBe(0);
  audio.setOptions(.4,false);audio.setVisible(false);expect(master.gain.value).toBe(0);
  audio.setVisible(true);expect(master.gain.value).toBe(.4);audio.dispose();
});
it('stops all oscillators/loops, disconnects nodes and closes its context on disposal',async()=>{
  const {ctx,nodes}=mockAudio(),audio=new AircraftAudio();await audio.enable();audio.dispose();audio.dispose();
  expect(nodes.filter(n=>n.start.mock.calls.length)).toHaveLength(12);
  for(const n of nodes){expect(n.disconnect).toHaveBeenCalledOnce();if(n.start.mock.calls.length)expect(n.stop).toHaveBeenCalledOnce();}
  expect(ctx.close).toHaveBeenCalledOnce();expect(audio.running).toBe(false);
});
it('handles unavailable audio and rejected resume without breaking aircraft interactions',async()=>{
  const {ctx}=mockAudio(),audio=new AircraftAudio();vi.spyOn(console,'warn').mockImplementation(()=>{});
  ctx.resume.mockRejectedValueOnce(new Error('Blocked'));expect(await audio.enable()).toBe(false);
  expect(await audio.enable()).toBe(true);audio.dispose();
  vi.stubGlobal('AudioContext',vi.fn(function(){throw new Error('Unavailable');}));
  expect(await audio.enable()).toBe(false);
});
it('rings the synthesized fire bell only while a detected fire is unsilenced, and chimes once per incoming call',async()=>{
  const {ctx,nodes}=mockAudio(),audio=new AircraftAudio();await audio.enable();
  const bellOn=()=>nodes.some(n=>n.gain.setTargetAtTime.mock.calls.some(([value])=>value===.22));
  const s=structuredClone(initialAircraftState);s.electrical.batteryOn=true;
  audio.update(s,.1);expect(bellOn()).toBe(false);
  s.fireProtection.fire.engine1=true;audio.update(s,.1);expect(bellOn()).toBe(true);
  const oscillators=ctx.createOscillator.mock.calls.length;
  s.communications.cabinCallPending=true;audio.update(s,.1);audio.update(s,.1);
  expect(ctx.createOscillator.mock.calls.length).toBe(oscillators+2);audio.dispose();
});
