import { beforeEach, describe, expect, it } from 'vitest';
import { useAircraftStore } from './aircraftStore';
import { initialAircraftState, FLAP_DETENTS } from '@/simulation/AircraftState';
import { operateControl, controlValue } from '@/cockpit/panels/controlBinding';
import { frontPanelData } from '@/cockpit/panels/frontPanelData';
import { irsAlignmentSeconds, overheadOutputs } from '@/simulation/systems/overhead';
import { transponderReadout } from '@/simulation/systems/transponder';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const reset = () => useAircraftStore.setState(structuredClone(initialAircraftState));
const advance = (seconds: number) => {
  for (let i=0; i<seconds*10; i++) { state().tickApu(.1); state().tickSystems(.1); }
};
beforeEach(reset);

describe('sequence fixes stay fixed in the normal regression suite',()=>{
  it('uses canonical audio and transponder selections through power loss/restoration',()=>{
    for (const powered of [false,true,false,true]) {
      select('GROUND_POWER',Number(powered));
      select('radioTransmit',1); select('speaker',1); select('xpdrMode',3);
      expect(overheadOutputs(state())).toMatchObject({radioTransmit:powered,speaker:powered,transponder:powered});
      expect(transponderReadout(state().transponder)).toBe('CODE 1200 MODE XPNDR');
    }
    select('radioTransmit',0); select('speaker',0); select('xpdrMode',1);
    expect(overheadOutputs(state())).toMatchObject({radioTransmit:false,speaker:false,transponder:false});
  });
  it('requires AC for CDU edits and retains the route through source transfers',()=>{
    select('BATTERY',1); state().pressFmcKey('ORIGIN','KJFK'); expect(state().fmc.origin).toBe('');
    select('GROUND_POWER',1); state().pressFmcKey('ORIGIN','KJFK');
    select('APU_START',2); advance(61); select('APU_GENERATOR',1); select('GROUND_POWER',0);
    state().pressFmcKey('DEST','KLAX'); expect(state().fmc.destination).toBe('KLAX');
    select('APU_START',0); state().pressFmcKey('ORIGIN','EGLL'); expect(state().fmc.origin).toBe('KJFK');
  });
  it('persistently isolates APU until fire reset, then requires a deliberate new START',()=>{
    select('BATTERY',1); select('APU_START',2); advance(61); select('APU_GENERATOR',1);
    select('fireOverride',1);select('fireApu',1);
    for(let i=0;i<3;i++) {
      select('APU_START',2); select('APU_GENERATOR',1); advance(9);
      expect(state().electrical).toMatchObject({apuPhase:'off',apuGeneratorOn:false});
      expect(overheadOutputs(state())).toMatchObject({ac:false,air1:false,air2:false});
    }
    select('fireApu',0); advance(9); expect(state().electrical.apuPhase).toBe('off');
    select('APU_START',2); advance(61); expect(state().electrical.apuPhase).toBe('running');
  });
  it('ignores invalid clocks without poisoning startup, engine or display state',()=>{
    select('BATTERY',1); select('APU_START',2); advance(1);
    const elapsed=state().electrical.apuStartElapsed;
    for(const delta of [NaN,Infinity,-Infinity,-1,0]) {
      state().tickApu(delta); state().tickSystems(delta);
      expect(state().electrical.apuStartElapsed).toBe(elapsed);
      expect(state().overhead.n2).toEqual([0,0]);
    }
    advance(60); expect(state().electrical.apuPhase).toBe('running');
  });
  it('does not fire-isolate a running APU for rejected or clamped-OFF handle inputs',()=>{
    select('BATTERY',1); select('APU_START',2); advance(61); select('APU_GENERATOR',1);
    for(const invalid of [NaN,Infinity,-Infinity,.5,-1]) {
      state().setOverhead('fireApu',invalid);
      expect(state().overhead.controls.fireApu).toBe(0);
      expect(state().electrical).toMatchObject({apuPhase:'running',apuGeneratorOn:true});
    }
  });
  it('repeated ON/OFF commands remain idempotent even from a retained UI snapshot',()=>{
    const old=state();
    for(const id of ['BATTERY','GROUND_POWER','BUS_TRANSFER','LEFT_FWD']) {
      operateControl(old,id,1); operateControl(old,id,1); expect(controlValue(state(),id)).toBe(1);
      operateControl(old,id,0); operateControl(old,id,0); expect(controlValue(state(),id)).toBe(0);
    }
    operateControl(old,'comSwap',1); operateControl(old,'comSwap',1);
    expect(state().overhead.controls.comActive).toBe(initialAircraftState.overhead.controls.comActive);
  });
  it('maps every flap label to its indexed detent and back into the front display',()=>{
    for(const [index,label] of FLAP_DETENTS.entries()) {
      select('flaps',label);
      expect(state().flightControls.flapIndex).toBe(index);
      expect(controlValue(state(),'flaps')).toBe(label);
      expect(frontPanelData(state()).flapSelection).toBe(label);
    }
    select('flaps',3); expect(controlValue(state(),'flaps')).toBe(40);
  });
  it('rejects non-finite commands at the common cockpit binding',()=>{
    const ids=['BATTERY','GROUND_POWER','LEFT_FWD','APU_START','throttle1','flaps','speedBrake',
      'gearLever','xpdr1','xpdrMode','brightness','pack1','selectedHeading','fireApu'];
    for(const id of ids) for(const invalid of [NaN,Infinity,-Infinity]) {
      const before=controlValue(state(),id); select(id,invalid);
      expect(controlValue(state(),id),id).toBe(before);
    }
  });
  it('validates direct action input as well as UI input',()=>{
    const s=state();
    for(const invalid of [NaN,Infinity,-Infinity]) {
      s.setThrottle(0,invalid); s.setPanelBrightness(invalid); s.setXpdrDigit(1,invalid);
      s.setFlapIndex(invalid); s.setOverhead('pack1',invalid);
    }
    s.setFlapIndex(9); s.setOverhead('pack1',.5); s.setXpdrDigit(2,1.5);
    // Runtime callers can bypass TypeScript's union types.
    s.setGearPosition(3 as 0); s.setSpeedBrakeIndex(4 as 0); s.setXpdrMode(6 as 0);
    expect(state().flightControls).toEqual(initialAircraftState.flightControls);
    expect(state().transponder).toEqual(initialAircraftState.transponder);
    expect(state().overhead.controls.pack1).toBe(0);
    expect(state().instruments.panelBrightness).toBe(initialAircraftState.instruments.panelBrightness);
    expect(state().engines.throttle).toEqual([0,0]);
    s.setThrottle(0,150); s.setThrottle(1,-10); expect(state().engines.throttle).toEqual([100,0]);
  });
  it('survives 100 complete APU startup, isolation and shutdown cycles',()=>{
    select('BATTERY',1);
    for(let cycle=0;cycle<100;cycle++) {
      // Each 61 s battery-powered start drains ~3% charge; recharge between cycles as ground power would.
      useAircraftStore.setState(s=>({electrical:{...s.electrical,batteryCharge:1}}));
      select('fireApu',0); select('APU_START',0); select('APU_START',2); advance(61);
      select('APU_GENERATOR',1); select('apuBleed',1);
      expect(overheadOutputs(state())).toMatchObject({ac:true,air1:true});
      if(cycle%2) { select('fireOverride',1);select('fireApu',1); } else select('APU_START',0);
      expect(state().electrical).toMatchObject({apuPhase:'off',apuGeneratorOn:false,apuStartElapsed:0});
      expect(overheadOutputs(state())).toMatchObject({ac:false,air1:false});
    }
  }, 20000); // 100 cycles of 61 s simulated starts: slow under machine load
  it('processes a large engine-start tick like repeated small ticks',()=>{
    select('BATTERY',1); select('APU_START',2); advance(61); select('APU_GENERATOR',1);
    select('apuBleed',1); select('start1',1); select('fuel1',1);
    state().tickSystems(50);
    const large=state().overhead.n2[0];
    expect(large).toBeCloseTo(60);
    reset(); select('BATTERY',1); select('APU_START',2); advance(61); select('APU_GENERATOR',1);
    select('apuBleed',1); select('start1',1); select('fuel1',1); advance(50);
    expect(state().overhead.n2[0]).toBeCloseTo(large);
  });
  it('does not keep FD/CMD/AT display indications alive after source loss',()=>{
    select('GROUND_POWER',1); select('flightDirector',1); advance(1);
    expect(state().engineDisplay.fdMode).toBe('FD');
    select('GROUND_POWER',0); advance(1);
    expect(state().engineDisplay).toMatchObject({fdMode:'',apMode:'',atMode:'',atActive:false});
  });
  it('holds GND while dry cranking, then independently returns each starter switch OFF at cutout',()=>{
    select('BATTERY',1); select('APU_START',2); advance(61); select('apuBleed',1); select('isolation',2);
    select('start1',1); select('start2',1); advance(21);
    expect(state().overhead.n2).toEqual([25,25]);
    expect(state().overhead.controls).toMatchObject({start1:1,start2:1});
    select('fuel1',1); advance(20);
    expect(state().overhead.controls.start1).toBe(1);
    advance(3); expect(state().overhead.controls).toMatchObject({start1:0,start2:1});
    select('fuel2',1); advance(26); expect(state().overhead.controls).toMatchObject({start1:0,start2:0});
    expect(state().overhead.n2).toEqual([60,60]);
    select('start1',2); advance(2); expect(state().overhead.controls.start1).toBe(2);
  });
});

