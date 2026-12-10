import { beforeEach, describe, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from '@/store/aircraftStore';
import { overheadOutputs } from '@/simulation/systems/overhead';
import { controlValue, nextControlValue, operateControl } from './controlBinding';

beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));
const select = (id: string, value: number) => operateControl(useAircraftStore.getState(), id, value);
const outputs = () => overheadOutputs(useAircraftStore.getState());

describe('reference lower overhead controls', () => {
  it('requires APU START, not just ON, and returns its indication to ON after startup', () => {
    const s = useAircraftStore.getState();
    s.toggleBattery();
    select('APU_START', 1);
    expect(useAircraftStore.getState().electrical.apuPhase).toBe('off');
    select('APU_START', 2);
    expect(controlValue(useAircraftStore.getState(), 'APU_START')).toBe(2);
    s.tickApu(60);
    expect(controlValue(useAircraftStore.getState(), 'APU_START')).toBe(1);
    select('APU_START', 0);
    expect(useAircraftStore.getState().electrical.apuPhase).toBe('off');
  });
  it('combines position/strobe selections while respecting AC/DC power', () => {
    select('positionLightMode', 2);
    expect(outputs()).toMatchObject({ navigationLights: false, strobe: false });
    useAircraftStore.getState().toggleBattery();
    expect(outputs()).toMatchObject({ navigationLights: true, strobe: false });
    useAircraftStore.getState().toggleGroundPower();
    expect(outputs()).toMatchObject({ navigationLights: true, strobe: true });
    select('positionLightMode', 1);
    expect(outputs()).toMatchObject({ navigationLights: true, strobe: false });
    select('positionLightMode', 0);
    expect(outputs()).toMatchObject({ navigationLights: false, strobe: false });
  });

  it('retains independent runway turnoff selections and live wing/wheel switches', () => {
    const s = useAircraftStore.getState();
    s.toggleGroundPower();
    select('runwayTurnoffLeft', 1); select('runwayTurnoffRight', 1);
    select('runwayTurnoffLeft', 0);
    expect(controlValue(useAircraftStore.getState(), 'runwayTurnoffRight')).toBe(1);
    expect(outputs().runwayTurnoff).toBe(true);
    select('runwayTurnoffRight', 0);
    expect(outputs().runwayTurnoff).toBe(false);
    select('wingLight', 1); select('wheelWellLight', 1); select('taxiMode', 2);
    expect(outputs()).toMatchObject({ wingLight: true, wheelWellLight: true, taxiLight: true });
  });

  it('cycles starter detents but only GRD supplies starter rotation', () => {
    const s = useAircraftStore.getState();
    s.toggleBattery(); s.setApuSwitch(true); s.tickApu(60); s.setOverhead('apuBleed', 1);
    for (const detent of [0, 2, 3]) {
      select('start1', detent); s.tickSystems(1);
      expect(useAircraftStore.getState().overhead.n2[0]).toBe(0);
    }
    select('start1', 1); s.tickSystems(1);
    expect(useAircraftStore.getState().overhead.n2[0]).toBeGreaterThan(0);
    expect(nextControlValue(s, 'start1', 3)).toBe(0);
    expect(nextControlValue(s, 'ignitionSelector', 0, 1, true)).toBe(2);
  });
});
