import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import panels from './overhead-panels.json';
import { FUEL_PUMPS } from '@/simulation/systems/fuel';

interface Node { name: string; mesh?: number; children?: number[]; translation?: number[]; extras?: { controlId?: string; controlType?: string; detentAngles?: number[]; windowNumber?: number; seatSide?: string; apertureCorners?: number[][]; annunciator?: string; annunciatorStyle?: string; annunciatorAmberLegend?: boolean; annunciatorColor?: string; annunciatorText?: string; meterLegend?: boolean; key?: string; display?: string }; }
function glbNodes(path: string): Node[] {
  const buffer = readFileSync(path);
  expect(buffer.toString('ascii', 0, 4)).toBe('glTF');
  expect(buffer.readUInt32LE(4)).toBe(2);
  const length = buffer.readUInt32LE(12);
  return JSON.parse(buffer.toString('utf8', 20, 20 + length)).nodes;
}
describe('Blender runtime asset contract', () => {
  it('keeps door-warning glass black with separate amber legends and thin outlines', () => {
    const path = 'public/models/reference-overhead.glb';
    const nodes = glbNodes(path);
    const buffer = readFileSync(path);
    const document = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
    for (let index = 0; index < 11; index++) {
      const name = `DOOR_WARNING_${index}`;
      const lens = nodes.find(node => node.name === `STATIC_LENS_${name}`)!;
      expect(lens.extras?.annunciatorStyle).toBe('legendOnly');
      const material = document.materials[document.meshes[lens.mesh!].primitives[0].material];
      expect(Math.max(...material.pbrMetallicRoughness.baseColorFactor.slice(0, 3))).toBeLessThan(.02);
      expect(nodes.find(node => node.name === `STATIC_TEXT_${name}`)?.extras?.annunciatorAmberLegend).toBe(true);
      for (let edge = 0; edge < 4; edge++) {
        expect(nodes.some(node => node.name === `STATIC_BORDER_${name}_${edge}`)).toBe(true);
      }
    }
  });
  it('exports six front display units with unique controls and crew-facing screens', () => {
    const nodes = glbNodes('public/models/front-panel.glb');
    expect(nodes.some((node) => node.name === 'Front main panel')).toBe(false);
    for (const name of ['engine', 'systems', 'pfdLeft', 'pfdRight', 'ndLeft', 'ndRight', 'standby']) {
      expect(nodes.find((node) => node.name === `${name}_screen`)).toBeDefined();
      expect(nodes.find((node) => node.name === `${name}_screen`)?.extras?.display).toBe(name);
    }
    const ids = nodes.filter(node => node.extras?.controlId).map(node => node.extras!.controlId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['selectedSpeed', 'selectedHeading', 'selectedAltitude',
      'verticalSpeed', 'courseLeft', 'courseRight', 'baroLeft', 'baroRight', 'baroStandby',
      'rangeLeft', 'rangeRight', 'autopilot', 'flightDirectorFo',
      'gearLever', 'autobrakeSelector']));
    expect(ids).not.toContain('landingLights');
    for (const [momentary, latching] of [['changeover', 'n1'], ['spdIntv', 'levelChange'],
      ['altIntv', 'altHld']]) {
      const a = nodes.find(node => node.extras?.controlId === momentary)?.translation;
      const b = nodes.find(node => node.extras?.controlId === latching)?.translation;
      expect(a, momentary).toBeDefined(); expect(b, latching).toBeDefined();
      expect(Math.hypot(a![0] - b![0], a![1] - b![1])).toBeGreaterThan(.014);
    }
  });
  it('binds the reference overhead controls exactly once on the unified panel', () => {
    const nodes = glbNodes('public/models/reference-overhead.glb');
    const ids = nodes.filter((node) => node.extras?.controlId).map((node) => node.extras!.controlId!);
    expect(new Set(ids).size).toBe(ids.length);
    const overhead = new Set(['hydraulics', 'bleed', 'air-conditioning', 'pressurization',
      'anti-ice', 'window-heat', 'flight-controls', 'exterior-lights', 'engine-start',
      'panel-lighting']);
    for (const id of panels.filter((panel) => overhead.has(panel.id))
      .flatMap((panel) => panel.controls.map((control) => String(control[0])))) {
      const combined: Record<string, string> = { taxiLight: 'taxiMode',
        navigationLights: 'positionLightMode', strobe: 'positionLightMode' };
      expect(ids, id).toContain(combined[id] ?? id);
    }
    for (const id of ['BATTERY', 'STANDBY_POWER', 'GROUND_POWER',
       'BUS_TRANSFER', 'APU_START', 'APU_GENERATOR']) expect(ids, id).toContain(id);
    expect(ids).toEqual(expect.arrayContaining(['vhfNav', 'irsSource', 'fmcSource']));
    // This forward-overhead reference contains source routing, not the aft
    // IRS alignment controls or the separate oxygen panel.
    for (const id of ['irsLeft', 'irsRight', 'oxygen', 'passengerOxygen']) expect(ids).not.toContain(id);
    for (const pump of FUEL_PUMPS) expect(ids).not.toContain(pump);
    expect(nodes.some((node) => node.name === 'OVERHEAD_UNIFIED_BACKPLATE')).toBe(true);
    for (const name of ['SECTION_FUEL PUMPS', 'SECTION_ELECTRICAL',
      'SECTION_WINDOW HEAT', 'SECTION_BLEED AIR',
      'STATIC_ELECTRICAL_METER_GLASS', 'GAUGE_FACE_DUCT_PRESS',
      'STATIC_ROCKER_GEN_DISCONNECT_1', 'STATIC_ROCKER_GEN_DISCONNECT_2',
      'STATIC_DIAL_GEN_1', 'STATIC_DIAL_GEN_2',
      'STATIC_TOGGLE_WINDOW_HEAT_2', 'STATIC_TOGGLE_WINDOW_HEAT_3',
      'STATIC_DIGITAL_GLASS_FLT_ALT', 'STATIC_DIGITAL_GLASS_LAND_ALT',
      'GAUGE_FACE_CABIN_ALT']) {
      const node = nodes.find((candidate) => candidate.name === name);
      expect(node, name).toBeDefined();
      expect(node?.extras?.controlId, name).toBeUndefined();
    }
    expect(nodes.find((node) => node.name === 'CTRL_GROUND_POWER')?.extras?.controlType).toBe('toggle');
    expect(nodes.find((node) => node.name === 'CTRL_pressMode')?.extras?.controlType)
      .toBe('rotaryBinary');
    expect(nodes.find((node) => node.name === 'STATIC_LENS_PRESS_MANUAL')?.extras)
      .toMatchObject({ annunciator: 'PRESS_MANUAL', annunciatorColor: 'green' });
    // GEN 1/2 and APU GEN are spring-loaded to neutral.
    for (const id of ['GENERATOR_1','GENERATOR_2','APU_GENERATOR']) {
      expect(nodes.find(node=>node.extras?.controlId===id)?.extras).toMatchObject({controlType:'generatorCommand',commandLabels:['OFF','NEUTRAL','ON']});
    }
    for (const name of ['STATIC_TOGGLE_GEN_1_BUS','STATIC_TOGGLE_GEN_2_BUS']) {
      expect(nodes.some(node=>node.name===name)).toBe(false);
    }
    for (const name of ['STATIC_TOGGLE_APU_2_BUS',
      'STATIC_TOGGLE_RECIRC_0',
      'CIRCUIT_BREAKER_HOUSING', 'BUS_TRANSFER_ROUTING_PLATE',
      'RECORDER_TEST_LENS', 'SELECTOR_TICK_FWD_5',
      'ALT_HORN_CUTOUT_FACE', 'PRESSURIZATION_ALTITUDE_CHART']) {
      expect(nodes.some((node) => node.name === name), name).toBe(true);
    }
    // Static duplicates used to occupy live switch pivots and print a second OFF/ON row.
    for (const prefix of ['STATIC_TOGGLE_LIGHT_', 'STATIC_TOGGLE_FLT_CTRL_',
      'STATIC_TOGGLE_AIR_', 'STATIC_TOGGLE_HYD_PUMP_', 'STATIC_TOGGLE_BUS_GEN_',
      'STATIC_TOGGLE_ELEC_PANEL_', 'STATIC_TOGGLE_PRESS_MODE_',
      'STATIC_TOGGLE_OUTFLOW_VALVE', 'STATIC_DIAL_ENG_START_',
      'STATIC_DIAL_LAND_ALT_SELECTOR', 'STATIC_TOGGLE_WINDOW_HEAT_0',
      'STATIC_TOGGLE_WINDOW_HEAT_1']) {
      expect(nodes.some((node) => node.name.startsWith(prefix)), prefix).toBe(false);
    }
    expect(nodes.filter((node) => node.name.startsWith('METER_SEGMENT_'))).toHaveLength(105);
    expect(nodes.some((node) => node.name === 'ELECTRICAL_MAINT_BUTTON')).toBe(true);
    expect(nodes.some((node) => node.name === 'STATIC_PUSH_CAP_DC_METER')).toBe(false);
    expect(nodes.some((node) => node.name === 'BATTERY_RECESS')).toBe(true);
    for (const name of ['CIRCUIT_BREAKER_TITLE', 'PNEUMATIC_ROUTE_0', 'HYD_PUMP_PALE_TRAY',
      'CABIN_ALT_SECOND_NEEDLE', 'GAUGE_NUMBER_APU_EGT_0', 'GAUGE_FACE_OUTFLOW_POSITION',
      'NAV_NORMAL_VHF', 'WIPER_SETTINGS_LEFT', 'STATIC_LENS_APU_STATUS_0']) {
      expect(nodes.some(node => node.name === name), name).toBe(true);
    }
    for (const name of ['windowHeat1']) {
      expect(nodes.some((node) => node.name === `${name}_WASHER`), name).toBe(true);
      expect(nodes.some((node) => node.name === `${name}_STEM`), name).toBe(true);
      expect(nodes.some((node) => node.name === `${name}_IVORY_TIP`), name).toBe(true);
      expect(nodes.some((node) => node.name === `TIP_${name}`), name).toBe(false);
    }
    for (const name of ['LANDING_LIGHTS_COVER', 'runwayTurnoffLeft_IVORY_TIP',
      'runwayTurnoffRight_IVORY_TIP', 'taxiMode_IVORY_TIP', 'APU_START_IVORY_TIP',
      'STRIP_START_DIAL_start1', 'STRIP_START_DIAL_start2', 'STRIP_GRIP_ignitionSelector',
      'positionLightMode_IVORY_TIP', 'wingLight_IVORY_TIP', 'wheelWellLight_IVORY_TIP']) {
      expect(nodes.some(node => node.name === name), name).toBe(true);
    }
    for (const id of ['runwayTurnoffLeft', 'runwayTurnoffRight', 'taxiMode', 'APU_START',
      'logoLight', 'positionLightMode', 'beacon', 'wingLight', 'wheelWellLight']) {
      const angles = nodes.find(node => node.extras?.controlId === id)?.extras?.detentAngles;
      expect(angles, id).toBeDefined();
      expect((Math.max(...angles!) - Math.min(...angles!)) * 180 / Math.PI, id).toBeCloseTo(31, 8);
      expect(nodes.some(node => node.name === `${id}_WASHER`), id).toBe(true);
      expect(nodes.some(node => node.name === `STRIP_GRIP_${id}`), id).toBe(false);
      expect(nodes.some(node => node.name === `STRIP_SLOT_${id}`), id).toBe(false);
    }
    for (const [id, u, v] of [['STANDBY_POWER', .336, .469], ['GROUND_POWER', .336, .599],
      ['APU_GENERATOR', .310, .736], ['equipSupply', .471, .433], ['equipExhaust', .532, .433],
      ['emerExitLights', .510, .545]] as const) {
      const position = nodes.find(node => node.extras?.controlId === id)?.translation;
      expect(position, id).toBeDefined();
      expect(position![0]).toBeCloseTo((u - .5) * .40);
      expect(position![1]).toBeCloseTo((.5 - v) * .398);
    }
  });
  it('keeps the supplied photo and baked paint maps as durable comparison assets', () => {
    expect(readFileSync('assets/references/overhead/full-overhead-target.png').subarray(0, 8))
      .toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    for (const model of ['reference-overhead', 'fuel-pump-reference']) {
      const buffer = readFileSync(`public/models/${model}.glb`);
      const json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
      expect(json.images).toHaveLength(3);
      expect(json.materials.filter((mat: { pbrMetallicRoughness?: { baseColorTexture?: unknown } }) =>
        mat.pbrMetallicRoughness?.baseColorTexture).length).toBeGreaterThanOrEqual(3);
    }
  });
  it('exports one selectable lever and low-pressure lens per fuel pump', () => {
    const nodes = glbNodes('public/models/fuel-pump-reference.glb');
    const ids = nodes.filter((node) => node.extras?.controlId).map((node) => node.extras?.controlId);
    expect(ids).toHaveLength(7);
    expect(new Set(ids)).toEqual(new Set([...FUEL_PUMPS,'crossfeed']));
    for (const pump of FUEL_PUMPS) {
      expect(nodes.find((node) => node.name === `CTRL_${pump}`)?.children?.length).toBeGreaterThan(0);
      expect(nodes.some((node) => node.name === `${pump}_IVORY_TIP`), pump).toBe(true);
      expect(nodes.some((node) => node.name === `GRIP_${pump}`), pump).toBe(false);
      expect(nodes.find((node) => node.name === `ANN_${pump}_LOW_PRESSURE`)?.extras?.annunciator)
        .toBe(`${pump}_LOW_PRESSURE`);
      expect(nodes.find((node) => node.name === `${pump}_LOW_PRESSURE_legend`)?.extras?.annunciatorText)
        .toBe(`${pump}_LOW_PRESSURE`);
    }
    for (const name of ['FUEL_TEMP_BLACK_FACE', 'CROSSFEED_KNOB',
      'FUEL_TOP_FACE', 'FUEL_PUMPS_FACE', 'ANN_VALVE_OPEN']) {
      expect(nodes.some((node) => node.name === name), name).toBe(true);
    }
    expect(nodes.find((node) => node.name === 'CROSSFEED_KNOB')?.extras?.controlId).toBeUndefined();
    expect(nodes.find(node=>node.extras?.controlId==='crossfeed')?.extras).toMatchObject({controlType:'stripRotary',detentLabels:['CLOSED','OPEN']});
  });
  it('exports a complete authored enclosure and independent pilot displays', () => {
    const shell = glbNodes('public/models/cockpit-shell.glb');
    const names = new Set(shell.map((node) => node.name));
    for (const part of ['Cabin floor', 'Front instrument backing', 'Ceiling crown',
      'Rear cockpit partition', 'Captain side window pane', 'FirstOfficer side window pane',
      'Captain seat cushion', 'FirstOfficer seat cushion']) {
      expect(names.has(part), part).toBe(true);
    }
    expect([...names].filter((name) => name.startsWith('Front windshield pane') && !name.includes(' surround') && !name.includes(' reveal') && !name.includes(' gasket'))).toHaveLength(2);
    const windows = shell.filter(node => node.extras?.windowNumber);
    expect(windows).toHaveLength(6);
    for (const side of ['Captain', 'FirstOfficer']) {
      const panes = [1, 2, 3].map(number => windows.find(node =>
        node.extras?.seatSide === side && node.extras?.windowNumber === number)!);
      expect(panes.every(Boolean), side).toBe(true);
      expect(panes[0].extras!.apertureCorners![1]).toEqual(panes[1].extras!.apertureCorners![0]);
      expect(panes[0].extras!.apertureCorners![2]).toEqual(panes[1].extras!.apertureCorners![3]);
      expect(panes[1].extras!.apertureCorners![1]).toEqual(panes[2].extras!.apertureCorners![0]);
      expect(panes[1].extras!.apertureCorners![2]).toEqual(panes[2].extras!.apertureCorners![3]);
      for (const part of ['aft fixed window pane', 'windscreen lower cheek',
        'window sill transition', 'upper window shoulder 0', 'aft upper sidewall',
        'sliding window lower track', 'emergency rope access hatch', 'overhead housing cheek',
        'side-console shelf', 'side-console fascia', 'chart holder pocket',
        'roof speaker grille', 'window grab rail 0']) {
        expect(names.has(`${side} ${part}`), part).toBe(true);
      }
    }
    expect(names.has('Windshield vertical post 1')).toBe(false);
    expect(names.has('Windscreen centre structural pillar')).toBe(true);
    expect(names.has('Captain PFD glass')).toBe(false);
    expect(names.has('Glareshield front lip')).toBe(false);
    expect(shell.find((node) => node.name === 'DIMENSION_forward_overhead_length')).toBeDefined();
  });
  it('includes both wheel pivots and independently named rudder and toe-brake pedals', () => {
    const nodes = glbNodes('public/models/flight-controls.glb');
    const controls = nodes.filter((node) => node.extras?.controlId);
    for (const seat of ['Captain', 'FirstOfficer']) {
      for (const id of [`yoke${seat}`, ...['Left', 'Right'].flatMap((side) =>
        [`rudder${seat}${side}`, `brake${seat}${side}`])]) {
        expect(controls.find((node) => node.extras?.controlId === id)?.children?.length, id).toBeGreaterThan(0);
      }
      // Full-size: yoke axis 810 mm high, ~234 mm aft of the MIP (glTF -Z aft).
      // The wheel hangs from the column pitch pivot, 50 mm under the floor below the column.
      const pivot = nodes.find((node) => node.name === `${seat}_column_pitch_pivot`)?.translation ?? [0, 0, 0];
      const wheel = nodes.find((node) => node.name === `${seat}_wheel_roll_pivot`)?.translation ?? [0, 0, 0];
      expect(pivot[1]).toBeCloseTo(-.05);
      expect(pivot[1] + wheel[1]).toBeCloseTo(.81);
      expect(pivot[2] + wheel[2]).toBeCloseTo(-.2336, 3);
      expect(nodes.find((node) => node.name === `${seat}_pedal_track`)?.translation?.[1]).toBeCloseTo(.064);
    }
  });
  it('exports a complete CDU keypad with unique selectable key roots and a display plane', () => {
    const nodes = glbNodes('public/models/centre-cdu.glb');
    const keys = nodes.filter((node) => node.extras?.key);
    expect(keys).toHaveLength(71);
    expect(new Set(keys.map((node) => node.extras!.key)).size).toBe(71);
    for (const key of [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 'EXEC', 'CLR', 'RTE', 'INIT_REF',
      ...Array.from({ length: 6 }, (_, i) => `L${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `R${i + 1}`)]) {
      expect(keys.find((node) => node.extras?.key === key)?.children?.length, key).toBeGreaterThan(0);
    }
    expect(nodes.filter((node) => node.extras?.display === 'cdu')).toHaveLength(1);
  });
  it('preserves panel roots, pivot parents and selectable meshes for every control', () => {
    const nodes = glbNodes('public/models/overhead-systems.glb');
    for (const panel of panels) {
      const root = nodes.find((node) => node.name === 'PANEL_' + panel.id);
      expect(root, panel.id).toBeDefined();
      const descendants: Node[] = [];
      const visit = (node: Node) => { descendants.push(node); node.children?.forEach((i) => visit(nodes[i])); };
      visit(root!);
      for (const [controlId] of panel.controls) {
        const pivot = descendants.find((node) => node.extras?.controlId === controlId);
        expect(pivot?.children?.length, String(controlId)).toBeGreaterThan(0);
      }
      for (const [output] of panel.lamps) {
        expect(descendants.some((node) => node.extras?.annunciator === output), output).toBe(true);
      }
    }
  });
});
