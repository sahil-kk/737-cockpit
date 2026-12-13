import { beforeEach, describe, expect, it } from 'vitest';
import { initialAircraftState, FLAP_DETENTS } from '@/simulation/AircraftState';
import { useAircraftStore } from '@/store/aircraftStore';
import { controlValue, nextControlValue, operateControl } from '@/cockpit/panels/controlBinding';
import { ENGINE_AMBIENT_EGT, overheadOutputs } from '@/simulation/systems/overhead';
import { standbyBusPowered } from '@/simulation/systems/electrical';
import { FUEL_PUMPS, pumpHasPressure } from '@/simulation/systems/fuel';
import { engineIndications } from '@/simulation/systems/instruments';
import { navigationSources } from '@/simulation/systems/navigation';
import { transponderReadout } from '@/simulation/systems/transponder';
import { electricalPower } from '@/simulation/systems/electrical';
import { engineFeedTank, apuFeedTank } from '@/simulation/systems/fuel';
import { electricalLoads, meterReadings } from '@/simulation/systems/electricalLoads';
import { fireDetection } from '@/simulation/systems/fireProtection';
import { doorLights, flightDeckDoorUnlocked, recorderStatus, callLights } from '@/simulation/systems/cabinSystems';
import { crewOxygenFlowing, passengerOxygenFlowing } from '@/simulation/systems/oxygen';
import { irsAlignmentSeconds } from '@/simulation/systems/overhead';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const outputs = () => overheadOutputs(state());
// Use the runtime's small-step integration, not artificial 30-second jumps.
const advance = (seconds: number) => {
  for (let i=0; i<seconds*10; i++) { state().tickApu(.1); state().tickSystems(.1); }
};
const apuPower = () => {
  select('BATTERY',1); select('STANDBY_POWER',2);
  select('APU_START',1); select('APU_START',2); advance(61);
  // Both APU GEN switches: one per transfer bus.
  select('APU_GENERATOR',1); select('APU_GENERATOR_2',1);
};
const startEngine = (index: 1 | 2) => {
  select('apuBleed',1); select('isolation',2); select('pack1',0); select('pack2',0);
  select(`start${index}`,1); advance(20);
  expect(state().overhead.n2[index-1]).toBeCloseTo(25);
  select(`fuel${index}`,1); advance(30);
  expect(state().overhead.n2[index-1]).toBeCloseTo(60);
  expect(controlValue(state(),`start${index}`)).toBe(0);
};
// Fast instructor alignment with a correct present position keeps legacy
// sequences short; the real latitude-dependent alignment has its own group.
const fastIrs = () => ({ ...initialAircraftState.environment, irsFastAlign: true,
  irsEnteredPosition: { latitude: initialAircraftState.environment.latitude, longitude: initialAircraftState.environment.longitude } });
beforeEach(() => useAircraftStore.setState({ ...structuredClone(initialAircraftState), environment: fastIrs() }));

