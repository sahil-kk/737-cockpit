import { beforeEach, describe, expect, it } from 'vitest';
import { useAircraftStore } from '@/store/aircraftStore';
import { operateControl } from './controlBinding';

const s = () => useAircraftStore.getState();

describe('aft overhead ENGINE and SERVICE INTERPHONE controls', () => {
  beforeEach(() => useAircraftStore.setState(useAircraftStore.getInitialState(), true));

  it('EEC switches start ON (normal mode) and alternate to ALTN', () => {
    expect(s().overhead.controls).toMatchObject({ eec1: 1, eec2: 1 });
    operateControl(s(), 'eec1', 0);
    expect(s().overhead.controls.eec1).toBe(0);
    expect(s().overhead.controls.eec2).toBe(1);
    operateControl(s(), 'eec1', 1);
    expect(s().overhead.controls.eec1).toBe(1);
  });

  it('SERVICE INTERPHONE toggles OFF / ON', () => {
    expect(s().overhead.controls.serviceInterphone).toBe(0);
    operateControl(s(), 'serviceInterphone', 1);
    expect(s().overhead.controls.serviceInterphone).toBe(1);
  });
});
