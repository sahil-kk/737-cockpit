import { beforeEach, describe, expect, it } from 'vitest';
import { initialAircraftState } from '@/simulation/AircraftState';
import { useAircraftStore } from '@/store/aircraftStore';
import { frontPanelData } from './frontPanelData';
import { drawFrontDisplay } from './drawFrontDisplay';
import { controlValue, nextControlValue, operateControl } from './controlBinding';

const snapshot = () => frontPanelData(useAircraftStore.getState());
// Instructor fast alignment with a correct present position keeps these legacy
// sequences short; latitude-dependent alignment is covered in irsRealTime.test.ts.
beforeEach(() => useAircraftStore.setState({ ...structuredClone(initialAircraftState), environment: { ...initialAircraftState.environment, irsFastAlign: true, irsEnteredPosition: { latitude: initialAircraftState.environment.latitude, longitude: initialAircraftState.environment.longitude } } }));

describe('front-panel / overhead integration', () => {
  it('keeps first-officer flight director independent and gates each indication on AC', () => {
    const strings: string[] = [];
    const ctx = new Proxy({ canvas: { width: 768, height: 768 },
      fillText: (s: string) => strings.push(s) }, {
      get(target, key) { return key in target ? target[key as keyof typeof target] : () => {}; },
    }) as unknown as CanvasRenderingContext2D;
    const s = useAircraftStore.getState();
    s.setOverhead('flightDirectorFo', 1);
    s.setOverhead('hdgSel', 1);
    expect(snapshot().outputs.flightDirectorFo).toBe(false);
    s.toggleGroundPower();
    expect(snapshot().outputs).toMatchObject({ flightDirector: false,
      flightDirectorFo: true, hdgSel: true });
    drawFrontDisplay(ctx, 'pfdLeft', snapshot()); expect(strings).not.toContain('FD');
    expect(strings).not.toContain('HDG SEL');
    strings.length = 0; drawFrontDisplay(ctx, 'pfdRight', snapshot()); expect(strings).toContain('FD');
    expect(strings).toContain('HDG SEL');
    s.setOverhead('flightDirectorFo', 0);
    expect(snapshot().outputs).toMatchObject({ flightDirectorFo: false, hdgSel: false });
  });
  it('binds independent MCP courses and standby baro while keeping V/S a selection', () => {
    const strings: string[] = [];
    const ctx = new Proxy({ canvas: { width: 768, height: 768 },
      fillText: (s: string) => strings.push(s) }, {
      get(target, key) { return key in target ? target[key as keyof typeof target] : () => {}; },
    }) as unknown as CanvasRenderingContext2D;
    const s = useAircraftStore.getState();
    s.toggleBattery(); s.toggleGroundPower(); s.setStandbyPowerMode('AUTO');
    operateControl(s, 'courseLeft', nextControlValue(s, 'courseLeft', 0, 1, true));
    operateControl(s, 'courseRight', nextControlValue(s, 'courseRight', 0));
    operateControl(s, 'verticalSpeed', nextControlValue(s, 'verticalSpeed', 0));
    operateControl(s, 'baroStandby', nextControlValue(s, 'baroStandby', 1013));
    expect(snapshot().controls).toMatchObject({ courseLeft: 359, courseRight: 1,
      verticalSpeed: 100, baroLeft: 1013, baroStandby: 1014 });
    for (const [display, expected] of [['mcp_courseLeft', '359'], ['mcp_courseRight', '001'],
      ['standby', '1014 HPA'], ['pfdLeft', '1013 HPA']]) {
      strings.length = 0;
      drawFrontDisplay(ctx, display, snapshot());
      expect(strings, display).toContain(expected);
    }
    // Like the real MCP, the V/S window stays blank until V/S mode is engaged.
    strings.length = 0; drawFrontDisplay(ctx, 'mcp_verticalSpeed', snapshot()); expect(strings).toEqual([]);
    s.setOverhead('flightDirector', 1); s.setOverhead('vs', 1);
    drawFrontDisplay(ctx, 'mcp_verticalSpeed', snapshot()); expect(strings).toContain('100');
    s.setOverhead('vs', 0); s.setOverhead('flightDirector', 0);
    strings.length = 0; s.toggleGroundPower();
    drawFrontDisplay(ctx, 'mcp_courseLeft', snapshot()); expect(strings).toEqual([]);
    drawFrontDisplay(ctx, 'standby', snapshot()); expect(strings).toContain('1014 HPA');
  });
  it('advances gear and autobrake selector detents without claiming gear movement or braking', () => {
    const s = useAircraftStore.getState();
    expect(snapshot()).toMatchObject({ gearSelection: 'DOWN', autobrakeSelection: 'OFF' });
    operateControl(s, 'gearLever', nextControlValue(s, 'gearLever', controlValue(useAircraftStore.getState(), 'gearLever')));
    expect(snapshot().gearSelection).toBe('OFF');
    operateControl(s, 'gearLever', nextControlValue(s, 'gearLever', controlValue(useAircraftStore.getState(), 'gearLever')));
    expect(snapshot().gearSelection).toBe('UP');
    expect(nextControlValue(s, 'gearLever', 2)).toBe(2);
    operateControl(s, 'gearLever', nextControlValue(s, 'gearLever', 2, 1, true));
    expect(snapshot().gearSelection).toBe('OFF');
    operateControl(s, 'autobrakeSelector', nextControlValue(s, 'autobrakeSelector', 1));
    expect(snapshot().autobrakeSelection).toBe('1');
    expect(nextControlValue(s, 'autobrakeSelector', 5)).toBe(5);
    expect(s.flightControls.brakes).toEqual([0, 0]);
  });
  it('distinguishes battery DC from ground/APU AC power and blacks out after loss', () => {
    const s = useAircraftStore.getState();
    expect(snapshot().powered).toBe(false);
    s.toggleBattery();
    s.setStandbyPowerMode('AUTO');
    expect(snapshot().standbyPowered).toBe(true);
    expect(snapshot().powered).toBe(false);
    s.toggleGroundPower(); expect(snapshot().powered).toBe(true);
    s.toggleGroundPower(); expect(snapshot().powered).toBe(false);
    s.setApuSwitch(true); s.tickApu(60); s.toggleApuGenerator();
    expect(snapshot().powered).toBe(true);
    s.setOverhead('fireApu', 1); expect(snapshot().powered).toBe(false);
  });
  it('shows hydraulic pressure only with an actual pump power source', () => {
    const s = useAircraftStore.getState();
    s.setOverhead('hydElec1', 1);
    expect(snapshot().outputs.hydPressureA).toBe(0);
    s.toggleGroundPower();
    expect(snapshot().outputs.hydPressureA).toBe(3000);
    expect(snapshot().outputs.hydPressureB).toBe(0);
    s.setOverhead('hydElec1', 0); expect(snapshot().outputs.hydPressureA).toBe(0);
  });
  it('follows APU bleed, isolation and pack prerequisites rather than just switch positions', () => {
    const s = useAircraftStore.getState();
    s.toggleBattery(); s.toggleGroundPower(); s.setOverhead('pack2', 1);
    expect(snapshot().outputs.pack2).toBe(false);
    s.setApuSwitch(true); s.tickApu(60); s.setOverhead('apuBleed', 1);
    expect(snapshot().outputs.ductPressure).toBe(35);
    expect(snapshot().outputs.pack2).toBe(true);
    s.setOverhead('isolation', 0); expect(snapshot().outputs.pack2).toBe(false);
    s.setOverhead('apuBleed', 0); expect(snapshot().outputs.ductPressure).toBe(0);
  });
  it('reports empty-tank pump low pressure and independent left/right engine indications', () => {
    const s = useAircraftStore.getState();
    s.toggleGroundPower(); s.toggleFuelPump('CENTER_FWD'); s.toggleFuelPump('LEFT_FWD');
    expect(snapshot().pumps.find(p => p.id === 'CENTER_FWD')?.pressure).toBe(false);
    expect(snapshot().pumps.find(p => p.id === 'LEFT_FWD')?.pressure).toBe(true);
    expect(snapshot().masterCaution).toBe(true);
    s.toggleBattery(); s.setApuSwitch(true); s.tickApu(60); s.setOverhead('apuBleed', 1);
    s.setOverhead('start1', 1); s.tickSystems(20); s.setOverhead('fuel1', 1); s.tickSystems(35);
    expect(snapshot().n2[0]).toBeGreaterThanOrEqual(55);
    expect(snapshot().n1[0]).toBe(22); expect(snapshot().n1[1]).toBe(0);
    // N1 follows the spooling N2, so a thrust change takes a few seconds.
    s.setThrottle(0, 50); expect(snapshot().n1[0]).toBe(22);
    s.tickSystems(10); expect(snapshot().n1[0]).toBeCloseTo(61, 5);
    s.setOverhead('fuel1', 0); expect(snapshot().fuelFlow[0]).toBe(0);
    s.setOverhead('fire1', 1); expect(snapshot().egt[0]).toBeGreaterThan(20); // still hot: cools over a minute
    expect(snapshot().totalFuel).toBeLessThan(5000);
    // Engine start, thrust change and 71 s of APU burn.
    expect(snapshot().totalFuel).toBeGreaterThan(4990);
    expect(snapshot().totalFuel).toBe(Object.values(useAircraftStore.getState().fuel.tankKg).reduce((sum,kg)=>sum+kg,0));
  });
  it('keeps unsimulated flight data unavailable after IRS alignment', () => {
    const s = useAircraftStore.getState();
    s.toggleGroundPower(); s.setOverhead('irsLeft', 2); s.tickSystems(60);
    expect(snapshot().irs).toEqual([true, false]);
    expect(snapshot().airspeed).toBeNull(); expect(snapshot().attitude).toBeNull();
  });
  it('renders changed system values and clears the display when power is removed', () => {
    const strings: string[] = [];
    const ctx = new Proxy({ canvas: { width: 768, height: 768 },
      fillText: (s: string) => strings.push(s) }, {
      get(target, key) { return key in target ? target[key as keyof typeof target] : () => {}; },
    }) as unknown as CanvasRenderingContext2D;
    const s = useAircraftStore.getState();
    drawFrontDisplay(ctx, 'systems', snapshot()); expect(strings).toEqual([]);
    s.toggleGroundPower(); s.setOverhead('hydElec2', 1);
    drawFrontDisplay(ctx, 'systems', snapshot()); expect(strings).toContain('3000');
    expect(strings).toContain('0 PSI'); expect(strings).toContain('PACK R OFF');
    strings.length = 0; s.toggleGroundPower(); drawFrontDisplay(ctx, 'systems', snapshot());
    expect(strings).toEqual([]);
  });
});