describe('implemented ground-operation sequence acceptance',()=>{
  it('cold/dark → battery → ground power → complete power-down',()=>{
    expect(outputs()).toMatchObject({ac:false,dc:false});
    expect(standbyBusPowered(state().electrical)).toBe(false);
    select('BATTERY',1); select('STANDBY_POWER',2);
    expect(outputs()).toMatchObject({ac:false,dc:true});
    expect(standbyBusPowered(state().electrical)).toBe(true);
    select('GROUND_POWER',1);
    expect(outputs()).toMatchObject({ac:true,dc:true});
    select('GROUND_POWER',0); select('BATTERY',0);
    expect(outputs()).toMatchObject({ac:false,dc:false});
    expect(standbyBusPowered(state().electrical)).toBe(false);
  });
  it('standby BAT / OFF / AUTO follows the implemented independent battery supply',()=>{
    select('STANDBY_POWER',0); expect(standbyBusPowered(state().electrical)).toBe(true);
    select('STANDBY_POWER',1); expect(standbyBusPowered(state().electrical)).toBe(false);
    select('STANDBY_POWER',2); expect(standbyBusPowered(state().electrical)).toBe(false);
    select('GROUND_POWER',1); expect(standbyBusPowered(state().electrical)).toBe(true);
  });
  it('APU ON does not start it; START requires battery and generator requires RUNNING',()=>{
    select('APU_START',2); advance(10); expect(state().electrical.apuPhase).toBe('off');
    select('APU_GENERATOR',1); expect(state().electrical.apuGeneratorOn).toBe(false);
    select('APU_START',0); select('BATTERY',1); select('APU_START',1); advance(10);
    expect(state().electrical.apuPhase).toBe('off');
    select('APU_START',2); advance(55);
    expect(state().electrical.apuPhase).toBe('starting');
    advance(6); expect(state().electrical.apuPhase).toBe('running');
    select('APU_GENERATOR',1); expect(outputs().ac).toBe(true);
  });
  it('ground → APU transfer maintains AC; APU shutdown removes its source and resets startup',()=>{
    select('GROUND_POWER',1); apuPower(); select('GROUND_POWER',0);
    expect(outputs().ac).toBe(true);
    select('APU_START',0); advance(1);
    expect(state().electrical).toMatchObject({apuPhase:'off',apuGeneratorOn:false,apuStartElapsed:0});
    expect(outputs()).toMatchObject({ac:false,dc:true});
    select('BATTERY',0); expect(outputs().dc).toBe(false);
  });
  it('fuel-pump selection requires AC and fuel for pressure, and recovers after source restoration',()=>{
    for (const pump of FUEL_PUMPS) select(pump,1);
    expect(FUEL_PUMPS.every(p=>!pumpHasPressure(state().fuel,p,outputs().ac))).toBe(true);
    select('GROUND_POWER',1);
    expect(pumpHasPressure(state().fuel,'LEFT_FWD',outputs().ac)).toBe(true);
    expect(pumpHasPressure(state().fuel,'CENTER_FWD',outputs().ac)).toBe(false);
    select('GROUND_POWER',0); expect(pumpHasPressure(state().fuel,'LEFT_FWD',outputs().ac)).toBe(false);
    select('GROUND_POWER',1); expect(pumpHasPressure(state().fuel,'LEFT_FWD',outputs().ac)).toBe(true);
  });
  it('engine start is blocked without starter air; dry cranking produces no firing indications',()=>{
    select('BATTERY',1); select('start1',1); select('fuel1',1); advance(20);
    expect(state().overhead.n2[0]).toBe(0);
    select('fuel1',0); apuPower(); select('apuBleed',1); advance(25);
    expect(state().overhead.n2[0]).toBeCloseTo(25);
    // The starter turns the fan (about 5% N1), but nothing burns: EGT stays ambient, no fuel flow.
    expect(engineIndications(state())[0]).toMatchObject({egt:ENGINE_AMBIENT_EGT,ff:0});
    expect(engineIndications(state())[0].n1).toBeCloseTo(5,0);
  });
  it('sequential engine 1/2 starts → engine bleed → APU bleed OFF → fuel-cutoff shutdown',()=>{
    apuPower(); startEngine(1); startEngine(2);
    select('bleed1',1); select('bleed2',1); select('apuBleed',0);
    advance(2); expect(outputs()).toMatchObject({engine1:true,engine2:true,air1:true,air2:true});
    select('throttle1',50); advance(5);
    expect(state().overhead.n2[0]).toBeCloseTo(80);
    expect(engineIndications(state())[0].ff).toBeGreaterThan(0);
    select('fuel1',0); advance(60);
    expect(state().overhead.n2[0]).toBe(0); expect(outputs().engine2).toBe(true);
    select('fuel2',0); advance(45);
    expect(state().overhead.n2).toEqual([0,0]);
  });
  it('CLOSE blocks right-engine starter air; OPEN permits it',()=>{
    apuPower(); select('apuBleed',1); select('isolation',0); select('start2',1); advance(10);
    expect(state().overhead.n2[1]).toBe(0);
    select('isolation',2); advance(20); expect(state().overhead.n2[1]).toBeCloseTo(25);
  });
  it('pack AUTO/HIGH, bleed and isolation routing follow power/air prerequisites',()=>{
    apuPower(); select('apuBleed',1); select('isolation',0); select('pack1',1); select('pack2',2);
    expect(outputs()).toMatchObject({pack1:true,pack2:false});
    select('isolation',2); expect(outputs()).toMatchObject({pack1:true,pack2:true});
    select('apuBleed',0); expect(outputs()).toMatchObject({pack1:false,pack2:false});
  });
  it('hydraulics, flight-control selection and yaw damper respond to source loss/restoration',()=>{
    select('hydElec1',1); select('hydElec2',1); select('yawDamper',1);
    expect(outputs()).toMatchObject({hydPressureA:0,hydPressureB:0,yawDamper:false});
    select('GROUND_POWER',1);
    expect(outputs()).toMatchObject({hydPressureA:3000,hydPressureB:3000,controlA:true,controlB:true,yawDamper:true});
    select('flightControlA',0); expect(outputs().controlA).toBe(false);
    select('GROUND_POWER',0); expect(outputs()).toMatchObject({controlB:false,yawDamper:false});
    select('GROUND_POWER',1); expect(outputs()).toMatchObject({controlA:false,controlB:true,yawDamper:true});
  });
  it('window/probe heat and engine/wing anti-ice depend on their implemented sources',()=>{
    select('windowHeat1',1); select('probeHeat',1); select('engineIce1',1); select('wingIce',1);
    expect(outputs()).toMatchObject({windowHeat1:false,probeHeat:false,engineIce1:false,wingIce:false});
    apuPower(); startEngine(1); select('bleed1',1); select('isolation',2);
    expect(outputs()).toMatchObject({windowHeat1:true,probeHeat:true,engineIce1:true,wingIce:true});
    select('bleed1',0); select('apuBleed',0);
    expect(outputs()).toMatchObject({engineIce1:false,wingIce:false});
  });
  it('IRS NAV alignment/reset and independent BOTH/NORMAL source routing',()=>{
    select('GROUND_POWER',1); select('irsLeft',2); select('irsRight',2); advance(61);
    expect(outputs()).toMatchObject({irsLeft:true,irsRight:true});
    select('irsSource',0); select('vhfNav',2);
    expect(navigationSources(state())).toEqual({irs:[1,1],vhfNav:[2,2],fmc:[1,2]});
    select('GROUND_POWER',0); advance(1);
    expect(state().overhead.irsElapsed).toEqual([0,0]);
    select('GROUND_POWER',1); advance(1); expect(outputs().irsLeft).toBe(false);
  });
  it('CMD A prerequisites, engagement and hydraulic-loss disengagement',()=>{
    select('GROUND_POWER',1); select('hydElec1',1); select('hydElec2',1);
    select('autopilot',1); advance(1); expect(controlValue(state(),'autopilot')).toBe(0);
    select('irsLeft',2); select('irsRight',2); advance(61);
    select('autopilot',1); advance(1); expect(outputs().autopilot).toBe(true);
    select('hydElec2',0); advance(1); expect(controlValue(state(),'autopilot')).toBe(0);
  });
  it('autothrottle requires both running engines and disengages after engine isolation',()=>{
    apuPower(); select('autothrottle',1); advance(1); expect(controlValue(state(),'autothrottle')).toBe(0);
    startEngine(1); startEngine(2); select('autothrottle',1); advance(1);
    expect(outputs().autothrottle).toBe(true);
    select('fireOverride',1);select('fire2',1); advance(1); expect(controlValue(state(),'autothrottle')).toBe(0);
  });
  it('engine fire isolation prevents restart; powered fire-test holds/releases',()=>{
    apuPower(); startEngine(1); select('fireOverride',1);select('fire1',1); advance(45);
    expect(state().overhead.n2[0]).toBe(0);
    select('start1',1); advance(15); expect(state().overhead.n2[0]).toBe(0);
    select('fireTest',1); expect(outputs().fireTest).toBe(true);
    select('fireTest',0); expect(outputs().fireTest).toBe(false);
  });
  it('radio tuning/swapping stores both frequencies independently',()=>{
    select('GROUND_POWER',1);
    select('comStandby',123450); const active=state().overhead.controls.comActive;
    select('comSwap',1); expect(state().overhead.controls).toMatchObject({comActive:123450,comStandby:active});
    select('navStandby',11450); const nav=state().overhead.controls.navActive;
    select('navSwap',1); expect(state().overhead.controls).toMatchObject({navActive:11450,navStandby:nav});
  });
  it('powered FMC route validation → origin/destination/altitude → EXEC → power loss',()=>{
    select('GROUND_POWER',1);
    state().pressFmcKey('EXEC',''); expect(state().fmc.message).toBe('ROUTE INCOMPLETE');
    state().pressFmcKey('ORIGIN','BAD'); expect(state().fmc.origin).toBe('');
    state().pressFmcKey('ORIGIN','KJFK'); state().pressFmcKey('DEST','KLAX');
    state().pressFmcKey('CRZ','999'); expect(state().fmc.cruiseAltitude).toBe(0);
    state().pressFmcKey('CRZ','35000'); state().pressFmcKey('EXEC','');
    expect(state().fmc.activeRoute).toEqual({origin:'KJFK',destination:'KLAX',cruiseAltitude:35000});
    select('GROUND_POWER',0); state().pressFmcKey('ORIGIN','EGLL');
    expect(state().fmc.origin).toBe('KJFK');
  });
  it('position/strobe/taxi selections survive power loss without claiming powered output',()=>{
    select('positionLightMode',2); select('taxiMode',2);
    expect(outputs()).toMatchObject({navigationLights:false,strobe:false,taxiLight:false});
    select('BATTERY',1); expect(outputs()).toMatchObject({navigationLights:true,strobe:false});
    select('GROUND_POWER',1); expect(outputs()).toMatchObject({strobe:true,taxiLight:true});
    select('GROUND_POWER',0); select('BATTERY',0);
    expect(controlValue(state(),'positionLightMode')).toBe(2); expect(outputs().strobe).toBe(false);
  });
  it('flap/gear/autobrake/speedbrake selectors traverse detents (not aircraft motion)',()=>{
    for(const flap of FLAP_DETENTS) { select('flaps',flap); expect(controlValue(state(),'flaps')).toBe(flap); }
    for(const gear of [0,1,2]) { select('gearLever',gear); expect(controlValue(state(),'gearLever')).toBe(gear); }
    select('autobrakeSelector',0); expect(nextControlValue(state(),'autobrakeSelector',0)).toBe(1);
    select('speedBrake',2); expect(controlValue(state(),'speedBrake')).toBe(2);
  });
  it('ground-only cabin test: supplied auto equilibrium → manual opening → powered warning',()=>{
    apuPower(); select('apuBleed',1); select('pack1',1); select('cabinAltitude',12000);
    advance(5); expect(outputs().cabinAltitudeFt).toBe(0);
    select('pressMode',1); select('outflow',100); advance(1500);
    expect(outputs().cabinAltitudeFt).toBe(12000); expect(outputs().cabinWarning).toBe(true);
    select('APU_START',0); select('BATTERY',0); expect(outputs().cabinWarning).toBe(false);
  });
});

