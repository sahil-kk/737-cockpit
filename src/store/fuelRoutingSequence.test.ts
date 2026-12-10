import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { engineFeedTank, engineFuelFlowPph, fuelPumpHasPressure } from '@/simulation/systems/fuel';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';
import { engineIndications } from '@/simulation/systems/instruments';

const state=()=>useAircraftStore.getState();
const select=(id:string,value:number)=>operateControl(state(),id,value);
const advance=(seconds:number)=>{for(let i=0;i<seconds*10;i++){state().tickApu(.1);state().tickSystems(.1);}};
beforeEach(()=>useAircraftStore.setState(structuredClone(initialAircraftState)));
const tanks=(LEFT:number,RIGHT:number,CENTER=0)=>useAircraftStore.setState(s=>({fuel:{...s.fuel,tankKg:{LEFT,RIGHT,CENTER}}}));
const running=()=>{
  select('BATTERY',1);select('GROUND_POWER',1);select('fuel1',1);select('fuel2',1);
  // Isolate routing/consumption from starter timing, covered by enginePowerSequence.
  useAircraftStore.setState(s=>({overhead:{...s.overhead,n2:[60,60]}}));
};

it('suction-feeds each main tank independently when boost pumps are OFF',()=>{
  running();expect(engineFeedTank(state(),0)).toBe('LEFT');expect(engineFeedTank(state(),1)).toBe('RIGHT');
  tanks(0,100);expect(engineFeedTank(state(),0)).toBeNull();expect(engineFeedTank(state(),1)).toBe('RIGHT');
});

it('uses centre boost fuel before main fuel, then automatically falls back when centre depletes',()=>{
  running();tanks(100,100,.01);select('CENTER_FWD',1);select('CENTER_AFT',1);
  expect(engineFeedTank(state(),0)).toBe('CENTER');expect(engineFeedTank(state(),1)).toBe('CENTER');
  advance(2);
  expect(state().fuel.tankKg.CENTER).toBe(0);
  expect(state().fuel.tankKg.LEFT).toBeLessThan(100);expect(state().fuel.tankKg.RIGHT).toBeLessThan(100);
  expect(state().overhead.n2).toEqual([60,60]);
  expect(fuelPumpHasPressure(state(),'CENTER_FWD')).toBe(false);
});

it('crossfeed needs a powered open valve and a pressurised remote supply, not just fuel in the other tank',()=>{
  running();tanks(0,100);select('crossfeed',1);advance(2);
  expect(state().fuel.crossfeedPosition).toBe(1);
  expect(engineFeedTank(state(),0)).toBeNull();
  select('RIGHT_FWD',1);expect(engineFeedTank(state(),0)).toBe('RIGHT');
  const before=state().fuel.tankKg.RIGHT;advance(5);
  expect(state().fuel.tankKg.RIGHT).toBeLessThan(before);
  select('crossfeed',0);advance(2);expect(engineFeedTank(state(),0)).toBeNull();
});

it('a motor-operated valve retains its position without DC and moves to the selected position after restoration',()=>{
  select('crossfeed',1);advance(2);expect(state().fuel.crossfeedPosition).toBe(0);
  select('BATTERY',1);advance(2);expect(state().fuel.crossfeedPosition).toBe(1);
  select('BATTERY',0);select('crossfeed',0);advance(2);expect(state().fuel.crossfeedPosition).toBe(1);
  select('BATTERY',1);advance(2);expect(state().fuel.crossfeedPosition).toBe(0);
});

it('consumes kg consistently with the displayed pounds/hour and stops at fuel cutoff',()=>{
  running();select('throttle1',50);select('fuel2',0);
  const before=state().fuel.tankKg.LEFT;
  expect(engineIndications(state())[0].ff).toBe(engineFuelFlowPph(50));
  advance(60);
  expect(before-state().fuel.tankKg.LEFT).toBeCloseTo(engineFuelFlowPph(50)*.45359237/60,6);
  select('fuel1',0);const after=state().fuel.tankKg.LEFT;advance(60);
  expect(state().fuel.tankKg.LEFT).toBe(after);expect(state().fuel.tankKg.RIGHT).toBe(2500);
});

it('shared depleted tanks never go negative; total starvation winds both engines down',()=>{
  running();tanks(0,.00001);select('RIGHT_FWD',1);select('crossfeed',1);advance(50);
  expect(state().fuel.tankKg).toEqual({LEFT:0,RIGHT:0,CENTER:0});
  expect(state().overhead.n2).toEqual([0,0]);
  expect(engineIndications(state()).map(e=>e.ff)).toEqual([0,0]);
});

it('fire isolation stops consumption on the isolated side while the other engine continues',()=>{
  running();select('fireOverride',1);select('fire1',1);
  const before=structuredClone(state().fuel.tankKg);advance(30);
  expect(state().fuel.tankKg.LEFT).toBe(before.LEFT);expect(state().fuel.tankKg.RIGHT).toBeLessThan(before.RIGHT);
});

it('pump indications follow their own transfer bus during isolation, not any AC source',()=>{
  running();select('GENERATOR_1',1);select('GROUND_POWER',0);select('BUS_TRANSFER',0);
  select('LEFT_FWD',1);select('LEFT_AFT',1);
  expect(fuelPumpHasPressure(state(),'LEFT_FWD')).toBe(true);
  expect(fuelPumpHasPressure(state(),'LEFT_AFT')).toBe(false);
});

it('a large systems advance handles centre exhaustion and fallback like small steps',()=>{
  running();tanks(100,100,.05);select('CENTER_FWD',1);select('CENTER_AFT',1);
  const saved=structuredClone({fuel:state().fuel,overhead:state().overhead,electrical:state().electrical});
  state().tickSystems(30);const large=structuredClone(state().fuel);
  useAircraftStore.setState(saved);advance(30);
  for(const tank of ['LEFT','RIGHT','CENTER'] as const)expect(state().fuel.tankKg[tank]).toBeCloseTo(large.tankKg[tank],7);
});