function assertInvariants() {
  const s=state(), out=overheadOutputs(s);
  expect(s.electrical.busPowered).toBe(out.dc);
  expect(out.radioTransmit).toBe(out.dc && s.audio.radioTransmitOn);
  expect(out.speaker).toBe(out.dc && s.audio.speakerOn);
  expect(out.transponder).toBe(out.dc && s.transponder.mode>=2);
  expect(s.electrical.apuGeneratorOn && s.electrical.apuPhase!=='running').toBe(false);
  if(s.overhead.controls.fireApu) expect(s.electrical.apuPhase).toBe('off');
  for(const n of s.overhead.n2) { expect(Number.isFinite(n)).toBe(true); expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(100); }
  for(const t of s.overhead.irsElapsed) { expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThanOrEqual(irsAlignmentSeconds(s)); }
  for(const t of s.engines.throttle) { expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThanOrEqual(100); }
  expect(FLAP_DETENTS[s.flightControls.flapIndex]).toBeDefined();
  for(const kg of Object.values(s.fuel.tankKg)) {expect(Number.isFinite(kg)).toBe(true);expect(kg).toBeGreaterThanOrEqual(0);}
  expect(Object.values(s.fuel.tankKg).reduce((sum,kg)=>sum+kg,0)).toBeLessThanOrEqual(5000);
  expect(s.fuel.crossfeedPosition).toBeGreaterThanOrEqual(0);expect(s.fuel.crossfeedPosition).toBeLessThanOrEqual(1);
  for(const position of s.overhead.reverserPosition){expect(position).toBeGreaterThanOrEqual(0);expect(position).toBeLessThanOrEqual(1);}
  for(const destination of s.fireProtection.engineBottleDestination)expect([null,1,2]).toContain(destination);
  for(const [i,source] of out.transferSources.entries()) {
    if(source==='APU')expect(s.electrical).toMatchObject({apuPhase:'running',apuGeneratorOn:true,busTransferAuto:true});
    if(source==='GROUND')expect(s.electrical).toMatchObject({groundPowerOn:true,groundPowerAvailable:true,busTransferAuto:true});
    if(source==='GEN1'||source==='GEN2'){
      const index=source==='GEN1'?0:1;
      expect(s.electrical.engineGeneratorOn[index]).toBe(true);expect(s.electrical.engineGeneratorAvailable[index]).toBe(true);
      expect(s.electrical.engineDriveDisconnected[index]).toBe(false);
      if(!s.electrical.busTransferAuto)expect(index).toBe(i);
    }
  }
  for(const group of [['hdgSel','lnav'],['levelChange','vnav','altHld'],['autopilot','cmdB','cwsA','cwsB'],['n1','speed']] as const)
    expect(group.reduce((sum,id)=>sum+Number(Boolean(s.overhead.controls[id])),0)).toBeLessThanOrEqual(1);
}

