import { FLAP_DETENTS, STANDBY_POWER_DETENTS } from '@/simulation/AircraftState';
import { AUTOBRAKE_DETENTS } from '@/simulation/systems/flightControls';
import { useAircraftStore, type AircraftStore } from '@/store/aircraftStore';
import { OVERHEAD_DEFAULTS, type OverheadControl } from '@/simulation/systems/overhead';
import * as THREE from 'three';
import { FUEL_PUMPS, type FuelPump } from '@/simulation/systems/fuel';
import { NAVIGATION_SELECTORS } from '@/simulation/systems/navigation';
import { fireHandleUnlocked } from '@/simulation/systems/fireProtection';
import { aircraftElectricalState, electricalPower } from '@/simulation/systems/electrical';
import { RADIOS, radioForStandby, stepStandby, type RadioUnit } from '@/simulation/systems/radios';

export function controlValue(state: AircraftStore, id: string): number {
  if (id === 'trimWheelLeft' || id === 'trimWheelRight') return state.overhead.controls.stabilizerTrim;
  if (id === 'BATTERY') return Number(state.electrical.batteryOn);
  if (id === 'STANDBY_POWER') return STANDBY_POWER_DETENTS.indexOf(state.electrical.standbyPowerMode);
  if (id === 'GROUND_POWER') return Number(state.electrical.groundPowerOn);
  if (id === 'BUS_TRANSFER') return Number(state.electrical.busTransferAuto);
  if (id === 'APU_GENERATOR') return Number(state.electrical.apuGeneratorOn);
  if (id === 'APU_GENERATOR_2') return Number(state.electrical.apuGenerator2On);
  if (id === 'GENERATOR_1' || id === 'GENERATOR_2') return Number(state.electrical.engineGeneratorOn[id === 'GENERATOR_1' ? 0 : 1]);
  if (id === 'DRIVE_DISCONNECT_1' || id === 'DRIVE_DISCONNECT_2') return Number(state.electrical.engineDriveDisconnected[id === 'DRIVE_DISCONNECT_1' ? 0 : 1]);
  if (FUEL_PUMPS.includes(id as FuelPump)) return Number(state.fuel.pumps[id as FuelPump]);
  if (id === 'APU_START') return state.electrical.apuPhase === 'starting' ? 2
    : state.electrical.apuSwitchOn ? 1 : state.overhead.controls.apuSelector;
  if (id === 'throttle1') return state.engines.throttle[0];
  if (id === 'throttle2') return state.engines.throttle[1];
  if (id === 'flaps') return FLAP_DETENTS[state.flightControls.flapIndex];
  if (id === 'speedBrake') return state.flightControls.speedBrakeIndex;
  if (id === 'beacon') return Number(state.lighting.beaconOn);
  if (id === 'strobe') return Number(state.lighting.strobeOn);
  if (id === 'navigationLights') return Number(state.lighting.navigationLightsOn);
  if (id === 'logoLight') return Number(state.lighting.logoLightOn);
  if (id === 'landingLights') return Number(state.lighting.landingLightsOn);
  if (id === 'taxiLight') return Number(state.lighting.taxiLightOn);
  if (id === 'runwayTurnoff') return Number(state.lighting.runwayTurnoffOn);
  if (id === 'wingLight') return Number(state.lighting.wingLightOn);
  if (id === 'wheelWellLight') return Number(state.lighting.wheelWellLightOn);
  if (id === 'radioTransmit') return Number(state.audio.radioTransmitOn);
  if (id === 'speaker') return Number(state.audio.speakerOn);
  if (id === 'xpdr1') return state.transponder.digits[0];
  if (id === 'xpdr2') return state.transponder.digits[1];
  if (id === 'xpdr3') return state.transponder.digits[2];
  if (id === 'xpdr4') return state.transponder.digits[3];
  if (id === 'xpdrMode') return state.transponder.mode;
  if (id === 'gearLever') return state.flightControls.gearPosition;
  if (id === 'autobrakeSelector') return state.flightControls.autobrakeSelection;
  if (id === 'brightness') return state.instruments.panelBrightness;
  if (id === 'hdgSel') return Number(state.overhead.controls.hdgSel ?? 0);
  if (id === 'levelChange') return Number(state.overhead.controls.levelChange ?? 0);
  if (id === 'lnav') return Number(state.overhead.controls.lnav ?? 0);
  if (id === 'vnav') return Number(state.overhead.controls.vnav ?? 0);
  if (id === 'altHld') return Number(state.overhead.controls.altHld ?? 0);
  return state.overhead.controls[id as OverheadControl] ?? 0;
}
export function operateControl(state: AircraftStore, id: string, value: number) {
  if (!Number.isFinite(value)) return;
  if (['GENERATOR_1','GENERATOR_2','DRIVE_DISCONNECT_1','DRIVE_DISCONNECT_2'].includes(id) && ![0,1].includes(value)) return;
  // React event handlers can retain a snapshot between rapid commands. Read live
  // selections before idempotent power/pump commands or a frequency swap.
  state = useAircraftStore.getState();
  if (id === 'STANDBY_POWER') {
    const mode = STANDBY_POWER_DETENTS[value];
    if (mode) state.setStandbyPowerMode(mode);
    return;
  }
  // Set the requested selection, rather than blindly toggling. Repeated OFF
  // commands must not turn a switch ON (and vice versa).
  const electricalActions: Record<string, () => void> = {
    BATTERY: state.toggleBattery,
    GROUND_POWER: state.toggleGroundPower, BUS_TRANSFER: state.toggleBusTransfer,
  };
  // The two APU GEN switches each connect the APU generator to one transfer bus.
  if (id === 'APU_GENERATOR' || id === 'APU_GENERATOR_2') {
    state.setApuGenerator(id === 'APU_GENERATOR' ? 0 : 1, Boolean(value));
    return;
  }
  if (id in electricalActions) {
    if (controlValue(state, id) !== Number(Boolean(value))) electricalActions[id]();
    return;
  }
  if (FUEL_PUMPS.includes(id as FuelPump)) {
    if (controlValue(state, id) !== Number(Boolean(value))) state.toggleFuelPump(id as FuelPump);
    return;
  }
  if (id.startsWith('fmc:')) { state.pressFmcKey(id.slice(4)); return; }
  // Transfer switch on any radio head: `radioSwap:com2`, `radioSwap:adf`, …
  if (id.startsWith('radioSwap:')) {
    const radio = RADIOS[id.slice(10) as RadioUnit];
    if (!radio) return;
    const c = state.overhead.controls;
    const active = c[radio.active as OverheadControl], standby = c[radio.standby as OverheadControl];
    state.setOverhead(radio.active as OverheadControl, standby); state.setOverhead(radio.standby as OverheadControl, active);
    return;
  }
  switch (id) {
    case 'trimWheelLeft': case 'trimWheelRight': state.setOverhead('stabilizerTrim', value); return;
    case 'GENERATOR_1': state.setEngineGenerator(0, Boolean(value)); return;
    case 'GENERATOR_2': state.setEngineGenerator(1, Boolean(value)); return;
    case 'DRIVE_DISCONNECT_1': case 'DRIVE_DISCONNECT_2': {
      // Guarded: needs the guard raised, DC power and the start lever at IDLE.
      if (!value) return;
      const index = id === 'DRIVE_DISCONNECT_1' ? 0 : 1;
      const c = state.overhead.controls;
      if (!(index === 0 ? c.driveGuard1 : c.driveGuard2) || !(index === 0 ? c.fuel1 : c.fuel2)) return;
      if (!electricalPower(aircraftElectricalState(state)).dc) return;
      state.disconnectEngineDrive(index);
      state.setOverhead(index === 0 ? 'driveGuard1' : 'driveGuard2', 0);
      return;
    }
    case 'fire1': case 'fire2': case 'fireApu': {
      // Solenoid-locked until the zone's warning is lit, unless OVERRIDE is held.
      const zone = id === 'fire1' ? 'engine1' : id === 'fire2' ? 'engine2' : 'apu';
      if (value && !state.overhead.controls[id] && !fireHandleUnlocked(state, zone)) return;
      state.setOverhead(id, value);
      return;
    }
    case 'APU_START':
      if (![0, 1, 2].includes(value)) return;
      state.setOverhead('apuSelector', value === 2 ? 1 : value);
      if (value === 0) state.setApuSwitch(false);
      else if (value === 2) state.setApuSwitch(true);
      return;
    case 'comSwap': operateControl(state, 'radioSwap:com1', 1); return;
    case 'navSwap': operateControl(state, 'radioSwap:nav1', 1); return;
    // Guarded DISCH push: fires the cargo bottle into the ARMed compartment.
    case 'cargoDischarge': if (value) state.dischargeCargoBottle(); return;
    case 'throttle1': state.setThrottle(0, value); return;
    case 'throttle2': state.setThrottle(1, value); return;
    case 'flaps': {
      const index = FLAP_DETENTS.indexOf(value as typeof FLAP_DETENTS[number]);
      if (index !== -1) state.setFlapIndex(index);
      return;
    }
    case 'speedBrake': state.setSpeedBrakeIndex(value as 0 | 1 | 2); return;
    case 'gearLever': state.setGearPosition(value as 0 | 1 | 2); return;
    case 'autobrakeSelector': state.setAutobrakeSelection(value); return;
    case 'beacon': state.setBeacon(Boolean(value)); return;
    case 'strobe': state.setStrobe(Boolean(value)); return;
    case 'navigationLights': state.setNavigationLights(Boolean(value)); return;
    case 'logoLight': state.setLogoLight(Boolean(value)); return;
    case 'landingLights': state.setLandingLights(Boolean(value)); return;
    case 'taxiLight': state.setTaxiLight(Boolean(value)); return;
    case 'runwayTurnoff': state.setRunwayTurnoff(Boolean(value)); return;
    case 'wingLight': state.setWingLight(Boolean(value)); return;
    case 'wheelWellLight': state.setWheelWellLight(Boolean(value)); return;
    case 'runwayTurnoffLeft':
    case 'runwayTurnoffRight': {
      state.setOverhead(id, value);
      const other = id === 'runwayTurnoffLeft' ? 'runwayTurnoffRight' : 'runwayTurnoffLeft';
      state.setRunwayTurnoff(Boolean(value || state.overhead.controls[other]));
      return;
    }
    case 'taxiMode': state.setOverhead('taxiMode', value); state.setTaxiLight(value !== 0); return;
    case 'positionLightMode':
      state.setOverhead('positionLightMode', value);
      state.setNavigationLights(value !== 0);
      state.setStrobe(value === 2);
      return;
    case 'radioTransmit': state.setRadioTransmit(Boolean(value)); return;
    case 'speaker': state.setSpeaker(Boolean(value)); return;
    case 'xpdr1': state.setXpdrDigit(1, value); return;
    case 'xpdr2': state.setXpdrDigit(2, value); return;
    case 'xpdr3': state.setXpdrDigit(3, value); return;
    case 'xpdr4': state.setXpdrDigit(4, value); return;
    case 'xpdrMode': state.setXpdrMode(value as 0 | 1 | 2 | 3 | 4 | 5); return;
    case 'vnav': state.setOverhead('vnav', value ? 1 : 0); return;
    // Thrust-lever A/T disengage switch releases the A/T ARM switch to OFF.
    case 'atDisengage': if (value) state.setOverhead('autothrottle', 0); return;
    case 'altHld': state.setOverhead('altHld', value ? 1 : 0); return;
    case 'brightness': state.setPanelBrightness(value); return;
    default:
      if (id in OVERHEAD_DEFAULTS) state.setOverhead(id as OverheadControl, value);
  }
}

