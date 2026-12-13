import { beforeEach, describe, expect, it } from 'vitest';
import { useAircraftStore } from '@/store/aircraftStore';
import { applyNightLightingDefaults, deckLightLevels } from './deckLighting';
import { operateControl } from './panels/controlBinding';

const s = () => useAircraftStore.getState();

describe('flight-deck lighting controls', () => {
  beforeEach(() => useAircraftStore.setState(useAircraftStore.getInitialState(), true));

  it('dome, pedestal flood and pedestal panel light only with DC power', () => {
    s().setOverhead('domeWhite', 2); s().setOverhead('pedFlood', 10); s().setOverhead('pedPanel', 5);
    expect(deckLightLevels(s())).toEqual({ dome: 0, pedestalFlood: 0, pedestalPanel: 0 });
    s().toggleBattery();
    expect(deckLightLevels(s())).toEqual({ dome: 1, pedestalFlood: 1, pedestalPanel: .5 });
  });

  it('DOME WHITE takes OFF / DIM / BRIGHT only', () => {
    operateControl(s(), 'domeWhite', 1); expect(s().overhead.controls.domeWhite).toBe(1);
    operateControl(s(), 'domeWhite', 2); expect(s().overhead.controls.domeWhite).toBe(2);
    operateControl(s(), 'domeWhite', 1.5); expect(s().overhead.controls.domeWhite).toBe(2);
    operateControl(s(), 'domeWhite', 5); expect(s().overhead.controls.domeWhite).toBe(2);
  });

  it('night turns on dome DIM and flood 4/10 but keeps the crew\'s settings', () => {
    applyNightLightingDefaults('day');
    expect(s().overhead.controls).toMatchObject({ domeWhite: 0, pedFlood: 0 });
    applyNightLightingDefaults('night');
    expect(s().overhead.controls).toMatchObject({ domeWhite: 1, pedFlood: 4 });
    s().setOverhead('domeWhite', 2); s().setOverhead('pedFlood', 9);
    applyNightLightingDefaults('night');
    expect(s().overhead.controls).toMatchObject({ domeWhite: 2, pedFlood: 9 });
  });
});
