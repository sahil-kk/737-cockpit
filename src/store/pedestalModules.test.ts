import { beforeEach, describe, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from './aircraftStore';
import { nextControlValue, operateControl } from '@/cockpit/panels/controlBinding';
import { fireDetection, cargoFireDetection } from '@/simulation/systems/fireProtection';
import { pedestalOutputs } from '@/simulation/systems/pedestal';
import { RADIOS, RADIO_UNITS, RADIO_COARSE_CLICKS, formatAdf } from '@/simulation/systems/radios';
import { aircraftApuEgt, APU_IDLE_EGT } from '@/simulation/systems/apu';

const state = () => useAircraftStore.getState();
const select = (id: string, value: number) => operateControl(state(), id, value);
const controls = () => state().overhead.controls;
const advance = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) { state().tickApu(.1); state().tickSystems(.1); } };
beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

describe('radio heads', () => {
  it.each(RADIO_UNITS)('%s: transfer swaps active and standby', (unit) => {
    const { active, standby } = RADIOS[unit];
    const c = controls() as Record<string, number>;
    const [a, s] = [c[active], c[standby]];
    expect(a).not.toBe(s);
    select(`radioSwap:${unit}`, 1);
    expect((controls() as Record<string, number>)[active]).toBe(s);
    expect((controls() as Record<string, number>)[standby]).toBe(a);
  });

  it.each(RADIO_UNITS)('%s: inner and outer knobs tune the standby and clamp at the band edge', (unit) => {
    const radio = RADIOS[unit];
    const read = () => (controls() as Record<string, number>)[radio.standby];
    const before = read();
    select(radio.standby, nextControlValue(state(), radio.standby, before, 1));
    expect(read()).toBe(before + radio.fine);
    select(radio.standby, nextControlValue(state(), radio.standby, read(), RADIO_COARSE_CLICKS[unit], true));
    expect(read()).toBe(before + radio.fine - RADIO_COARSE_CLICKS[unit] * radio.fine);
    select(radio.standby, radio.max + 10000);
    expect(read()).toBe(radio.max);
  });

  it('keeps the legacy COMM 1 / NAV 1 swap ids', () => {
    const { comActive, comStandby, navActive, navStandby } = controls();
    select('comSwap', 1); select('navSwap', 1);
    expect(controls()).toMatchObject({ comActive: comStandby, comStandby: comActive, navActive: navStandby, navStandby: navActive });
  });

  it('formats ADF frequencies in kHz', () => {
    expect(formatAdf(controls().adfActive)).toBe('352.0');
  });
});

describe('cargo fire', () => {
  it('smoke lights the compartment warning, FIRE WARN and bell; needs DC', () => {
    state().setCargoSmoke('fwd', true);
    expect(cargoFireDetection(state()).warning.fwd).toBe(false);
    select('BATTERY', 1);
    expect(cargoFireDetection(state()).warning).toEqual({ fwd: true, aft: false });
    expect(fireDetection(state())).toMatchObject({ fireWarn: true, bell: true });
    select('fireBellCutout', 1);
    expect(fireDetection(state()).bell).toBe(false);
    expect(pedestalOutputs(state()).cargoWarningFwd).toBe(true);
  });

  it('TEST lights both compartments and the bell while held', () => {
    select('BATTERY', 1);
    select('cargoFireTest', 1);
    expect(pedestalOutputs(state())).toMatchObject({ cargoWarningFwd: true, cargoWarningAft: true });
    expect(fireDetection(state()).bell).toBe(true);
    select('cargoFireTest', 0);
    expect(fireDetection(state()).bell).toBe(false);
  });

  it('DET SELECT follows the working loop; a lost selected loop shows DETECTOR FAULT', () => {
    select('BATTERY', 1);
    state().setCargoLoopFault('aft', 0, true);
    expect(pedestalOutputs(state()).cargoDetectorFault).toBe(false); // NORM reverts to loop B
    select('cargoDetAft', 0);
    expect(pedestalOutputs(state()).cargoDetectorFault).toBe(true);
    state().setCargoSmoke('aft', true);
    expect(pedestalOutputs(state()).cargoWarningAft).toBe(false);
    select('cargoDetAft', 2);
    expect(pedestalOutputs(state()).cargoWarningAft).toBe(true);
  });

  it('DISCH needs an ARMed compartment, spends the single bottle and puts out that compartment', () => {
    select('BATTERY', 1);
    state().setCargoSmoke('aft', true);
    select('cargoDischarge', 1);
    expect(state().fireProtection.cargoBottleDischarged).toBe(false);
    select('cargoArmAft', 1);
    expect(pedestalOutputs(state()).cargoArmedAft).toBe(true);
    select('cargoDischarge', 1);
    expect(pedestalOutputs(state()).cargoDischarged).toBe(true);
    advance(.2);
    expect(state().fireProtection.cargoSmoke.aft).toBe(false);
    expect(pedestalOutputs(state()).cargoWarningAft).toBe(false);
    // The bottle is gone: new smoke in the forward hold cannot be fought.
    state().setCargoSmoke('fwd', true); select('cargoArmFwd', 1); select('cargoDischarge', 1); advance(.2);
    expect(state().fireProtection.cargoSmoke.fwd).toBe(true);
  });
});

describe('other pedestal modules', () => {
  it('F/O audio panel has its own VHF 1 mic select and speaker', () => {
    select('BATTERY', 1);
    select('foTransmit', 1); select('foSpeaker', 1);
    expect(pedestalOutputs(state())).toMatchObject({ foTransmit: true, foSpeaker: true });
    expect(state().audio).toMatchObject({ radioTransmitOn: false, speakerOn: false });
  });

  it('weather radar mode, tilt and gain are selectable and clamped', () => {
    select('BATTERY', 1);
    select('wxrMode', 3); expect(pedestalOutputs(state()).wxrMode).toBe('MAP');
    expect(nextControlValue(state(), 'wxrMode', 3, 1)).toBe(0);
    select('wxrTilt', 40); expect(controls().wxrTilt).toBe(15);
    select('wxrGain', -2); expect(controls().wxrGain).toBe(0);
  });

  it('EVAC command lights EVAC and sounds the horn until HORN SHUTOFF; cancelling resets the shutoff', () => {
    select('BATTERY', 1);
    select('evacHornShutoff', 1); expect(controls().evacHornShutoff).toBe(0);
    select('evacCommand', 1);
    expect(pedestalOutputs(state())).toMatchObject({ evacLight: true, evacHorn: true });
    select('evacHornShutoff', 1);
    expect(pedestalOutputs(state())).toMatchObject({ evacLight: true, evacHorn: false });
    select('evacCommand', 0);
    expect(controls().evacHornShutoff).toBe(0);
    expect(pedestalOutputs(state()).evacLight).toBe(false);
  });

  it('pedestal light dimmers step within 0–10', () => {
    expect(nextControlValue(state(), 'pedFlood', 10, 1)).toBe(10);
    select('pedPanel', 3); expect(controls().pedPanel).toBe(3);
  });
});

describe('APU EGT and spring-loaded APU GEN', () => {
  it('EGT rises with APU generator and bleed load', () => {
    select('BATTERY', 1); select('APU_START', 2); advance(61);
    expect(aircraftApuEgt(state())).toBe(APU_IDLE_EGT);
    select('APU_GENERATOR', 1); select('APU_GENERATOR_2', 1);
    const loaded = aircraftApuEgt(state());
    expect(loaded).toBe(APU_IDLE_EGT + 70);
    select('apuBleed', 1);
    expect(aircraftApuEgt(state())).toBeGreaterThan(loaded);
  });
});