export function nextControlValue(state: AircraftStore, id: string, current: number, step = 1, shift = false): number {
  const direction = shift ? -step : step;
  if (['start1', 'start2', 'irsLeft', 'irsRight', 'wiperLeft', 'wiperRight'].includes(id)) return (current + (shift ? -1 : 1) + 4) % 4;
  if (id === 'dcMeter' || id === 'acMeter') return (current + (shift ? -1 : 1) + 7) % 7;
  if (id === 'airTempSource') return (current + (shift ? -1 : 1) + 5) % 5;
  if (['ovhtDet1', 'ovhtDet2', 'displaysSource', 'altFlapsPosition', 'flightDeckLock', 'controlPanelSource'].includes(id)) return THREE.MathUtils.clamp(current + (shift ? -1 : 1), 0, 2);
  if (['cabZoneCont', 'cabZoneAft'].includes(id)) return THREE.MathUtils.clamp(current + direction, 18, 30);
  if (id === 'positionLightMode' || id === 'taxiMode' || id === 'ignitionSelector' || id === 'APU_START' || id === 'STANDBY_POWER') {
    return (current + (shift ? -1 : 1) + 3) % 3;
  }
  if (['pack1', 'pack2', 'isolation', 'emerExitLights', 'noSmoking', 'fastenBelts', ...NAVIGATION_SELECTORS].includes(id)) {
    return (current + (shift ? -1 : 1) + 3) % 3;
  }
  if (id === 'bankLimit') return THREE.MathUtils.clamp(current + direction * 5, 10, 30);
  if (id === 'selectedHeading' || id === 'courseLeft' || id === 'courseRight') return (current + direction + 360) % 360;
  if (id === 'throttle1' || id === 'throttle2') return THREE.MathUtils.clamp(current + direction, 0, 100);
  if (id === 'flaps') {
    const index = FLAP_DETENTS.indexOf(current as typeof FLAP_DETENTS[number]);
    return FLAP_DETENTS[THREE.MathUtils.clamp(index + direction, 0, FLAP_DETENTS.length - 1)];
  }
  if (id === 'speedBrake') return THREE.MathUtils.clamp(current + direction, 0, 2) as 0 | 1 | 2;
  if (id === 'gearLever') return THREE.MathUtils.clamp(current + (shift ? -1 : 1), 0, 2);
  if (id === 'autobrakeSelector') return THREE.MathUtils.clamp(current + (shift ? -1 : 1), 0, AUTOBRAKE_DETENTS.length - 1);
  if (id === 'brightness') return THREE.MathUtils.clamp(current + direction * 5, 0, 100);
  if (id === 'cabinTemp') return THREE.MathUtils.clamp(current + direction, 18, 30);
  if (id === 'landingAltitude') return THREE.MathUtils.clamp(current + direction * 500, 0, 14000);
  if (id === 'outflow') return THREE.MathUtils.clamp(current + direction * 10, 0, 100);
  if (id === 'selectedSpeed') return THREE.MathUtils.clamp(current + direction * 5, 100, 400);
  if (id === 'selectedAltitude') return THREE.MathUtils.clamp(current + direction * 100, 0, 41000);
  if (id === 'verticalSpeed') return THREE.MathUtils.clamp(current + direction * 100, -6000, 6000);
  if (id === 'baroLeft' || id === 'baroRight' || id === 'baroStandby') return THREE.MathUtils.clamp(current + direction, 950, 1050);
  if (id === 'rangeLeft' || id === 'rangeRight') return THREE.MathUtils.clamp(current + direction * 5, 5, 640);
  const radio = radioForStandby(id);
  if (radio) return stepStandby(radio, current, direction);
  if (id === 'wxrMode') return (current + (shift ? -1 : 1) + 4) % 4;
  if (id === 'wxrTilt') return THREE.MathUtils.clamp(current + direction, -15, 15);
  if (['wxrGain', 'pedFlood', 'pedPanel', 'aftElecLight'].includes(id)) return THREE.MathUtils.clamp(current + direction, 0, 10);
  if (id === 'cargoDetFwd' || id === 'cargoDetAft') return (current + (shift ? -1 : 1) + 3) % 3;
  if (id.startsWith('xpdr') && id !== 'xpdrMode') return (current + direction + 8) % 8;
  if (id === 'xpdrMode') return THREE.MathUtils.clamp(current + direction, 0, 5);
  if (id === 'rudderTrim' || id === 'aileronTrim') return THREE.MathUtils.clamp(current + direction, -10, 10);
  if (['stabilizerTrim', 'trimWheelLeft', 'trimWheelRight'].includes(id)) return THREE.MathUtils.clamp(current + direction * .5, 0, 15);
  return current ? 0 : 1;
}