describe('bounded recursive and deterministic sequence exploration',()=>{
  it('explores every depth-4 ordering of power, APU, generator and fire commands',()=>{
    const commands=[['BATTERY',0],['BATTERY',1],['GROUND_POWER',1],['APU_START',0],
      ['APU_START',2],['APU_GENERATOR',1],['fireApu',0],['fireApu',1]] as const;
    const keys=Object.keys(initialAircraftState) as (keyof typeof initialAircraftState)[];
    const visit=(depth:number)=>{
      if(!depth) return;
      const saved=structuredClone(Object.fromEntries(keys.map(k=>[k,state()[k]])));
      for(const [id,value] of commands) {
        useAircraftStore.setState(saved); select(id,value); advance(9); assertInvariants();
        visit(depth-1);
      }
    };
    visit(4); // 4,680 checked transitions, 4,096 leaf orderings.
  },30000);
  for(let seed=1;seed<=32;seed++) it(`replays 250 mixed commands, seed ${seed}`,()=>{
    let rng=seed;
    const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0; return rng/2**32;};
    const ids=['BATTERY','GROUND_POWER','APU_GENERATOR','fireApu','fire1','fire2','fuel1','fuel2',
      'apuBleed','bleed1','bleed2','hydElec1','hydElec2','radioTransmit','speaker','irsLeft','irsRight',
      'BUS_TRANSFER','GENERATOR_1','GENERATOR_2','crossfeed','hdgSel','lnav','vnav','altHld','levelChange',
      'reverse1','reverse2','trimMainCutout','trimAutopilotCutout','passengerOxygenGuard','passengerOxygen'];
    for(let step=0;step<250;step++) {
      const id=ids[Math.floor(random()*ids.length)]; select(id,random()>.5?1:0);
      if(step%7===0) select('APU_START',Math.floor(random()*3));
      if(step%11===0) select('start1',Math.floor(random()*4));
      if(step%13===0) select('xpdrMode',Math.floor(random()*6));
      if(step%17===0) select('throttle1',random()*140-20);
      advance(1); assertInvariants();
    }
  });
});
