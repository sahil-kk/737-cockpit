import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { MCP_MODE_GROUPS, overheadOutputs } from '@/simulation/systems/overhead';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';

const state=()=>useAircraftStore.getState();
const select=(id:string,value:number)=>operateControl(state(),id,value);
// Instructor fast alignment with a correct present position keeps these legacy
// sequences short; latitude-dependent alignment is covered in irsRealTime.test.ts.
beforeEach(() => useAircraftStore.setState({ ...structuredClone(initialAircraftState), environment: { ...initialAircraftState.environment, irsFastAlign: true, irsEnteredPosition: { latitude: initialAircraftState.environment.latitude, longitude: initialAircraftState.environment.longitude } } }));
const eligible=()=>{
  select('GROUND_POWER',1);select('hydElec1',1);select('hydElec2',1);select('fuel1',1);select('fuel2',1);
  useAircraftStore.setState(s=>({overhead:{...s.overhead,n2:[60,60],irsElapsed:[60,60],controls:{...s.overhead.controls,irsLeft:2,irsRight:2}}}));
};

for(const group of MCP_MODE_GROUPS) it(`selects only one mutually exclusive mode in ${group.join('/')}`,()=>{
  eligible();select('autothrottle',1);
  for(const id of [...group,...group.toReversed()]) {
    select(id,1);state().tickSystems(.1);
    for(const peer of group)expect(state().overhead.controls[peer],`${id} vs ${peer}`).toBe(peer===id?1:0);
  }
});

it('keeps the lateral and vertical selections independent while preventing contradictions within either axis',()=>{
  eligible();select('hdgSel',1);select('levelChange',1);
  expect(state().overhead.controls).toMatchObject({hdgSel:1,levelChange:1});
  select('lnav',1);select('altHld',1);
  expect(state().overhead.controls).toMatchObject({lnav:1,hdgSel:0,altHld:1,levelChange:0});
});

it('clears CMD B and CWS selections on loss of their prerequisites just as CMD A does',()=>{
  for(const id of ['autopilot','cmdB','cwsA','cwsB']) {
    eligible();select(id,1);state().tickSystems(.1);expect(state().overhead.controls[id as 'cmdB']).toBe(1);
    select('GROUND_POWER',0);state().tickSystems(.1);expect(state().overhead.controls[id as 'cmdB']).toBe(0);
  }
});

it('disarms N1/SPEED with A/T and never fabricates SPD/THR guidance from the selections',()=>{
  eligible();select('flightDirectorFo',1);select('autothrottle',1);select('speed',1);state().tickSystems(.1);
  expect(overheadOutputs(state()).speed).toBe(true);
  expect(state().engineDisplay).toMatchObject({atMode:'ARM',fdMode:'FD',atActive:true});
  select('autothrottle',0);state().tickSystems(.1);
  expect(state().overhead.controls).toMatchObject({n1:0,speed:0});
  expect(state().engineDisplay.atMode).toBe('');
});

it('does not show stale CWS or CMD-channel text after source loss',()=>{
  eligible();select('cmdB',1);state().tickSystems(.1);expect(state().engineDisplay.apMode).toBe('CMD B');
  select('cwsA',1);state().tickSystems(.1);expect(state().engineDisplay.apMode).toBe('CWS A');
  select('GROUND_POWER',0);state().tickSystems(.1);expect(state().engineDisplay.apMode).toBe('');
});
