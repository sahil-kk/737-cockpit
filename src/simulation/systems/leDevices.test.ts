import { beforeEach, describe, expect, it } from 'vitest';
import { useAircraftStore } from '@/store/aircraftStore';
import { leDeviceLights } from './leDevices';

const s = () => useAircraftStore.getState();

describe('LE DEVICES annunciator', () => {
  beforeEach(() => useAircraftStore.setState(useAircraftStore.getInitialState(), true));

  const lit = () => {
    const l = leDeviceLights(s());
    return { flapsFull: l.flaps.every(f => f.fullExtended), slatsExt: l.slats.every(f => f.extended),
      slatsFull: l.slats.every(f => f.fullExtended), any: [...l.flaps, ...l.slats].some(f => f.transit || f.extended || f.fullExtended) };
  };

  it('stays dark without power or system B pressure', () => {
    s().setFlapIndex(4);
    expect(lit().any).toBe(false);
    s().toggleBattery(); s().toggleGroundPower();
    expect(lit().any).toBe(false);
  });

  it('flaps 1-5: Krueger flaps FULL EXT, slats EXT; flaps 10+: slats FULL EXT', () => {
    s().toggleBattery(); s().toggleGroundPower(); s().setOverhead('hydElec2', 1);
    expect(lit().any).toBe(false);
    s().setFlapIndex(1);
    expect(lit()).toMatchObject({ flapsFull: true, slatsExt: true, slatsFull: false });
    s().setFlapIndex(4);
    expect(lit()).toMatchObject({ flapsFull: true, slatsExt: false, slatsFull: true });
    s().setFlapIndex(0);
    expect(lit().any).toBe(false);
  });
});
