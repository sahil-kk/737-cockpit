import { beforeEach, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { electricalPower, standbyBusPowered } from '@/simulation/systems/electrical';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { useAircraftStore } from './aircraftStore';
import { operateControl } from '@/cockpit/panels/controlBinding';
import { electricalMeterValues } from '@/cockpit/panels/electricalMeter';
import { frontPanelData } from '@/cockpit/panels/frontPanelData';

const state=()=>useAircraftStore.getState();
const select=(id:string,value:number)=>operateControl(state(),id,value);
const advance=(seconds:number)=>{for(let i=0;i<seconds*10;i++){state().tickApu(.1);state().tickSystems(.1);}};
const power=()=>electricalPower(state().electrical);
beforeEach(()=>useAircraftStore.setState(structuredClone(initialAircraftState)));
const start=()=>{
  select('BATTERY',1);select('STANDBY_POWER',2);select('APU_START',2);advance(61);select('APU_GENERATOR',1);select('APU_GENERATOR_2',1);
  select('apuBleed',1);select('isolation',2);select('start1',1);select('start2',1);advance(20);
  select('fuel1',1);select('fuel2',1);advance(35);
};

it('completes APU start → both engines → engine generators → APU shutdown → engine shutdown',()=>{
  start();expect(power().transferSources).toEqual(['APU','APU']);
  select('GENERATOR_1',1);expect(power().transferSources).toEqual(['GEN1','APU']);
  select('GENERATOR_2',1);expect(power().transferSources).toEqual(['GEN1','GEN2']);
  expect(state().electrical.apuGeneratorOn).toBe(false);
  select('APU_START',0);expect(power().ac).toBe(true);
  select('acMeter',2);
  expect(electricalMeterValues(state())).toMatchObject({AC_VOLTS:'115',FREQ:'400',DC_VOLTS:'28'});
  expect(standbyBusPowered(state().electrical)).toBe(true);
  expect(frontPanelData(state())).toMatchObject({captainPowered:true,foPowered:true});
  select('fuel1',0);expect(power().transferSources).toEqual(['GEN2','GEN2']);
  select('fuel2',0);expect(power()).toMatchObject({ac:false,dc:true});
  expect(state().electrical.engineGeneratorOn).toEqual([false,false]);
  select('BATTERY',0);expect(power().dc).toBe(false);
});

it('rejects connecting stopped engines and never automatically reconnects a dropped generator',()=>{
  select('GENERATOR_1',1);expect(state().electrical.engineGeneratorOn).toEqual([false,false]);
  start();select('GENERATOR_1',1);select('APU_START',0);select('fireOverride',1);select('fire1',1);
  expect(state().electrical.engineGeneratorOn[0]).toBe(false);
  select('fire1',0);select('GENERATOR_2',1);expect(power().transferSources).toEqual(['GEN2','GEN2']);
  advance(1);expect(state().electrical.engineGeneratorOn[0]).toBe(false);
  select('GENERATOR_1',1);expect(power().transferSources).toEqual(['GEN1','GEN2']);
});

it('BUS TRANSFER OFF isolates the two buses and removes common-source/crossfeed paths',()=>{
  start();select('GENERATOR_1',1);select('APU_START',0);
  expect(power().transferSources).toEqual(['GEN1','GEN1']);
  select('BUS_TRANSFER',0);expect(power().transferSources).toEqual(['GEN1',null]);
  select('hydElec1',1);select('hydElec2',1);
  expect(overheadOutputs(state())).toMatchObject({hydA:false,hydB:true});
  expect(frontPanelData(state())).toMatchObject({captainPowered:true,foPowered:false});
  state().pressFmcKey('ORIGIN','KJFK','fo');expect(state().fmc.origin).toBe('');
  state().pressFmcKey('ORIGIN','KJFK','captain');expect(state().fmc.origin).toBe('KJFK');
  select('BUS_TRANSFER',1);expect(power().transferSources).toEqual(['GEN1','GEN1']);
  select('GENERATOR_1',0);select('GROUND_POWER',1);select('BUS_TRANSFER',0);
  expect(power().transferSources).toEqual([null,null]);
  select('BUS_TRANSFER',1);expect(power().transferSources).toEqual(['GROUND','GROUND']);
});

it('common source selection replaces engine supply without parallel sources',()=>{
  start();select('GENERATOR_1',1);select('GENERATOR_2',1);
  select('GROUND_POWER',1);expect(power().transferSources).toEqual(['GROUND','GROUND']);
  expect(state().electrical.engineGeneratorOn).toEqual([false,false]);
  select('APU_GENERATOR',1);select('APU_GENERATOR_2',1);expect(power().transferSources).toEqual(['APU','APU']);
  expect(state().electrical.groundPowerOn).toBe(false);
});

it('IDG disconnect is persistent across generator commands, engine restart and power cycling',()=>{
  start();select('GENERATOR_1',1);select('GENERATOR_2',1);select('APU_START',0);
  select('DRIVE_DISCONNECT_1',1);expect(power().transferSources).toEqual(['GEN1','GEN2']); // guard closed
  select('driveGuard1',1);select('DRIVE_DISCONNECT_1',1);expect(power().transferSources).toEqual(['GEN2','GEN2']);
  expect(state().overhead.controls.driveGuard1).toBe(0);
  for(let i=0;i<3;i++){
    select('DRIVE_DISCONNECT_1',0);select('GENERATOR_1',1);select('BATTERY',0);select('BATTERY',1);
    expect(state().electrical.engineDriveDisconnected[0]).toBe(true);
    expect(state().electrical.engineGeneratorOn[0]).toBe(false);
  }
});

it('repeats 25 full start/transfer/shutdown sequences in both engine-generator orders',()=>{
  for(let cycle=0;cycle<25;cycle++){
    // Battery-only APU starts and spool-downs drain ~4% net per cycle; recharge as ground power would.
    useAircraftStore.setState(s=>({electrical:{...s.electrical,batteryCharge:1}}));
    start();
    for(const id of cycle%2?['GENERATOR_2','GENERATOR_1']:['GENERATOR_1','GENERATOR_2'])select(id,1);
    select('APU_START',0);expect(power().transferSources).toEqual(['GEN1','GEN2']);
    select('fuel1',0);select('fuel2',0);advance(45);select('BATTERY',0);
    expect(power()).toMatchObject({ac:false,dc:false});
    expect(state().electrical.engineGeneratorOn).toEqual([false,false]);
  }
});

it('each APU GEN switch connects the APU generator to its own transfer bus', () => {
  select('BATTERY',1);select('APU_START',2);advance(61);
  select('APU_GENERATOR_2',1);
  expect(power().transferSources).toEqual([null,'APU']);
  expect(state().electrical).toMatchObject({ apuGeneratorOn: false, apuGenerator2On: true });
  select('APU_GENERATOR',1);
  expect(power().transferSources).toEqual(['APU','APU']);
  select('APU_GENERATOR_2',0);
  expect(power().transferSources).toEqual(['APU',null]);
  // Shutting the APU down drops both connections.
  select('APU_GENERATOR_2',1);select('APU_START',0);
  expect(state().electrical).toMatchObject({ apuGeneratorOn: false, apuGenerator2On: false });
});