// Genuine acceptance assertions: regressions must fail, never .fails() or skips.
describe('repaired sequence defects: shared selections drive consistent outcomes',()=>{
  it('audio MIC selection activates its powered indication',()=>{
    select('GROUND_POWER',1); select('radioTransmit',1);
    expect(state().audio.radioTransmitOn).toBe(true);
    expect(outputs().radioTransmit).toBe(true);
  });
  it('speaker selection activates its powered indication',()=>{
    select('GROUND_POWER',1); select('speaker',1);
    expect(state().audio.speakerOn).toBe(true);
    expect(outputs().speaker).toBe(true);
  });
  it('transponder ALT selection activates the powered output',()=>{
    select('GROUND_POWER',1); select('xpdrMode',2);
    expect(state().transponder.mode).toBe(2);
    expect(outputs().transponder).toBe(true);
  });
  it('transponder readout mode agrees with the actual selector (current SystemPanels display source)',()=>{
    select('GROUND_POWER',1); select('xpdrMode',3);
    expect(transponderReadout(state().transponder)).toBe('CODE 1200 MODE XPNDR');
    expect(controlValue(state(),'xpdrMode')).toBe(3);
  });
  it('CDU store rejects route edits when the actual CDU UI is unpowered',()=>{
    select('BATTERY',1);
    expect(outputs().ac).toBe(false); // Neither CDU has an AC transfer-bus supply.
    state().pressFmcKey('ORIGIN','KJFK');
    expect(state().fmc.origin).toBe('');
  });
  it('APU fire isolation prevents restarting until the fire handle is reset',()=>{
    apuPower(); select('fireOverride',1);select('fireApu',1); expect(state().electrical.apuPhase).toBe('off');
    select('APU_START',2); advance(61);
    expect(state().electrical.apuPhase).toBe('off');
    expect(outputs().ac).toBe(false);
  });
  it('invalid APU clock input cannot poison the startup timer',()=>{
    select('BATTERY',1); select('APU_START',2); state().tickApu(Number.NaN);
    expect(Number.isFinite(state().electrical.apuStartElapsed)).toBe(true);
  });
});

