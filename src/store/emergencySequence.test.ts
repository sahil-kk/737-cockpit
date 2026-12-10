import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { operateControl } from '@/cockpit/panels/controlBinding';

const state=()=>useAircraftStore.getState();
const select=(id:string,value:number)=>operateControl(state(),id,value);
beforeEach(()=>useAircraftStore.setState(structuredClone(initialAircraftState)));

it('requires a pulled handle and DC before a squib can discharge',()=>{
  state().dischargeFireBottle('engine1',0);
  expect(state().fireProtection.engineBottleDestination).toEqual([null,null]);
  select('fireOverride',1);select('fire1',1);state().dischargeFireBottle('engine1',0);
  expect(state().fireProtection.engineBottleDestination).toEqual([null,null]);
  select('BATTERY',1);state().dischargeFireBottle('engine1',0);
  expect(state().fireProtection.engineBottleDestination).toEqual([1,null]);
});

it('engine bottles are shared, finite and cannot refill by resetting a handle or cycling power',()=>{
  select('BATTERY',1);select('fireOverride',1);select('fire1',1);select('fireOverride',1);select('fire2',1);
  state().dischargeFireBottle('engine1',0);state().dischargeFireBottle('engine2',0);
  expect(state().fireProtection.engineBottleDestination).toEqual([1,null]);
  state().dischargeFireBottle('engine2',1);
  select('fire1',0);select('fire2',0);select('BATTERY',0);select('BATTERY',1);
  expect(state().fireProtection.engineBottleDestination).toEqual([1,2]);
});

it('APU has its own bottle; discharge does not spend an engine bottle or reset APU isolation',()=>{
  select('BATTERY',1);select('fireOverride',1);select('fireApu',1);state().dischargeFireBottle('apu',1);
  expect(state().fireProtection).toMatchObject({apuBottleDischarged:true,engineBottleDestination:[null,null]});
  state().setApuSwitch(true);expect(state().electrical.apuPhase).toBe('off');
});

it('manual passenger release requires opening the guard and DC, and masks cannot be restowed by selecting NORMAL',()=>{
  select('BATTERY',1);select('passengerOxygen',1);
  expect(state().overhead.controls.passengerOxygen).toBe(0);
  select('passengerOxygenGuard',1);select('passengerOxygen',1);
  expect(overheadOutputs(state()).passengerOxygen).toBe(true);
  select('passengerOxygen',0);select('passengerOxygenGuard',0);select('BATTERY',0);
  expect(state().oxygen.passengerMasksDeployed).toBe(true);
});

it('selected manual release without DC releases only when power becomes available',()=>{
  select('passengerOxygenGuard',1);select('passengerOxygen',1);state().tickSystems(1);
  expect(state().oxygen.passengerMasksDeployed).toBe(false);
  select('GROUND_POWER',1);state().tickSystems(.1);expect(state().oxygen.passengerMasksDeployed).toBe(true);
});

it('automatic altitude release bypasses the closed manual guard and remains latched at lower altitude',()=>{
  select('GROUND_POWER',1);
  useAircraftStore.setState(s=>({overhead:{...s.overhead,cabinAltitudeFt:14000}}));
  state().tickSystems(.1);expect(state().oxygen.passengerMasksDeployed).toBe(true);
  expect(state().overhead.controls.passengerOxygenGuard).toBe(0);
  useAircraftStore.setState(s=>({overhead:{...s.overhead,cabinAltitudeFt:0}}));
  state().tickSystems(1);expect(state().oxygen.passengerMasksDeployed).toBe(true);
});
