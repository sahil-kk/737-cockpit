import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from '@/store/aircraftStore';
import { canvasSignature } from './displaySignature';
import { drawFrontDisplay } from './drawFrontDisplay';
import { frontPanelData } from './frontPanelData';

beforeEach(() => useAircraftStore.setState(structuredClone(initialAircraftState)));

describe('render performance guards', () => {
  it('does not notify subscribers when an update changes nothing (APU tick every frame)', () => {
    const listener = vi.fn();
    const unsubscribe = useAircraftStore.subscribe(listener);
    const before = useAircraftStore.getState();
    for (let i = 0; i < 60; i++) before.tickApu(1 / 60);
    expect(listener).not.toHaveBeenCalled();
    expect(useAircraftStore.getState()).toBe(before);
    before.toggleBattery();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('gives a display the same signature until what it shows changes', () => {
    const s = useAircraftStore.getState(); s.toggleBattery(); s.toggleGroundPower();
    const sign = (name: string) => canvasSignature(768, 768, c => drawFrontDisplay(c, name, frontPanelData(useAircraftStore.getState())));
    const pfd = sign('pfdLeft');
    useAircraftStore.getState().tickApu(.1);
    expect(sign('pfdLeft')).toBe(pfd);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:01Z')); const a = sign('clockCaptain');
    vi.setSystemTime(new Date('2026-01-01T10:00:02Z')); const b = sign('clockCaptain');
    vi.useRealTimers();
    expect(a).not.toBe(b);
  });
});