describe('newly implemented sequence coverage and remaining gaps',()=>{
  it('transfers from APU to engine generators, shuts the APU down, and survives one generator loss',()=>{
    apuPower();startEngine(1);startEngine(2);select('GENERATOR_1',1);select('GENERATOR_2',1);select('APU_START',0);
    expect(electricalPower(state().electrical).transferSources).toEqual(['GEN1','GEN2']);
    select('GENERATOR_1',0);expect(electricalPower(state().electrical).transferSources).toEqual(['GEN2','GEN2']);
  });
  it('crossfeeds a depleted main tank engine from the opposite pressurised manifold',()=>{
    select('GROUND_POWER',1);select('fuel1',1);select('RIGHT_FWD',1);
    useAircraftStore.setState(s=>({fuel:{...s.fuel,tankKg:{LEFT:0,RIGHT:100,CENTER:0}}}));
    expect(engineFeedTank(state(),0)).toBeNull();
    select('crossfeed',1);advance(2);expect(engineFeedTank(state(),0)).toBe('RIGHT');
  });
  it('electrical load shedding, amperage, TR failures and DC cross-tie logic',()=>{
    apuPower();startEngine(1);startEngine(2);select('GENERATOR_1',1);select('GENERATOR_2',1);select('APU_START',0);
    select('acMeter',2);expect(Number(meterReadings(state()).AC_AMPS)).toBeGreaterThan(0);
    state().setTrFailed(0,true);expect(electricalPower(state().electrical)).toMatchObject({dcBus1:true,crossTie:true});
    select('dcMeter',3);expect(meterReadings(state()).DC_VOLTS).toBe('');
    select('GENERATOR_2',0);expect(electricalLoads(state()).power.loadShed).toBe(true);
    select('driveGuard1',1);select('DRIVE_DISCONNECT_1',1);expect(state().electrical.engineDriveDisconnected[0]).toBe(true);
    expect(electricalPower(state().electrical).ac).toBe(false);
  });
  it('APU consumes left-manifold fuel and faults when starved',()=>{
    apuPower();const before=state().fuel.tankKg.LEFT;advance(30);expect(state().fuel.tankKg.LEFT).toBeLessThan(before);
    expect(apuFeedTank(state())).toBe('LEFT');
    useAircraftStore.setState(s=>({fuel:{...s.fuel,tankKg:{...s.fuel.tankKg,LEFT:0}}}));advance(1);
    expect(state().electrical).toMatchObject({apuPhase:'off',apuFault:true});
  });
  it.skip('ignition modes and hot/hung-start monitoring (automatic starter cutout now implemented)',()=>{});
  it('real IRS alignment takes the latitude-dependent time and a CDU present position',()=>{
    useAircraftStore.setState(s=>({environment:{...s.environment,irsFastAlign:false,irsEnteredPosition:null}}));
    const time=irsAlignmentSeconds(state());
    select('GROUND_POWER',1);select('irsLeft',2);select('irsRight',2);advance(time+1);
    expect(outputs()).toMatchObject({irsLeft:false,irsAlignFlashLeft:true,irsAlignFlashRight:true});
    state().pressFmcKey('POS','N4727W12218');
    expect(outputs()).toMatchObject({irsLeft:true,irsRight:true,irsAlignFlashLeft:false});
  });
  it('aft IRS OFF/ALIGN/NAV/ATT controls preserve alignment only for ALIGN/NAV',()=>{
    select('GROUND_POWER',1);select('irsLeft',1);advance(61);
    expect(state().overhead.irsElapsed[0]).toBe(60);expect(outputs().irsLeft).toBe(false);
    select('irsLeft',2);expect(outputs().irsLeft).toBe(true);
    select('irsLeft',3);expect(outputs().irsLeft).toBe(false);expect(state().overhead.irsElapsed[0]).toBe(0);
  });
  it.skip('MCP intervention buttons, dual-channel approaches and real guidance/FMA (selection arbitration implemented)',()=>{});
  it('reversers require pressure, and main trim cutout stops electric but not manual trim',()=>{
    select('GROUND_POWER',1);select('hydElec1',1);select('reverse1',1);advance(3);
    expect(outputs().reverse1).toBe(true);select('throttle1',50);expect(state().engines.throttle[0]).toBe(0);
    select('electricTrim',1);advance(5);const trim=state().overhead.controls.stabilizerTrim;
    select('trimMainCutout',1);advance(5);expect(state().overhead.controls.stabilizerTrim).toBe(trim);
    select('trimWheelLeft',8);expect(controlValue(state(),'trimWheelRight')).toBe(8);
  });
  it('split yoke trim, AP disengage, CWS autopilot trim and AP trim cutout',()=>{
    select('GROUND_POWER',1);select('hydElec1',1);select('hydElec2',1);select('irsLeft',2);select('irsRight',2);advance(61);
    const t0=state().overhead.controls.stabilizerTrim;
    state().setYokeTrim('fo',0,1);advance(1);expect(state().overhead.controls.stabilizerTrim).toBe(t0);
    state().setYokeTrim('fo',1,1);advance(1);expect(state().overhead.controls.stabilizerTrim).toBeGreaterThan(t0);
    state().setYokeTrim('fo',0,0);state().setYokeTrim('fo',1,0);
    select('autopilot',1);advance(.2);state().setPilotInputs({pitch:-.6,roll:0,rudder:0,brakes:[0,0]});advance(.2);
    expect(state().overhead.controls).toMatchObject({autopilot:0,cwsA:1});
    const t1=state().overhead.controls.stabilizerTrim;advance(3);expect(state().overhead.controls.stabilizerTrim).toBeLessThan(t1);
    select('trimAutopilotCutout',1);const t2=state().overhead.controls.stabilizerTrim;advance(3);
    expect(state().overhead.controls.stabilizerTrim).toBe(t2);expect(outputs().stabOutOfTrim).toBe(true);
    state().setYokeTrim('captain',0,1);state().setYokeTrim('captain',1,1);advance(.2);
    expect(controlValue(state(),'cwsA')).toBe(0);
  });
  it.skip('reverse thrust and air/ground feedback',()=>{});
  it('fire bottles require pulled handles and remain spent after handle reset',()=>{
    select('BATTERY',1);state().dischargeFireBottle('engine1',0);
    expect(state().fireProtection.engineBottleDestination).toEqual([null,null]);
    select('fireOverride',1);select('fire1',1);state().dischargeFireBottle('engine1',0);select('fire1',0);
    expect(state().fireProtection.engineBottleDestination).toEqual([1,null]);
  });
  it('guarded oxygen release latches masks after returning NORMAL',()=>{
    select('BATTERY',1);select('passengerOxygenGuard',1);select('passengerOxygen',1);
    select('passengerOxygenGuard',0);
    expect(state().overhead.controls.passengerOxygen).toBe(0);expect(outputs().passengerOxygen).toBe(true);
  });
  it('engine fire: detection, bell cutout, locked handle, two-bottle persistent fire',()=>{
    select('BATTERY',1);state().setFire('engine2',true,true);
    expect(fireDetection(state())).toMatchObject({fire:{engine2:true},bell:true,fireWarn:true});
    select('fireBellCutout',1);select('fireBellCutout',0);expect(fireDetection(state()).bell).toBe(false);
    select('fire2',1);expect(controlValue(state(),'fire2')).toBe(1);
    state().dischargeFireBottle('engine2',0);advance(.1);expect(state().fireProtection.fire.engine2).toBe(true);
    state().dischargeFireBottle('engine2',1);advance(.1);expect(fireDetection(state()).fire.engine2).toBe(false);
    state().setDetectorLoopFault(1,0,true);state().setDetectorLoopFault(1,1,true);expect(fireDetection(state()).fault).toBe(true);
  });
  it('doors, flight-deck lock, calls and recorders',()=>{
    select('BATTERY',1);state().setDoorOpen('AFT_SERVICE',true);expect(doorLights(state()).AFT_SERVICE).toBe(true);
    expect(flightDeckDoorUnlocked(state())).toBe(false);state().requestFlightDeckAccess(true);advance(31);
    expect(flightDeckDoorUnlocked(state())).toBe(true);
    state().incomingCall('ground');expect(callLights(state()).ground).toBe(true);
    select('GROUND_POWER',1);select('cvrTest',1);advance(6);expect(recorderStatus(state()).cvrTestLight).toBe(true);
    expect(recorderStatus(state()).flightRecorderOff).toBe(true);select('flightRecorderTest',1);
    expect(recorderStatus(state()).flightRecorderOff).toBe(false);
  });
  it('crew oxygen supply and passenger chemical generators',()=>{
    select('BATTERY',1);select('oxygen',0);state().setCrewMask(1,true);expect(crewOxygenFlowing(state(),1)).toBe(false);
    select('oxygen',1);advance(10);expect(state().oxygen.crewBottlePsi).toBeLessThan(1850);
    select('passengerOxygenGuard',1);select('passengerOxygen',1);advance(721);
    expect(passengerOxygenFlowing(state())).toBe(false);
  });
});
