"""Reference-guided, cohesive 737-style overhead panel (original geometry).

Run: blender --background --python scripts/blender/build_reference_overhead.py
The supplied photograph guides layout, palette and hardware; the painted
textures are procedurally authored, not crops of the supplied photograph.
Unimplemented reference hardware is visually inert (no CTRL metadata).
"""
from pathlib import Path
import json
import math
import os
import random
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from toggle_geometry import build_toggle, lathe, TOGGLE_DETENT_ANGLE
from annunciator_style import AMBER_FACE, AMBER_LEGEND, AMBER_BORDER, bold_legend_font, outline
from paint_texture import weathered_paint

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = .63
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*color, 1)
        bsdf.inputs['Emission Strength'].default_value = emission
    return mat


DARK = material('Weathered charcoal', (.18, .195, .205))
MID = material('Overhead slate grey', (.23, .245, .255))
PALE = material('Pale fuel and pneumatic inserts', (.74, .75, .73))
ROUTE = material('Bus transfer milled alloy', (.37, .39, .39), .15)
RIM = material('Recessed black', (.018, .022, .026), .22)
BLACK_TOGGLE = material('Black standby toggle grip', (.006, .006, .006))
STEEL = material('Satin toggle ferrules', (.32, .33, .33), .66)
IVORY = material('Warm ivory grip', (.70, .70, .66))
WHITE = material('Engraved white legends', (.86, .87, .85), emission=.15)
INK = material('Black screenprint on pale sections', (.046, .054, .058))
GUARD = material('Safety red covers', (.52, .017, .012))
BLUE = material('Blue annunciator off', (.025, .055, .12), emission=.08)
AMBER = material('Amber annunciator black glass', AMBER_FACE)
AMBER_TEXT = material('Amber backlit legends', AMBER_LEGEND, emission=1.5)
AMBER_OUTLINE = material('Amber lens outline', AMBER_BORDER, emission=.65)
ANNUNCIATOR_FONT = bold_legend_font()
GREEN_TEXT = material('Green metering digits', (.08, .69, .13), emission=.52)
RED_LENS = material('Inactive recorder red indicator', (.38, .022, .019), emission=.12)
GREEN_LENS = material('Inactive manual mode green lens', (.028, .19, .047), emission=.10)
DISPLAY = material('Unlit indicator glass', (.008, .019, .019))


for paint, tint, seed in ((DARK, (.18,.195,.205), 17),
                          (MID, (.23,.245,.255), 29),
                          (PALE, (.74,.75,.73), 43)):
    weathered_paint(paint, tint, seed, ROOT)


def box(name, size, pos, mat, bevel=.001):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Soft edges', 'BEVEL')
        mod.width = min(bevel, min(size) * .35)
        mod.segments = 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def panel_prism(name, outline, center_y, depth, mat, bevel=.001):
    """A flat, solid X/Z plate with clipped lower corners."""
    vertices = [(x, center_y-depth/2, z) for x, z in outline]
    vertices += [(x, center_y+depth/2, z) for x, z in outline]
    count = len(outline)
    faces = [tuple(range(count-1, -1, -1)), tuple(range(count, 2*count))]
    faces += [(i, (i+1) % count, (i+1) % count+count, i+count)
              for i in range(count)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    modifier = obj.modifiers.new('Edge radii', 'BEVEL')
    modifier.width = bevel
    modifier.segments = 3
    obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def cylinder(name, radius, depth, pos, mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=depth,
                                        location=pos, rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def trace(name, u0, v0, u1, v1):
    x0, z0 = xcoord(u0), zcoord(v0)
    x1, z1 = xcoord(u1), zcoord(v1)
    dx, dz = x1-x0, z1-z0
    obj = box(name, (.00055, .0005, math.hypot(dx, dz)),
              ((x0+x1)/2, -.0115, (z0+z1)/2), STEEL, 0)
    obj.rotation_euler.y = math.atan2(-dx, dz)


def empty(name, position):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    return obj


# Boeing panel lettering is a geometric Futura-style face, heavier and larger
# than Blender's default font: Jost (SIL OFL, assets/fonts) is the open stand-in.
# Small detent words were about half the reference's height; headings close.
PANEL_FONT_PATH = ROOT / 'assets/fonts/Jost-Medium.ttf'
PANEL_FONT = bpy.data.fonts.load(str(PANEL_FONT_PATH)) if PANEL_FONT_PATH.exists() else None


def panel_size(size):
    return size * (1.12 if size < .0026 else 1.06 if size <= .0032 else 1.0)


def legend(name, content, x, z, size=.0042, y=-.014, mat=WHITE, font=None):
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body = content
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    if font is not None:
        curve.size = size
        curve.font = font
        curve.space_line = .90
    elif PANEL_FONT is not None and not name.startswith('STATIC_DIGITAL_SEGMENTS'):
        # Blender fits Jost's tall ascent+descent (1.445 em) into the size, so
        # its caps come out ~0.69x the default font's: compensate.
        curve.size = panel_size(size) * 1.42
        curve.font = PANEL_FONT
        curve.space_line = .92
        # Coarser glyph curves: the default resolution doubled the GLB size.
        curve.resolution_u = 3
    else:
        curve.size = size
    curve.extrude = .00008
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    # Put the etched letters in front of the raised section face (-Y is out).
    obj.location = (x, y, z)
    obj.rotation_euler.x = math.pi / 2
    curve.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    return obj


WIDTH, HEIGHT = .40, .398


def xcoord(u):
    return (u - .5) * WIDTH


def zcoord(v):
    return (.5 - v) * HEIGHT


def selector_outline(x, z, radius=.008):
    # Rounded shoulder and rounded tapered foot, not an octagonal flat paddle.
    points = [(x+radius*math.cos(i*math.pi/16), z+.002+radius*math.sin(i*math.pi/16)) for i in range(17)]
    points += [(x+radius*.52*math.cos(math.pi+i*math.pi/12),
                z-.006+radius*.52*math.sin(math.pi+i*math.pi/12)) for i in range(13)]
    return points


def horizontal_grip(name, parent):
    handle = lathe(name, [(-.011, 0), (-.010, .002), (-.008, .0038),
                   (-.005, .0042), (.005, .0042), (.008, .0038), (.010, .002), (.011, 0)],
                   parent, IVORY, 1)
    handle.rotation_euler.z = math.pi/2
    handle.location.y = -.008
    return handle


def navigation_toggle(name, pivot, x, z):
    """One sideways ivory toggle. The photo overlays three travel positions,
    not a wide paddle or three simultaneously mounted handles."""
    cylinder('NAV_SOCKET_'+name, .0053, .002, (x, -.013, z), RIM)
    cylinder('NAV_RING_'+name, .0043, .0013, (x, -.0145, z), STEEL)
    stem = cylinder('NAV_STEM_'+name, .0013, .010, (0, -.005, 0), STEEL)
    stem.parent = pivot
    lathe('NAV_IVORY_TIP_'+name,
          [(.009, 0), (.010, .002), (.0115, .0035), (.014, .0042),
           (.017, .0042), (.0195, .0035), (.021, .002), (.0215, 0)],
          pivot, IVORY, 1)


panel_prism('OVERHEAD_UNIFIED_BACKPLATE',
            [(-WIDTH/2-.0045, HEIGHT/2+.0045),
             (WIDTH/2+.0045, HEIGHT/2+.0045),
             (WIDTH/2+.0045, zcoord(.90)),
             (xcoord(.96), -HEIGHT/2-.0045),
             (xcoord(.04), -HEIGHT/2-.0045),
             (-WIDTH/2-.0045, zcoord(.90))], .012, .018, RIM, .003)
panel_prism('OVERHEAD_UNIFIED_FACE',
            [(-WIDTH/2, HEIGHT/2), (WIDTH/2, HEIGHT/2),
             (WIDTH/2, zcoord(.90)), (xcoord(.96), -HEIGHT/2),
             (xcoord(.04), -HEIGHT/2), (-WIDTH/2, zcoord(.90))],
            .001, .011, DARK, .001)

# Rectangles and proportions follow the supplied image: left IRS/nav/fuel,
# centre electrical, narrow lighting strip, window/heat/hydraulic, right air.
sections = [
    ('FLT CONTROL', 0, 0, .22, .31, MID),
    ('NAVIGATION', 0, .31, .22, .55, DARK),
    ('FUEL PUMPS', 0, .55, .22, .90, RIM),
    ('ELECTRICAL', .22, 0, .45, .40, MID),
    ('STANDBY POWER', .22, .40, .45, .55, MID),
    ('BUS TRANSFER / APU', .22, .55, .45, .78, MID),
    ('APU / WIPER', .22, .78, .45, .90, MID),
    ('PANEL LIGHTS', .45, 0, .55, .385, DARK),
    ('EQUIP COOLING', .45, .385, .55, .490, DARK),
    ('EMERGENCY', .45, .490, .55, .590, DARK),
    ('SIGNS / CALL', .45, .590, .55, .745, DARK),
    ('WIPER', .45, .745, .55, .90, DARK),
    ('WINDOW HEAT', .55, 0, .78, .22, MID),
    ('ANTI-ICE', .55, .22, .78, .36, DARK),
    ('HYDRAULICS', .55, .36, .78, .486, MID),
    ('DOOR ANNUNCIATORS', .55, .486, .78, .576, MID),
    ('VOICE RECORDER', .55, .576, .78, .662, DARK),
    ('CABIN PRESSURE', .55, .662, .78, .90, DARK),
    ('AIR TEMP', .78, 0, 1, .32, MID),
    ('BLEED AIR', .78, .32, 1, .60, PALE),
    ('PRESSURIZATION', .78, .60, 1, .90, MID),
    ('LIGHTS / ENGINE START', 0, .90, 1, 1, MID),
]
for name, u0, v0, u1, v1, mat in sections:
    if name == 'LIGHTS / ENGINE START':
        panel_prism('SECTION_' + name,
                    [(xcoord(.002), zcoord(v0+.002)),
                     (xcoord(.998), zcoord(v0+.002)),
                     (xcoord(.958), zcoord(v1-.002)),
                     (xcoord(.042), zcoord(v1-.002))],
                    -.007, .005, mat)
    else:
        box('SECTION_' + name, ((u1-u0)*WIDTH-.001, .005, (v1-v0)*HEIGHT-.001),
            (xcoord((u0+u1)/2), -.007, zcoord((v0+v1)/2)), mat, .001)
    if name not in ('BUS TRANSFER / APU', 'LIGHTS / ENGINE START', 'APU / WIPER',
                    'DOOR ANNUNCIATORS', 'VOICE RECORDER', 'CABIN PRESSURE',
                    'SIGNS / CALL', 'WIPER', 'PANEL LIGHTS', 'HYDRAULICS', 'ELECTRICAL',
                    'STANDBY POWER', 'EMERGENCY', 'WINDOW HEAT', 'AIR TEMP', 'BLEED AIR',
                    'PRESSURIZATION', 'ANTI-ICE'):
        legend('TITLE_' + name, name, xcoord(.075 if name == 'FLT CONTROL' else (u0+u1)/2), zcoord(v0+.014),
               .0038 if name == 'NAVIGATION' else .0034 if name == 'FLT CONTROL' else .0042 if u1-u0 > .15 else .0033,
               mat=INK if mat == PALE else WHITE)
    # Fasteners and seam detail belong to each independently mounted sub-panel.
    for u in ((.05, .95) if name == 'LIGHTS / ENGINE START' else (u0+.011, u1-.011)):
        for v in (v0+.012, v1-.012):
            cylinder('Section screw ' + name, .0019, .0017,
                     (xcoord(u), -.011, zcoord(v)), STEEL)
            box('Screw slot ' + name, (.0027, .0004, .00045),
                (xcoord(u), -.0121, zcoord(v)), RIM, 0)

controls = [
    # IRS / navigation left column.
    ('vhfNav', '', .057, .361, 'navigationToggle'),
    ('irsSource', '', .165, .361, 'navigationToggle'),
    ('fmcSource', '', .165, .425, 'navigationToggle'),
    ('flightControlA', '', .054, .065, 'rocker'),
    ('flightControlB', '', .092, .065, 'rocker'),
    ('yawDamper', '', .065, .292, 'toggle'),
    # Electrical middle column.
    ('BATTERY', '', .274, .350, 'batterySwitch'),
    ('STANDBY_POWER', '', .336, .469, 'standbySelector'),
    ('GROUND_POWER', '', .336, .599, 'toggle'),
    ('BUS_TRANSFER', '', .337, .656, 'horizontal'),
    ('APU_GENERATOR', '', .310, .736, 'generatorCommand'),
    ('GENERATOR_1', '', .260, .736, 'generatorCommand'),
    ('GENERATOR_2', '', .409, .736, 'generatorCommand'),
    # Window heat, anti-ice and hydraulics.
    ('windowHeat1', '', .622, .089, 'toggle'),
    ('windowHeat2', '', .702, .089, 'toggle'),
    ('probeHeat', '', .641, .150, 'toggle'),
    ('wingIce', '', .612, .324, 'toggle'),
    ('engineIce1', '', .685, .324, 'toggle'),
    ('engineIce2', '', .733, .324, 'toggle'),
    ('hydEng1', '', .595, .451, 'toggle'),
    ('hydElec1', '', .635, .451, 'toggle'),
    ('hydElec2', '', .695, .451, 'toggle'),
    ('hydEng2', '', .737, .451, 'toggle'),
    # Narrow illumination strip, air conditioning and bleed.
    ('brightness', '', .502, .280, 'rotary'),
    ('equipSupply', '', .471, .433, 'toggle'),
    ('equipExhaust', '', .532, .433, 'toggle'),
    ('emerExitLights', '', .510, .545, 'guardedSwitch'),
    ('noSmoking', '', .477, .627, 'toggle'),
    ('fastenBelts', '', .530, .627, 'toggle'),
    ('trimAir', '', .889, .169, 'toggle'),
    ('pack1', '', .814, .461, 'toggle'),
    ('pack2', '', .963, .461, 'toggle'),
    ('isolation', '', .886, .480, 'toggle'),
    ('bleed1', '', .814, .575, 'toggle'),
    ('apuBleed', '', .870, .575, 'toggle'),
    ('bleed2', '', .963, .575, 'toggle'),
    ('cabinTemp', '', .890, .253, 'rotary'),
    ('landingAltitude', '', .847, .800, 'rotary'),
    ('pressMode', '', .942, .794, 'rotaryBinary'),
    ('outflow', '', .942, .735, 'rotary'),
    # The lower light/start strip is authored separately from the reference crop.
]
numeric = {control[0]: control[2:] for panel in json.loads(
    (ROOT / 'src/cockpit/panels/overhead-panels.json').read_text()) for control in panel['controls'] if len(control) > 2}
for identifier, label, u, v, kind in controls:
    x, z = xcoord(u), zcoord(v)
    pivot = empty('CTRL_' + identifier, (x, -.016, z))
    pivot['controlId'] = identifier
    pivot['controlType'] = kind
    if identifier in numeric:
        pivot['minimum'], pivot['maximum'], pivot['step'] = numeric[identifier]
    if kind == 'generatorCommand':
        pivot['commandAngles'] = [-TOGGLE_DETENT_ANGLE, 0, TOGGLE_DETENT_ANGLE]
        pivot['commandLabels'] = ['OFF', 'NEUTRAL', 'ON']
    # State-indexed positions, independent of generic boolean animations.
    # Positive X moves a -Y-facing handle toward the lower printed position.
    if kind in ('toggle', 'batterySwitch', 'guardedSwitch'):
        pivot['detentAngles'] = [-TOGGLE_DETENT_ANGLE, TOGGLE_DETENT_ANGLE]
        pivot['detentLabels'] = ['OFF', 'ON']
    if identifier in ('equipSupply', 'equipExhaust'):
        pivot['detentLabels'] = ['NORMAL', 'ALTERNATE']
    if identifier in ('pack1', 'pack2', 'isolation', 'emerExitLights', 'noSmoking', 'fastenBelts'):
        pivot['minimum'], pivot['maximum'], pivot['step'] = 0, 2, 1
        if identifier in ('pack1', 'pack2', 'isolation'):
            pivot['detentAngles'] = [-TOGGLE_DETENT_ANGLE, 0, TOGGLE_DETENT_ANGLE]
            pivot['detentLabels'] = ['CLOSE', 'AUTO', 'OPEN'] if identifier == 'isolation' else ['OFF', 'AUTO', 'HIGH']
        else:
            pivot['detentAngles'] = [-TOGGLE_DETENT_ANGLE, TOGGLE_DETENT_ANGLE, 0]
            pivot['detentLabels'] = ['OFF', 'ON', 'ARMED' if identifier == 'emerExitLights' else 'AUTO']
    if identifier in ('flightControlA', 'flightControlB'):
        pivot['detentAngles'], pivot['detentLabels'] = [0, TOGGLE_DETENT_ANGLE], ['OFF', 'ON']
    if identifier == 'BUS_TRANSFER':
        pivot['controlType'] = 'stripHorizontal'
        pivot['detentAngles'] = [-.55, .55]
        pivot['detentLabels'] = ['OFF', 'AUTO']
    if identifier == 'STANDBY_POWER':
        pivot['controlType'] = 'toggle'
        pivot['minimum'], pivot['maximum'], pivot['step'] = 0, 2, 1
        pivot['detentAngles'] = [-TOGGLE_DETENT_ANGLE, 0, TOGGLE_DETENT_ANGLE]
        pivot['detentLabels'] = ['BAT', 'OFF', 'AUTO']
        # Blender Z is runtime Y: swing sideways, not translate like a slider.
        pivot['detentAxis'] = 'y'
    if kind == 'navigationToggle':
        pivot['controlType'] = 'toggle'
        pivot['minimum'], pivot['maximum'], pivot['step'] = 0, 2, 1
        pivot['detentAngles'] = [-TOGGLE_DETENT_ANGLE, 0, TOGGLE_DETENT_ANGLE]
        pivot['detentLabels'] = ['BOTH ON 1', 'NORMAL', 'BOTH ON 2']
        pivot['detentAxis'] = 'y'
    if kind == 'navigationToggle':
        navigation_toggle(identifier, pivot, x, z)
    elif kind in ('rotary', 'rotaryBinary'):
        cylinder('FERRULE_' + identifier, .0068, .0022, (x, -.014, z), STEEL)
        cylinder('BEZEL_' + identifier, .0057, .004, (x, -.016, z), RIM)
        radius = (.0075 if identifier in ('start1', 'start2') else
                  .011 if identifier == 'pressMode' else
                  .0065 if identifier == 'outflow' else .0080)
        cylinder('KNOB_SHADOW_' + identifier, radius+.0011, .003, (x, -.018, z), RIM)
        if identifier in ('brightness', 'cabinTemp', 'pressMode'):
            knob = panel_prism('KNOB_'+identifier, selector_outline(0, 0, radius),
                               -.009, .010, IVORY, .0015)
        else:
            knob = cylinder('KNOB_' + identifier, radius, .009, (0, -.007, 0),
                            RIM if identifier == 'outflow' else IVORY)
        knob.parent = pivot
        tick = box('INDEX_' + identifier, (.0017, .0015, .006), (0, -.013, .005), RIM, .0003)
        tick.parent = pivot
        if identifier in ('brightness', 'cabinTemp', 'pressMode'):
            tick.dimensions = (.0009, .0005, .012)
            tick.location = (0, -.0145, .003)
        if identifier in ('start1', 'start2'):
            grip = box('PADDLE_'+identifier, (.015, .002, .003),
                       (0, -.012, 0), IVORY, .001)
            grip.parent = pivot
        elif identifier == 'outflow':
            grip = box('PADDLE_outflow', (.018, .002, .003),
                       (0, -.012, 0), IVORY, .001)
            grip.parent = pivot
    elif kind == 'push':
        cylinder('BEZEL_' + identifier, .0057, .004, (x, -.016, z), RIM)
        cap = box('CAP_' + identifier, (.011, .008, .012), (0, -.008, 0), RIM, .002)
        cap.parent = pivot
    elif kind == 'horizontal':
        collar = box('NAV_COLLAR_' + identifier, (.022, .003, .007),
                     (0, -.003, 0), RIM, .002)
        collar.parent = pivot
        horizontal_grip('NAV_HANDLE_'+identifier, pivot)
    elif kind in ('batterySwitch', 'guardedSwitch'):
        prefix = 'BATTERY' if identifier == 'BATTERY' else identifier
        box(prefix+'_RECESS', (.012, .003, .020 if kind == 'batterySwitch' else .033), (x, -.014, z), RIM, .001)
        cylinder(prefix+'_SOCKET', .003, .002, (x, -.017, z), STEEL)
        stem = cylinder(prefix+'_STEM', .0014, .009, (0, -.007, 0), STEEL)
        stem.parent = pivot
        tip = cylinder(prefix+'_TIP', .0021, .003, (0, -.012, 0), RIM)
        tip.parent = pivot
    elif kind == 'standbySelector':
        box('STANDBY_SELECTOR_RECESS', (.027, .003, .013), (x, -.014, z), RIM, .0015)
        box('STANDBY_SELECTOR_BLACK_WELL', (.022, .001, .009), (x, -.016, z), RIM, .0006)
        box('STANDBY_SELECTOR_LEFT_HINGE', (.0016, .002, .009), (x-.011, -.017, z), STEEL, .0003)
        cylinder('STANDBY_SELECTOR_SOCKET', .003, .002, (x, -.017, z), STEEL)
        stem = cylinder('STANDBY_SELECTOR_STEM', .0014, .009, (0, -.007, 0), STEEL)
        stem.parent = pivot
        collar = cylinder('STANDBY_SELECTOR_TIP_COLLAR', .0024, .0008, (0, -.011, 0), STEEL)
        collar.parent = pivot
        tip = cylinder('STANDBY_SELECTOR_BLACK_TIP', .0021, .003, (0, -.012, 0), BLACK_TOGGLE)
        tip.parent = pivot
    elif kind == 'rocker':
        cap = box('ROCKER_' + identifier, (.012, .009, .025), (0, -.007, 0), RIM, .002)
        cap.parent = pivot
        marker = box('ROCKER_EDGE_' + identifier, (.009, .001, .003), (0, -.013, .009), MID, .0002)
        marker.parent = pivot
    else:
        mount = empty('TOGGLE_MOUNT_' + identifier, (x, -.011, z))
        pivot.location.y = -.016
        pivot.rotation_euler.x = 0 if kind == 'generatorCommand' else -TOGGLE_DETENT_ANGLE
        build_toggle(identifier, mount, pivot, scale=.74)
        if kind == 'guard':
            for dx in (-.007, .007):
                box('GUARD_' + identifier, (.002, .012, .020), (x+dx, -.019, z), GUARD, .001)
    if kind == 'toggle' and v < .90 and identifier not in ('APU_GENERATOR', 'emerExitLights', 'pack1', 'pack2', 'isolation',
                                                         'windowHeat1', 'windowHeat2', 'probeHeat',
                                                         'wingIce', 'engineIce1', 'engineIce2',
                                                         'hydEng1', 'hydEng2', 'hydElec1', 'hydElec2',
                                                         'equipSupply', 'equipExhaust', 'noSmoking', 'fastenBelts',
                                                         'bleed1', 'apuBleed', 'bleed2'):
        lettering = INK if identifier.startswith(('bleed', 'apuBleed', 'pack')) or identifier == 'isolation' else WHITE
        side = -.011 if identifier == 'yawDamper' else .010
        legend('OFF_'+identifier, 'OFF', x+side, z+(.004 if identifier == 'yawDamper' else .011), .0021, mat=lettering)
        legend('ON_'+identifier, 'ON', x+side, z-.006, .0021, mat=lettering)
    label_offset = .019 if kind == 'toggle' else .012
    if identifier in ('yawDamper', 'oxygen', 'probeHeat', 'wingIce', 'engineIce1',
                      'engineIce2', 'bleed1', 'apuBleed', 'bleed2',
                      'BATTERY', 'passengerOxygen'):
        label_offset = .007 if identifier == 'probeHeat' else .010
    if v >= .90:
        label_offset = .011
    legend('LBL_' + identifier, label, x,
           z-label_offset,
           .0033 if v >= .90 else .0034 if len(label) > 7 else .0038,
            mat=INK if identifier.startswith(('bleed', 'apuBleed', 'pack')) or identifier == 'isolation' else WHITE)

# Annunciators are placed with their actual reference rows below, not an extra
# prototype BUS/APU blue-light row over the electrical selector scales.


def placard(name, caption, u, v, color=AMBER, width=.032, height=.013, font_size=.0027):
    """An unbound lens by default; callers may annotate supported indicators."""
    x, z = xcoord(u), zcoord(v)
    box('STATIC_FRAME_' + name, (width+.002, .0024, height+.002),
        (x, -.015, z), RIM, .0007)
    lens = box('STATIC_LENS_' + name, (width, .001, height),
                (x, -.0168, z), color, .0005)
    if color == AMBER:
        lens['annunciatorStyle'] = 'legendOnly'
        outline('STATIC_BORDER_'+name, width, height, x, -.01755, z, AMBER_OUTLINE, box)
    text = legend('STATIC_TEXT_' + name, caption, x, z, font_size,
                   y=-.018, mat=AMBER_TEXT if color == AMBER else WHITE,
                   font=ANNUNCIATOR_FONT if color == AMBER else None)
    if color == AMBER:
        text['annunciatorAmberLegend'] = True
    bpy.context.view_layer.update()
    fit = min(1, (width-.0014)/max(text.dimensions.x, .00001),
              (height-.0012)/max(text.dimensions.z, .00001))
    text.scale *= fit
    return lens


def static_rocker(name, caption, u, v, red=False, width=.017):
    """Unmodeled reference hardware has no controlId and cannot be clicked."""
    x, z = xcoord(u), zcoord(v)
    box('STATIC_RECESS_' + name, (width, .003, .033),
        (x, -.016, z), RIM, .002)
    box('STATIC_ROCKER_' + name, (width-.005, .009, .027),
        (x, -.022, z), GUARD if red else RIM, .002)
    box('STATIC_ROCKER_EDGE_' + name, (width-.007, .003, .004),
        (x, -.027, z+.008), RIM if red else STEEL, .0003)
    legend('STATIC_LABEL_' + name, caption, x, z-(.017 if red else .022), .0032)


def static_toggle(name, caption, u, v, detent_legends=True, spring_neutral=False):
    """A nonfunctional white-tipped reference switch, never a hit target."""
    x, z = xcoord(u), zcoord(v)
    mount = empty('STATIC_TOGGLE_MOUNT_' + name, (x, -.011, z))
    moving = empty('STATIC_TOGGLE_' + name, (x, -.016, z))
    # Spring-loaded switches (APU GEN) rest at neutral, not at a detent.
    moving.rotation_euler.x = 0 if spring_neutral else -TOGGLE_DETENT_ANGLE
    build_toggle('STATIC_' + name, mount, moving, scale=.74)
    lettering = INK if name.startswith('RECIRC_') else WHITE
    if v < .90 and detent_legends:
        legend('STATIC_TOGGLE_OFF_' + name, 'OFF', x+.010, z+.011, .0021, mat=lettering)
        legend('STATIC_TOGGLE_ON_' + name, 'ON', x+.010, z-.006, .0021, mat=lettering)
    small = name in ('CAB_UTIL', 'IFE_PASS')
    if small:
        # Round black guard ring around the galley/IFE load-shed toggles.
        lathe('STATIC_TOGGLE_GUARD_RING_' + name, [(0, .0092), (.0075, .0092), (.0078, .0098),
              (.0075, .0104), (0, .0104), (0, .0092)], mount, RIM, 1)
    legend('STATIC_TOGGLE_LABEL_' + name, caption, x,
           z-(.009 if v >= .90 or name == 'WINDOW_FWD_TEST' else .015 if small else .019),
           .0025 if small or name == 'WINDOW_FWD_TEST' else .003, mat=lettering)


def static_horizontal(name, caption, u, v):
    x, z = xcoord(u), zcoord(v)
    root = empty('STATIC_NAV_PIVOT_'+name, (x, -.016, z))
    navigation_toggle('STATIC_'+name, root, x, z)
    legend('STATIC_NAV_LABEL_'+name, caption, x, z-.016, .003)


def static_push(name, caption, u, v):
    x, z = xcoord(u), zcoord(v)
    cylinder('STATIC_PUSH_FRAME_'+name, .005, .002, (x, -.015, z), STEEL)
    cylinder('STATIC_PUSH_CAP_'+name, .0039, .002, (x, -.017, z), RIM)
    legend('STATIC_PUSH_LABEL_'+name, caption, x, z-.006, .0025)


def scratch_layer():
    """Deterministic fine paint scuffs; visible in both Blender and the GLB."""
    rng = random.Random(737)
    finishes = (
        (MID, ((.29,.31,.32), (.19,.21,.22))),
        (DARK, ((.25,.27,.28), (.14,.15,.16))),
        (PALE, ((.83,.84,.82), (.66,.68,.67))),
    )
    for finish, tints in finishes:
        for tone, tint in enumerate(tints):
            vertices, faces = [], []
            for _, u0, v0, u1, v1, section_mat in sections:
                if section_mat != finish:
                    continue
                for _ in range(38):
                    x = xcoord(rng.uniform(u0+.014, u1-.014))
                    z = zcoord(rng.uniform(v0+.020, v1-.020))
                    half_width = rng.uniform(.000025, .00009)
                    half_length = rng.uniform(.00022, .0012)
                    a = rng.uniform(-.40, .40)
                    dx, dz = math.sin(a)*half_length, math.cos(a)*half_length
                    wx, wz = math.cos(a)*half_width, -math.sin(a)*half_width
                    start = len(vertices)
                    vertices.extend(((x-dx-wx, -.011, z-dz-wz),
                                     (x-dx+wx, -.011, z-dz+wz),
                                     (x+dx+wx, -.011, z+dz+wz),
                                     (x+dx-wx, -.011, z+dz-wz)))
                    faces.append(tuple(range(start, start+4)))
            mesh = bpy.data.meshes.new('Surface wear')
            mesh.from_pydata(vertices, [], faces)
            mesh.update()
            obj = bpy.data.objects.new('Surface wear '+finish.name+' '+str(tone), mesh)
            bpy.context.collection.objects.link(obj)
            mesh.materials.append(material('Wear '+finish.name+' '+str(tone), tint))


def digital(name, caption, u, v):
    x, z = xcoord(u), zcoord(v)
    panel_prism('STATIC_DIGITAL_FRAME_' + name,
                [(x-.020, z+.009), (x+.020, z+.009),
                 (x+.023, z+.004), (x+.023, z-.009),
                 (x-.023, z-.009), (x-.023, z+.004)],
                -.015, .003, RIM, .001)
    box('STATIC_DIGITAL_GLASS_' + name, (.034, .001, .012),
        (x, -.017, z), DISPLAY, .0005)
    legend('STATIC_DIGITAL_SEGMENTS_' + name, '88888', x, z, .006,
           y=-.018, mat=AMBER_TEXT)
    legend('STATIC_DIGITAL_LABEL_' + name, caption, x, z-.0122, .0024)


def static_knob(name, caption, u, v, radius=.009):
    x, z = xcoord(u), zcoord(v)
    cylinder('STATIC_DIAL_BEZEL_' + name, radius+.002, .003,
             (x, -.015, z), RIM)
    cylinder('STATIC_DIAL_' + name, radius, .007,
             (x, -.019, z), IVORY)
    box('STATIC_DIAL_INDEX_' + name, (.0018, .001, radius*.62),
        (x, -.023, z+radius*.36), RIM, .0003)
    legend('STATIC_KNOB_LABEL_' + name, caption, x, z-radius-.006, .003)


def static_selector(name, caption, u, v):
    """The two ivory electrical source handles are paddles, not flat discs."""
    x, z = xcoord(u), zcoord(v)
    cylinder('STATIC_DIAL_BEZEL_'+name, .0105, .0025,
             (x, -.015, z), STEEL)
    cylinder('STATIC_DIAL_'+name, .0085, .003,
             (x, -.018, z), RIM)
    grip = panel_prism('STATIC_SELECTOR_GRIP_'+name, selector_outline(0, 0),
                       -.023, .010, IVORY, .0015)
    grip.location = (x, 0, z)
    if name == 'AIR_TEMP_SEL':
        grip.rotation_euler.y = math.pi/2
    box('STATIC_SELECTOR_INDEX_'+name,
        (.012, .0006, .001) if name == 'AIR_TEMP_SEL' else (.001, .0006, .012),
        (x, -.030, z if name == 'AIR_TEMP_SEL' else z+.003), RIM, .0002)
    legend('STATIC_SELECTOR_LABEL_'+name, caption, x, z-.018, .003)


def selector_scale(name, u, v, radius=.0124):
    x, z = xcoord(u), zcoord(v)
    for idx in range(11):
        angle = math.radians(-130+idx*26)
        tick = box('SELECTOR_TICK_'+name+'_'+str(idx),
                   (.00045, .0003, .0014 if idx%5 else .0022),
                   (x+math.sin(angle)*radius, -.014,
                    z+math.cos(angle)*radius), WHITE, 0)
        tick.rotation_euler.y = angle


def gauge(name, caption, u, v, radius=.013, label_mat=WHITE):
    x, z = xcoord(u), zcoord(v)
    cylinder('GAUGE_BEZEL_' + name, radius+.002, .004,
             (x, -.015, z), RIM)
    cylinder('GAUGE_FACE_' + name, radius, .002,
             (x, -.018, z), DISPLAY)
    for i in range(61):
        angle = math.radians(-135 + i * 4.5)
        mark = box('GAUGE_TICK_' + name, (.00035, .0005,
                                        .0018 if i%5 == 0 else .0009),
                   (x+math.sin(angle)*radius*.82, -.0195,
                    z+math.cos(angle)*radius*.82), WHITE, 0)
        mark.rotation_euler.y = angle
    scales = {
        'AIR_TEMP': ('0','20','40','60','80','100'),
        'DUCT_PRESS': ('0','20','40','60','80'),
        'CABIN_ALT': ('0','1','2','3','4','5','6','7','8','9','10'),
        'PRESS_DIFF': ('5','4','3','2','1','0','1','2','3','4','5'),
        'APU_EGT': ('0','2','4','6','8','10'),
        'OUTFLOW_POSITION': ('C','1','2','3','O'),
        'ELEC_WIPER': ('0','1','2','3','4'),
    }
    if name in scales:
        for idx, number in enumerate(scales[name]):
            angle = math.radians(idx*360/11 if name == 'CABIN_ALT' else
                                 -90+idx*36 if name == 'PRESS_DIFF' else
                                 -128+idx*256/(len(scales[name])-1))
            legend('GAUGE_NUMBER_'+name+'_'+str(idx), number,
                    x+math.sin(angle)*radius*(.77 if name == 'CABIN_ALT' else .70),
                    z+math.cos(angle)*radius*(.77 if name == 'CABIN_ALT' else .70),
                   .0017 if radius < .014 else .00215,
                   y=-.0203)
    if name == 'CABIN_ALT':
        legend('CABIN_ALT_FACE_TITLE', 'CAB ALT\nx1000 FT', x, z-radius*.18,
                .0020, y=-.0203)
        for idx in range(11):
            angle = math.radians(90+idx*27)
            legend('CABIN_PRESS_INNER_SCALE_'+str(idx), str(idx*5),
                   x+math.sin(angle)*radius*.39, z+math.cos(angle)*radius*.39,
                   .0018, y=-.0203)
        legend('CABIN_PRESS_INNER_TITLE', 'DIFF PRESS', x, z+radius*.82, .0018, y=-.0203)
    pivot = empty('GAUGE_NEEDLE_PIVOT_'+name, (x, -.020, z))
    needle = box('GAUGE_NEEDLE_' + name, (.0012, .0006, radius*.65),
                  (0, 0, radius*.325), IVORY, .0002)
    needle.parent = pivot
    arrow = panel_prism('GAUGE_NEEDLE_ARROW_'+name,
                [(-.0016, radius*.54), (0, radius*.83), (.0016, radius*.54)],
                -.0002, .0003, IVORY, .00005)
    arrow.parent = pivot
    pivot.rotation_euler.y = 0 if name == 'CABIN_ALT' else -math.pi/2 if name == 'PRESS_DIFF' else -.28
    if name == 'CABIN_ALT':
        box('CABIN_ALT_SECOND_NEEDLE', (radius*.42, .0005, .0014),
            (x-radius*.21, -.0205, z), IVORY, .0002)
    cylinder('GAUGE_NEEDLE_HUB_'+name, radius*.12, .001,
             (x, -.0207, z), RIM)
    legend('GAUGE_LABEL_' + name, caption, x, z-radius-.007, .003, mat=label_mat)


# The following reference-only hardware fills the systems visible in the photo.
# It remains inert until the corresponding simulation systems are implemented.
static_selector('DISPLAYS', '', .055, .503)
static_horizontal('CONTROL_PANEL', '', .165, .503)
for name, caption, u, v in [('VHF_NAV', 'VHF NAV', .057, .341), ('IRS', 'IRS', .165, .341),
                           ('FMC', 'FMC', .165, .405), ('SOURCE', 'SOURCE', .055, .4635),
                           ('CONTROL_PANEL', 'CONTROL PANEL', .165, .484)]:
    legend('NAV_TITLE_'+name, caption, xcoord(u), zcoord(v), .003)
for name, u, v in [('VHF', .057, .361), ('IRS', .165, .361),
                    ('FMC', .165, .425), ('CONTROL', .165, .503)]:
    legend('NAV_DETENTS_'+name+'_LEFT', 'BOTH\nON 1', xcoord(u-.032), zcoord(v), .0025)
    legend('NAV_DETENTS_'+name+'_RIGHT', 'BOTH\nON 2', xcoord(u+.032), zcoord(v), .0025)
    legend('NAV_NORMAL_'+name, 'NORMAL', xcoord(u), zcoord(v+.020), .0027)
legend('NAV_DISPLAYS_TITLE', 'DISPLAYS', xcoord(.111), zcoord(.457), .0027)
bpy.context.view_layer.update()
for title_name, prefix, u0, u1, v in [('TITLE_NAVIGATION', 'TITLE', .019, .211, .324),
                                     ('NAV_DISPLAYS_TITLE', 'DISPLAYS', .009, .213, .457)]:
    title = bpy.data.objects[title_name]
    gap_left = title.location.x - title.dimensions.x/2 - .0012
    gap_right = title.location.x + title.dimensions.x/2 + .0012
    for side, left, right in [('LEFT', xcoord(u0), gap_left), ('RIGHT', gap_right, xcoord(u1))]:
        box('NAV_RULE_'+prefix+'_'+side, (right-left, .0005, .00045),
            ((left+right)/2, -.013, zcoord(v)), WHITE, 0)
legend('NAV_SOURCE_AUTO', 'AUTO', xcoord(.055), zcoord(.4735), .0025)
legend('NAV_SOURCE_DETENTS_LEFT', 'ALL\nON 1', xcoord(.019), zcoord(.489), .0024)
legend('NAV_SOURCE_DETENTS_RIGHT', 'ALL\nON 2', xcoord(.091), zcoord(.489), .0024)
static_rocker('SPOILER_A', '', .054, .196, width=.015)
static_rocker('SPOILER_B', '', .092, .196, width=.015)
static_rocker('ALTERNATE_FLAPS', '', .146, .139, red=True, width=.012)
static_toggle('ALTERNATE_FLAPS_LEVER', '', .191, .139, detent_legends=False)
legend('ALT_FLAPS_TITLE', 'ALTERNATE FLAPS', xcoord(.170), zcoord(.092), .003)
legend('ALT_FLAPS_GUARD_MODES', 'OFF\n\nARM', xcoord(.172), zcoord(.130), .0027)
legend('ALT_FLAPS_LEVER_MODES', 'UP\n\nOFF\n\nDOWN', xcoord(.209), zcoord(.139), .0025)
legend('SPOILER_TITLE', 'SPOILER', xcoord(.073), zcoord(.143), .003)
for idx, (caption, v) in enumerate((('FEEL\nDIFF PRESS', .196),
                                     ('SPEED TRIM\nFAIL', .217),
                                     ('MACH TRIM\nFAIL', .238),
                                     ('AUTO SLAT\nFAIL', .259))):
    placard('ALT_FLAPS_CAUTION_'+str(idx), caption,
             .167, v, AMBER, .016, .007)
# FLT CTRL A/B and YAW DAMPER already have live rockers/toggle above.
placard('STBY_HYD_QTY', 'LOW\nQUANTITY', .173, .031, AMBER, .014, .007)
placard('STBY_HYD_PRESS', 'LOW\nPRESSURE', .173, .052, AMBER, .014, .007)
placard('STBY_RUD_ON', 'STBY\nRUD ON', .173, .073, AMBER, .014, .007)
placard('SPOILER_PRESS_A', 'LOW\nPRESSURE', .054, .124, AMBER, .014, .007)
placard('SPOILER_PRESS_B', 'LOW\nPRESSURE', .092, .124, AMBER, .014, .007)
legend('STBY_HYD_TITLE', 'STANDBY HYD', xcoord(.173), zcoord(.010), .003)
for name, body, u, v in (('A_STBY', 'STBY\nRUD', .026, .042),
                          ('B_STBY', 'STBY\nRUD', .126, .042),
                          ('A_OFF', 'OFF', .025, .065),
                          ('B_OFF', 'OFF', .126, .065),
                          ('A_ON', 'A ON', .026, .087),
                          ('B_ON', 'B ON', .126, .087)):
    legend('FLT_MARK_'+name, body, xcoord(u), zcoord(v), .0022)
box('YAW_DAMPER_LEGEND_PLATE', (.023, .001, .007),
    (xcoord(.064), -.015, zcoord(.260)), RIM, .0006)
legend('YAW_DAMPER_TITLE', 'YAW DAMPER', xcoord(.064), zcoord(.245), .003)
legend('YAW_DAMPER_STENCIL', 'YAW DAMPER', xcoord(.064), zcoord(.260),
       .0023, y=-.016)

# Electrical meters, transfer indications and guarded disconnects.
box('ELECTRICAL_BLANK_UPPER_PLATE', (.087, .003, .033),
    (xcoord(.335), -.011, zcoord(.045)), MID, 0)
box('STATIC_ELECTRICAL_METER_FRAME', (.063, .003, .034),
    (xcoord(.338), -.014, zcoord(.149)), RIM, .0035)
box('STATIC_ELECTRICAL_METER_GLASS', (.060, .001, .031),
    (xcoord(.338), -.016, zcoord(.149)), DISPLAY, .003)
for key, caption, u, v in [('DC_AMPS', 'DC AMPS', .288, .100),
    ('FREQ', 'CPS FREQ', .387, .100), ('DC_VOLTS', 'DC VOLTS', .280, .199),
    ('AC_AMPS', 'AC AMPS', .331, .199), ('AC_VOLTS', 'AC VOLTS', .386, .199)]:
    legend('METER_UNIT_'+key, caption, xcoord(u), zcoord(v), .0030)

# Small seven-segment readouts, independently driven at runtime. No large font
# strings or photographed current readings masquerading as measured values.
segments = [(0, 1, True), (-1, .5, False), (1, .5, False),
            (0, 0, True), (-1, -.5, False), (1, -.5, False), (0, -1, True)]
for key, u, v in [('DC_AMPS', .288, .125), ('FREQ', .387, .125),
                  ('DC_VOLTS', .280, .175), ('AC_AMPS', .331, .175), ('AC_VOLTS', .386, .175)]:
    for digit in range(3):
        for index, (dx, dz, horizontal) in enumerate(segments):
            segment = box('METER_SEGMENT_'+key+'_'+str(digit)+'_'+str(index),
                          (.0017, .0002, .00028) if horizontal else (.00028, .0002, .0015),
                          (xcoord(u)+(digit-1)*.0028+dx*.001,
                           -.017, zcoord(v)+dz*.0019), GREEN_TEXT, .00005)
            segment['meterField'], segment['meterDigit'], segment['meterSegment'] = key, digit, index
box('ELECTRICAL_WARNING_CLUSTER', (.047, .003, .010),
    (xcoord(.323), -.014, zcoord(.226)), RIM, .0015)
for idx, name in enumerate(('BAT\nDISCHARGE', 'TR UNIT', 'ELEC')):
    lens = placard('ELECTRICAL_' + str(idx), name, .279+idx*.040, .226,
                   width=.013, height=.006, font_size=.002)
    if idx == 0:
        lens['annunciator'], lens['annunciatorColor'] = 'BAT_DISCHARGE', 'amber'
        bpy.data.objects['STATIC_TEXT_ELECTRICAL_0']['annunciatorText'] = 'BAT_DISCHARGE'
cylinder('ELECTRICAL_MAINT_BEZEL', .005, .002, (xcoord(.401), -.015, zcoord(.225)), STEEL)
cylinder('ELECTRICAL_MAINT_BUTTON', .0038, .002, (xcoord(.401), -.017, zcoord(.225)), RIM)
legend('ELECTRICAL_MAINT_LABEL', 'MAINT', xcoord(.424), zcoord(.225), .0022)

def electrical_line(name, u0, v0, u1, v1):
    trace('ELECTRICAL_LINE_'+name, u0, v0, u1, v1)
    bpy.data.objects['ELECTRICAL_LINE_'+name].data.materials.clear()
    bpy.data.objects['ELECTRICAL_LINE_'+name].data.materials.append(WHITE)

electrical_line('SELECTOR_TOP', .241, .254, .431, .254)
electrical_line('DC_AC_DIVIDER', .327, .259, .327, .378)
for idx, (u0, u1) in enumerate(((.248, .266), (.278, .322), (.335, .371), (.386, .427))):
    electrical_line('BOTTOM_'+str(idx), u0, .388, u1, .388)
legend('ELECTRICAL_DC_TITLE', 'DC', xcoord(.272), zcoord(.388), .003)
legend('ELECTRICAL_AC_TITLE', 'AC', xcoord(.379), zcoord(.388), .003)
for idx, text in enumerate(('OFF', 'BAT', 'ON')):
    legend('BATTERY_DETENT_'+text, text, xcoord(.300), zcoord(.334+idx*.018), .0025)
static_rocker('GEN_DISCONNECT_1', '', .272, .505, red=True, width=.015)
static_rocker('GEN_DISCONNECT_2', '', .407, .505, red=True, width=.015)
placard('DRIVE_1', 'DRIVE', .272, .438, AMBER, .018, .008)
placard('STANDBY_OFF', 'STBY PWR OFF', .338, .419, AMBER, .024, .008)['annunciator'] = 'STANDBY_OFF'
placard('DRIVE_2', 'DRIVE', .407, .438, AMBER, .018, .008)
legend('STANDBY_TITLE', 'STANDBY POWER', xcoord(.337), zcoord(.447), .0033)
legend('STANDBY_DETENTS', 'BAT   OFF   AUTO', xcoord(.337), zcoord(.490), .0026)
for idx, u in enumerate((.272, .407), start=1):
    legend('DISCONNECT_TITLE_'+str(idx), 'DISCONNECT', xcoord(u), zcoord(.458), .0025)
    legend('DRIVE_NUMBER_'+str(idx), str(idx), xcoord(u), zcoord(.420), .0026)
placard('GRD_POWER_AVAILABLE', 'GRD POWER\nAVAILABLE', .336, .569, BLUE, .024, .009, font_size=.0022)
legend('GROUND_POWER_TITLE', 'GRD\nPOWER', xcoord(.300), zcoord(.600), .0026)
legend('BUS_TRANSFER_TITLE', 'BUS TRANSFER', xcoord(.337), zcoord(.637), .0035)
legend('BUS_TRANSFER_OFF', 'OFF', xcoord(.303), zcoord(.656), .0025)
legend('BUS_TRANSFER_AUTO', 'AUTO', xcoord(.371), zcoord(.656), .0025)
legend('APU_GENERATOR_OFF', 'OFF', xcoord(.327), zcoord(.723), .0023)
legend('APU_GENERATOR_ON', 'ON', xcoord(.327), zcoord(.751), .0023)
panel_prism('BUS_TRANSFER_ROUTING_PLATE',
            [(xcoord(.245), zcoord(.675)), (xcoord(.425), zcoord(.675)),
             (xcoord(.430), zcoord(.769)), (xcoord(.242), zcoord(.769))], -.0100, .0009, ROUTE, .0005)
for idx, (u, v) in enumerate(((.250,.679), (.420,.679), (.422,.763), (.248,.763))):
    cylinder('BUS_PLATE_SCREW_'+str(idx), .0011, .0007,
             (xcoord(u), -.011, zcoord(v)), STEEL)
for idx, (u0, v0, u1, v1) in enumerate((
    (.250,.685,.420,.685), (.250,.685,.250,.745),
    (.420,.685,.420,.745), (.310,.704,.310,.737), (.374,.704,.374,.737),
)):
    trace('BUS_TRANSFER_TRACE_'+str(idx), u0, v0, u1, v1)
static_selector('GEN_1', '', .275, .289)
static_selector('GEN_2', '', .392, .289)
for name, u, labels in [('DC_SEL', .275, ['STBY\nPWR', 'BAT\nBUS', 'BAT', 'TR1', 'TR2', 'TR3', 'TEST']),
                        ('AC_SEL', .392, ['STBY\nPWR', 'GRD\nPWR', 'GEN1', 'APU GEN', 'GEN2', 'INV', 'TEST'])]:
    for idx, caption in enumerate(labels):
        angle = math.radians(-130+idx*43.333)
        dx, dz = math.sin(angle), math.cos(angle)
        electrical_line(name+'_'+str(idx), u+dx*.026, .289-dz*.026,
                        u+dx*.031, .289-dz*.031)
        legend('SELECTOR_LABEL_'+name+'_'+str(idx), caption,
               xcoord(u+dx*.038), zcoord(.289-dz*.038), .0023)
static_toggle('CAB_UTIL', 'CAB UTIL', .350, .332)
static_toggle('IFE_PASS', 'IFE / PASS\nSEAT', .397, .332)
# The electrical fault lenses above already supply these captions; another
# vertical stack printed across the selector handles obscured both selectors.
for side, u in ((1, .260), (2, .409)):
    placard('TRANS_BUS_OFF_'+str(side), 'TRANSFER\nBUS OFF', u, .671, AMBER, .022, .010)['annunciator'] = 'TRANSFER_BUS_OFF_'+str(side)
    placard('SOURCE_OFF_'+str(side), 'SOURCE OFF', u, .692, AMBER, .022, .007)
    placard('TRANSFER_BUS_'+str(side), 'GEN OFF BUS', u, .714, BLUE, .022, .007)['annunciator'] = 'GEN_OFF_BUS_'+str(side)
placard('APU_GEN_OFF', 'APU GEN OFF BUS', .341, .714, BLUE, .023, .007)['annunciator'] = 'APU_GEN_OFF_BUS'
static_toggle('APU_2_BUS', '', .374, .736, detent_legends=False, spring_neutral=True)
legend('GEN_BUS_NUMBERS', '1                                      2', xcoord(.337), zcoord(.765), .0025)
legend('APU_GEN_TITLE', 'APU GEN', xcoord(.341), zcoord(.761), .0026)
gauge('APU_EGT', '', .275, .842, .019)
legend('APU_EGT_FACE_TITLE', 'EGT', xcoord(.275), zcoord(.827), .0025, y=-.0203)
static_selector('ELEC_WIPER', '', .390, .849)
legend('WIPER_PARK', 'L WIPER\nPARK', xcoord(.390), zcoord(.805), .0027)
for idx, (caption, u, color) in enumerate((('MAINT', .270, BLUE),
    ('LOW OIL\nPRESSURE', .310, AMBER), ('FAULT', .351, AMBER), ('OVER\nSPEED', .392, AMBER))):
    placard('APU_STATUS_'+str(idx), caption, u, .794, color, .014, .006, font_size=.002)
for name, u in [('LEFT', .390), ('RIGHT', .500)]:
    legend('WIPER_SETTINGS_'+name, 'INT\n\nLOW\n\nHIGH', xcoord(u+.032), zcoord(.849), .0024)
# The lower electrical controls and their legends are authored only once on the live strip.

# Narrow lighting, equipment cooling and emergency-exit strip.
static_selector('CIRCUIT_BRIGHT', '', .500, .203)
box('CIRCUIT_BREAKER_HOUSING', (.033, .008, .044),
    (xcoord(.500), -.015, zcoord(.088)), MID, .003)
box('CIRCUIT_BREAKER_SLOT', (.011, .002, .022),
    (xcoord(.500), -.020, zcoord(.088)), RIM, .001)
legend('CIRCUIT_BREAKER_TITLE', 'CIRCUIT BREAKER', xcoord(.500), zcoord(.154), .0026)
legend('CIRCUIT_BRIGHT_LEGEND', 'BRIGHT', xcoord(.500), zcoord(.166), .0026)
legend('CIRCUIT_OFF_LEGEND', 'OFF', xcoord(.466), zcoord(.222), .0022)
legend('PANEL_BRIGHT_LEGEND', 'PANEL  BRIGHT', xcoord(.502), zcoord(.241), .0026)
legend('PANEL_OFF_LEGEND', 'OFF', xcoord(.468), zcoord(.300), .0022)
placard('LAVATORY', 'SMOKE', .500, .363, BLUE, .018, .008)
legend('LAVATORY_TITLE', 'LAVATORY', xcoord(.500), zcoord(.336), .003)
legend('COOLING_SUPPLY_TITLE', 'SUPPLY', xcoord(.471), zcoord(.413), .0028)
legend('COOLING_EXHAUST_TITLE', 'EXHAUST', xcoord(.532), zcoord(.413), .0028)
legend('COOLING_MODES', 'NORMAL\n\nALTERNATE', xcoord(.500), zcoord(.445), .0025)
placard('COOLING_SUPPLY_OFF', 'OFF', .471, .477, BLUE, .013, .007)
placard('COOLING_EXHAUST_OFF', 'OFF', .532, .477, BLUE, .013, .007)
legend('EXIT_TITLE', 'EMER EXIT LIGHTS', xcoord(.500), zcoord(.500), .0025)
legend('EXIT_DETENTS', 'OFF\n\nARMED\n\nON', xcoord(.535), zcoord(.550), .0022)
legend('SIGNS_TITLES', 'NO          FASTEN\nSMOKING        BELTS', xcoord(.500), zcoord(.601), .0027)
legend('SIGNS_DETENTS', 'OFF\nAUTO\nON', xcoord(.503), zcoord(.632), .0022)
static_push('ATTEND_CALL', '', .477, .700)
static_push('GROUND_CALL', '', .529, .700)
legend('CALL_TITLES', 'ATTEND     GRD\n           CALL', xcoord(.500), zcoord(.678), .0027)
static_selector('RIGHT_WIPER', '', .500, .850)
legend('RIGHT_WIPER_TITLE', 'R WIPER\nPARK', xcoord(.500), zcoord(.805), .0028)

# Window heat/anti-ice and right-side air conditioning from the photograph.
for idx, (caption, u) in enumerate((('L VALVE\nOPEN', .598), ('R VALVE\nOPEN', .638),
                                    ('COWL VALVE\nOPEN', .687), ('COWL VALVE\nOPEN', .729))):
    placard('ANTI_ICE_' + str(idx), caption, u, .279, BLUE,
             width=.0135, height=.006)
for idx, u in enumerate((.687, .729)):
    placard('COWL_ANTI_ICE_'+str(idx), 'COWL\nANTI ICE', u, .261, AMBER, .0135, .006)
legend('WING_ANTI_ICE_TITLE', 'WING ANTI-ICE', xcoord(.612), zcoord(.300), .003)
legend('ENG_ANTI_ICE_TITLE', 'ENG\nANTI-ICE', xcoord(.713), zcoord(.306), .003)
# The live probe/wing/engine-ice switches have their own legends; these five
# decorative caution plates used to sit over the valve row and the toggles.
for idx, u in enumerate((.583, .741), start=2):
    static_toggle('WINDOW_HEAT_'+str(idx), '', u, .089, detent_legends=False)
legend('WINDOW_HEAT_TITLE', 'L      WINDOW HEAT      R', xcoord(.663), zcoord(.060), .003)
# Window-heat test is a spring-loaded toggle (OVHT up / PWR TEST down) resting
# at centre, not a push button.
static_toggle('WINDOW_FWD_TEST', 'PWR TEST', .663, .089, detent_legends=False, spring_neutral=True)
static_push('PROBE_TAT_TEST', 'TAT TEST', .663, .207)
legend('PROBE_HEAT_TITLE', 'PROBE', xcoord(.663), zcoord(.126), .003)
legend('PROBE_HEAT_LABEL', 'HEAT', xcoord(.663), zcoord(.183), .003)
legend('PROBE_HEAT_MODES', 'OFF\n\nON', xcoord(.663), zcoord(.152), .0027)
static_toggle('PROBE_HEAT_FO', '', .682, .150, detent_legends=False)
for side, u, captions in [('L', .596, ['CAPT\nPITOT', 'L ELEV\nPITOT', 'L ALPHA\nVANE', 'TEMP\nPROBE']),
                          ('R', .734, ['F/O\nPITOT', 'R ELEV\nPITOT', 'R ALPHA\nVANE', 'AUX\nPITOT'])]:
    for idx, caption in enumerate(captions):
        placard('PROBE_WARNING_'+side+'_'+str(idx), caption, u, .134+idx*.018,
                 AMBER, .014, .005, font_size=.002)
# The model has one live PROBE HEAT selection; two inert probe toggles implied
# extra operable channels and crowded the window-heat test row.
for idx, u in enumerate((.599, .637, .687, .727)):
    placard('WINDOW_OVERHEAT_'+str(idx), 'OVERHEAT', u, .025,
             AMBER, .015, .008)
    x, z = xcoord(u), zcoord(.046)
    box('WINDOW_ON_FRAME_'+str(idx), (.015, .002, .005),
        (x, -.016, z), RIM, .0005)
    box('WINDOW_ON_LENS_'+str(idx), (.013, .001, .004),
        (x, -.017, z), GREEN_TEXT if idx%2 == 0 else DISPLAY, .0003)
    legend('WINDOW_ON_TEXT_'+str(idx), 'ON', x, z, .0027,
            y=-.018, mat=GREEN_TEXT if idx%2 == 0 else WHITE)
for idx, (u, body) in enumerate(((.583, 'SIDE'), (.622, 'FWD'), (.702, 'FWD'), (.741, 'SIDE'))):
    legend('WINDOW_SOURCE_'+str(idx), body, xcoord(u), zcoord(.074), .0024)
for idx, u in enumerate((.602, .722)):
    legend('WINDOW_MODES_'+str(idx), 'OFF\n\nON', xcoord(u), zcoord(.094), .0026)
gauge('AIR_TEMP', '', .837, .102, .017)
legend('AIR_TEMP_GAUGE_TITLE', 'AIR TEMP', xcoord(.918), zcoord(.069), .003)
static_selector('AIR_TEMP_SEL', '', .934, .118)
legend('TRIM_AIR_TITLE', 'TRIM AIR', xcoord(.887), zcoord(.143), .003)
legend('AIR_TEMP_SELECTOR_PASS', 'PASS\nCAB', xcoord(.972), zcoord(.073), .0026)
for idx, (word, u, v) in enumerate((('SUPPLY\nDUCT', .872, .112),
                                    ('FWD', .913, .085),
                                    ('AFT', .956, .085),
                                    ('CONT\nCAB', .935, .156),
                                    ('L  R\nPACK', .972, .134))):
    legend('AIR_TEMP_SELECTOR_LEGEND_'+str(idx), word,
           xcoord(u), zcoord(v), .0022)
for idx, (caption, u) in enumerate((('CONT CAB', .814), ('AFT CAB', .963))):
    static_selector('CAB_ZONE_' + str(idx), '', u, .253)
for name, u in (('CONT', .814), ('FWD', .890), ('AFT', .963)):
    selector_scale(name, u, .253, .0105)
    legend('CAB_ZONE_TITLE_'+name, name+' CAB', xcoord(u), zcoord(.213), .003)
    legend('CAB_ZONE_AUTO_'+name, 'AUTO', xcoord(u), zcoord(.229), .0026)
    legend('CAB_ZONE_RANGE_'+name, 'C         W', xcoord(u), zcoord(.273), .0025)
    placard('CAB_ZONE_TEMP_'+name, 'ZONE\nTEMP', u, .196, AMBER, .013, .006)
for name, caption, u in [('DUAL_BLEED', 'DUAL\nBLEED', .829),
                          ('RAM_DOOR_L', 'RAM DOOR\nFULL OPEN', .871),
                          ('RAM_DOOR_R', 'RAM DOOR\nFULL OPEN', .958)]:
    placard(name, caption, u, .311, AMBER if name == 'DUAL_BLEED' else BLUE, .015, .006)
gauge('DUCT_PRESS', '', .874, .392, .016, label_mat=INK)
legend('DUCT_PRESS_FACE_TITLE', 'DUCT\nPRESS', xcoord(.874), zcoord(.405), .0019, y=-.0203)
for idx, (caption, u) in enumerate((('L RECIRC FAN', .831), ('R RECIRC FAN', .956))):
    static_toggle('RECIRC_' + str(idx), '', u, .354, detent_legends=False)
    legend('RECIRC_TITLE_'+str(idx), caption, xcoord(u), zcoord(.329), .0028, mat=INK)
    legend('RECIRC_MODES_'+str(idx), 'OFF\n\nAUTO', xcoord(u+(.022 if idx == 0 else -.022)), zcoord(.352), .0023, mat=INK)
for name, u in [('L', .814), ('R', .963)]:
    legend('PACK_TITLE_'+name, name+' PACK', xcoord(u), zcoord(.438), .003, mat=INK)
    for word, v in (('OFF', .450), ('AUTO', .461), ('HIGH', .472)):
        legend('PACK_DETENT_'+word+'_'+name, word, xcoord(u+.025 if name == 'L' else u-.025), zcoord(v), .0025, mat=INK)
    for idx, caption in enumerate(('PACK', 'WING BODY\nOVHT', 'BLEED\nTRIP OFF')):
        placard('PACK_CAUTION_'+name+'_'+str(idx), caption, u+.027 if name == 'L' else u-.027,
                .502+idx*.019, AMBER, .014, .006, font_size=.002)
legend('ISOLATION_TITLE', 'ISOLATION\nVALVE', xcoord(.886), zcoord(.4435), .0026, mat=INK)
for word, u, v in (('CLOSE', .886, .4600), ('AUTO', .910, .480), ('OPEN', .886, .4985)):
    legend('ISOLATION_DETENT_'+word, word, xcoord(u), zcoord(v), .0024, mat=INK)
for name, u in [('L', .791), ('R', .984)]:
    placard('WING_ANTI_ICE_PNEUMATIC_'+name, 'WING\nANTI\nICE', u, .510, DISPLAY, .008, .011, font_size=.002)
for idx, (u0, v0, u1, v1) in enumerate([
    (.795,.475,.795,.575), (.800,.490,.972,.490),
    (.800,.495,.830,.495), (.830,.495,.830,.556), (.830,.556,.866,.556),
    (.866,.556,.866,.575), (.972,.495,.943,.495), (.943,.495,.943,.556),
    (.943,.556,.899,.556), (.899,.556,.899,.575), (.978,.475,.978,.575),
]):
    trace('PNEUMATIC_ROUTE_'+str(idx), u0, v0, u1, v1)
    bpy.data.objects['PNEUMATIC_ROUTE_'+str(idx)].data.materials.clear()
    bpy.data.objects['PNEUMATIC_ROUTE_'+str(idx)].data.materials.append(INK)
# Right of the APU lever, so neither the lever nor the shared OFF/ON pair covers it.
legend('BLEED_APU_TITLE', 'APU BLEED', xcoord(.903), zcoord(.591), .0025, mat=INK)
# Engine 1 and APU bleed share one OFF/ON pair between them; engine 2 has its own.
for name, u in (('1', .842), ('2', .940)):
    legend('BLEED_OFF_'+name, 'OFF', xcoord(u), zcoord(.5645), .0025, mat=INK)
    legend('BLEED_ON_'+name, 'ON', xcoord(u), zcoord(.5865), .0025, mat=INK)
cylinder('PNEUMATIC_TRIP_RESET_BEZEL', .0048, .002, (xcoord(.884), -.015, zcoord(.538)), STEEL)
cylinder('PNEUMATIC_TRIP_RESET_BUTTON', .0036, .002, (xcoord(.884), -.017, zcoord(.538)), RIM)
legend('PNEUMATIC_TRIP_RESET_TITLE', 'TRIP', xcoord(.884), zcoord(.522), .0026, mat=INK)
legend('PNEUMATIC_TRIP_RESET_TITLE_RESET', 'RESET', xcoord(.884), zcoord(.554), .0026, mat=INK)
# Packs, isolation, bleed and trim air already have live toggles.
# The earlier leak lenses printed over the PACK selector captions.
for idx, (identifier, u) in enumerate((('hydEng1', .595), ('hydElec1', .635),
                                     ('hydElec2', .695), ('hydEng2', .737))):
    lens = placard('HYD_LOW_'+str(idx), 'LOW\nPRESSURE', u, .418, AMBER, .0138, .007)
    lens['annunciator'] = identifier+'_LOW_PRESSURE'
    lens['annunciatorColor'] = 'amber'
box('HYD_PUMP_PALE_TRAY', (.091, .001, .022), (xcoord(.665), -.010, zcoord(.455)), PALE, .0005)
for idx, u in enumerate((.635, .695)):
    placard('HYD_OVERHEAT_'+str(idx), 'OVERHEAT', u, .398, AMBER, .0138, .009)
for idx, (caption, u) in enumerate((('ENG 1', .595), ('ELEC 2', .635), ('ELEC 1', .695), ('ENG 2', .737))):
    legend('HYD_PUMP_SOURCE_LABEL_'+str(idx), caption, xcoord(u), zcoord(.4320), .0024, mat=INK)
legend('HYD_PUMP_TITLE', 'A     HYD PUMPS     B', xcoord(.665), zcoord(.477), .003, mat=INK)
for idx, u in enumerate((.615, .716)):
    legend('HYD_PUMP_MODES_'+str(idx), 'OFF\n\nON', xcoord(u), zcoord(.455), .0027, mat=INK)
# Four LOW PRESS lenses above the live hydraulic pump toggles are the only
# hydraulic warning row; oversized static gauges previously obscured the controls.
for idx, (caption, u, v) in enumerate((('FWD\nENTRY', .633, .500), ('FWD\nSERVICE', .688, .500),
    ('LEFT FWD\nOVERWING', .633, .520), ('RIGHT FWD\nOVERWING', .688, .520),
    ('LEFT AFT\nOVERWING', .633, .540), ('RIGHT AFT\nOVERWING', .688, .540),
    ('AFT\nENTRY', .633, .560), ('AFT\nSERVICE', .688, .560),
    ('EQUIP', .578, .539), ('FWD\nCARGO', .743, .520), ('AFT\nCARGO', .743, .540))):
    placard('DOOR_WARNING_'+str(idx), caption, u, v, AMBER, .017, .0065, font_size=.0039)
cylinder('VOICE_RECORDER_MIC_BEZEL', .010, .003,
         (xcoord(.593), -.016, zcoord(.615)), RIM)
cylinder('VOICE_RECORDER_MIC', .008, .001,
         (xcoord(.593), -.018, zcoord(.615)), DISPLAY)
for name, u, mat in (('TEST', .709, GREEN_TEXT), ('ERASE', .740, RED_LENS)):
    x, z = xcoord(u), zcoord(.594)
    cylinder('RECORDER_'+name+'_BEZEL', .004, .002, (x, -.015, z), RIM)
    cylinder('RECORDER_'+name+'_LENS', .0029, .003, (x, -.018, z), mat)
    legend('RECORDER_'+name+'_LABEL', name, x, z-.008, .0025)
cylinder('RECORDER_HEADSET_SOCKET', .004, .003,
         (xcoord(.723), -.016, zcoord(.627)), STEEL)
legend('RECORDER_HEADSET_TITLE', 'HEADSET\n600 OHMS', xcoord(.723), zcoord(.643), .0022)
legend('RECORDER_TITLE', 'COCKPIT VOICE RECORDER', xcoord(.661), zcoord(.653), .0026)
cx, cz = xcoord(.631), zcoord(.736)
panel_prism('CABIN_ALT_SQUARE_RECESS', [(cx-.026,cz+.018),(cx-.018,cz+.028),
    (cx+.018,cz+.028),(cx+.026,cz+.018),(cx+.026,cz-.018),(cx+.018,cz-.028),
    (cx-.018,cz-.028),(cx-.026,cz-.018)], -.013, .002, RIM, .001)
gauge('CABIN_ALT', '', .631, .736, .024)
gauge('PRESS_DIFF', '', .650, .851, .017)
legend('PRESS_DIFF_FACE_TITLE', 'CABIN CLIMB\nx1000 FT/MIN', xcoord(.650), zcoord(.848), .0018, y=-.0203)
legend('CABIN_PRESS_DIFF_LIMIT', 'PRESS DIFF\nLIMIT: TAKE-\nOFF & LDG\n.125 PSI', xcoord(.574), zcoord(.833), .0026)
placard('PRESS_AUTO', 'AUTO\nFAIL', .826, .613, AMBER, .015, .006)
placard('PRESS_OFF_SCHED', 'OFF SCHED\nDESCENT', .868, .613, AMBER, .015, .006)
placard('PRESS_ALTN', 'ALTN', .912, .613, BLUE, .015, .006)
manual_lens = placard('PRESS_MANUAL', 'MANUAL', .957, .613, GREEN_LENS, .015, .006)
manual_lens['annunciator'] = 'PRESS_MANUAL'
manual_lens['annunciatorColor'] = 'green'
# AUTO/MAN is the single live pressMode selector, not two decorative toggles.
digital('FLT_ALT', 'FLT ALT', .847, .654)
digital('LAND_ALT', 'LAND ALT', .847, .743)
static_knob('FLIGHT_ALT_SELECTOR', '', .847, .705, .006)
legend('PRESS_AUTO_TITLE', 'AUTO', xcoord(.847), zcoord(.628), .0028)
legend('PRESS_MANUAL_TITLE', 'MANUAL', xcoord(.942), zcoord(.628), .0028)
gauge('OUTFLOW_POSITION', '', .942, .684, .012)
legend('OUTFLOW_TITLE', 'V\nA\nL\nV\nE', xcoord(.982), zcoord(.684), .0021)
legend('OUTFLOW_CLOSE', 'C\nL\nO\nS\nE', xcoord(.918), zcoord(.735), .002)
legend('OUTFLOW_OPEN', 'O\nP\nE\nN', xcoord(.969), zcoord(.735), .002)
legend('PRESS_MODE_ALTN', 'ALTN', xcoord(.942), zcoord(.760), .0025)
legend('PRESS_MODE_AUTO', 'AUTO', xcoord(.897), zcoord(.800), .0025)
legend('PRESS_MODE_MAN', 'MAN', xcoord(.982), zcoord(.800), .0025)
# OUTFLOW already has a live paddle at this position.
box('ALT_HORN_CUTOUT_FACE', (.020, .003, .084),
    (xcoord(.741), -.015, zcoord(.777)), ROUTE, .0015)
legend('ALT_HORN_CUTOUT_TITLE', 'ALT\nHORN\nCUTOUT',
       xcoord(.741), zcoord(.695), .003, y=-.017)
cylinder('ALT_HORN_CUTOUT_BUTTON', .0035, .002,
         (xcoord(.741), -.018, zcoord(.738)), RIM)
box('PRESSURIZATION_ALTITUDE_CHART', (.074, .002, .008),
    (xcoord(.887), -.014, zcoord(.892)), RIM, .0006)
legend('PRESS_CHART_CAB', 'CAB ALT  LAND ALT  2000  4000  6000  8000',
       xcoord(.887), zcoord(.887), .00145, y=-.016)
legend('PRESS_CHART_FLT', 'FLT ALT    FL160    FL220    FL260    FL320',
       xcoord(.887), zcoord(.897), .00145, y=-.016)
# Lower strip: coordinates follow the supplied close-up, with exactly one
# physical lever per switch (the photo illustrates more than one lever position).
def strip_text(name, body, u, v, size=.0026):
    return legend('STRIP_'+name, body, xcoord(u), zcoord(v), size)

def strip_switch(identifier, u, v=.950, angles=(-TOGGLE_DETENT_ANGLE, TOGGLE_DETENT_ANGLE), horizontal=False):
    x, z = xcoord(u), zcoord(v)
    pivot = empty('CTRL_'+identifier, (x, -.016, z))
    pivot['controlId'] = identifier
    pivot['controlType'] = 'stripSwitch'
    pivot['minimum'], pivot['maximum'], pivot['step'] = 0, len(angles)-1, 1
    pivot['detentAngles'] = list(angles)
    pivot.rotation_euler.x = angles[0]
    if horizontal:
        box('STRIP_SLOT_'+identifier, (.0062, .002, .016), (x, -.014, z), RIM, .003)
        grip = box('STRIP_GRIP_'+identifier, (.020, .007, .006), (0, -.012, 0), IVORY, .0026)
        grip.parent = pivot
    else:
        # Same lathed bezel, stem and rounded ivory tip as every other overhead toggle.
        mount = empty('TOGGLE_MOUNT_'+identifier, (x, -.011, z))
        build_toggle(identifier, mount, pivot, scale=.74)
    return pivot

# Long black retractable/fixed landing-light housing, with two horizontal ribs.
landing = empty('CTRL_landingLights', (xcoord(.133), -.016, zcoord(.934)))
landing['controlId'], landing['controlType'] = 'landingLights', 'stripCover'
cover = box('LANDING_LIGHTS_COVER', (.070, .008, .015), (0, -.002, 0), RIM, .003)
cover.parent = landing
for idx, dz in enumerate((-.002, .003)):
    rib = box('RETRACTABLE_LANDING_RIB_'+str(idx), (.068, .002, .0014),
              (0, -.0065, dz), STEEL, .0005)
    rib.parent = landing
for idx in range(10):
    cylinder('LANDING_HOUSING_FASTENER_'+str(idx), .0012, .001,
             (xcoord(.054+idx*.017), -.014, zcoord(.963)), STEEL)
strip_text('EXTEND', 'E\nX\nT\nE\nN\nD', .038, .940, .0021)
strip_text('RETRACTABLE', 'RETRACTABLE', .100, .976, .0024)
strip_text('FIXED', 'FIXED', .184, .976, .0024)

strip_switch('runwayTurnoffLeft', .253)
strip_switch('runwayTurnoffRight', .296)
strip_text('RUNWAY_TITLE', 'RUNWAY\nTURNOFF', .274, .914, .0030)
strip_text('RUNWAY_OFF', 'OFF', .275, .932, .0023)
strip_text('RUNWAY_ON', 'ON', .275, .960, .0023)
strip_switch('taxiMode', .337, angles=(-TOGGLE_DETENT_ANGLE, 0, TOGGLE_DETENT_ANGLE))
strip_text('TAXI_TITLE', 'TAXI', .337, .908, .0031)
strip_text('TAXI_DIM', 'OFF', .323, .931, .0019)
strip_text('TAXI_ON', 'ON', .350, .943, .0021)
strip_text('TAXI_AUTO', 'AUTO', .324, .973, .0019)
strip_switch('APU_START', .377, angles=(-TOGGLE_DETENT_ANGLE, 0, TOGGLE_DETENT_ANGLE))
strip_text('APU_TITLE', 'APU', .390, .908, .0031)
for i, label in enumerate(('OFF', 'ON', 'START')):
    strip_text('APU_'+label, label, .400, .936+i*.019, .0021)
for idx, u in enumerate((.361, .429)):
    box('STRIP_DIVIDER_'+str(idx), (.0005, .0004, .037),
        (xcoord(u), -.012, zcoord(.950)), WHITE, 0)

strip_text('ENGINE_TITLE', 'ENGINE START', .562, .907, .0031)
for idx, u in enumerate((.465, .650), start=1):
    identifier = 'start'+str(idx)
    root = empty('CTRL_'+identifier, (xcoord(u), -.016, zcoord(.953)))
    root['controlId'], root['controlType'] = identifier, 'stripRotary'
    root['minimum'], root['maximum'], root['step'] = 0, 3, 1
    # AUTO (0) straight up; GRD (1) to its legend at upper left; CONT (2) and
    # FLT (3) to the right. Positive runtime rotation.z turns the pointer left.
    root['detentAngles'] = [0, 1.08, -1.08, -1.6]
    cylinder('STRIP_START_BEZEL_'+identifier, .009, .002,
             (xcoord(u), -.014, zcoord(.953)), STEEL)
    dial = panel_prism('STRIP_START_DIAL_'+identifier, selector_outline(0, 0, .0084),
                       -.005, .007, IVORY, .001)
    dial.parent = root
    paddle = box('STRIP_START_PADDLE_'+identifier, (.004, .004, .016),
                 (0, -.010, .002), IVORY, .0018)
    paddle.parent = root
    index = box('STRIP_START_INDEX_'+identifier, (.00065, .0005, .008),
                (0, -.0123, .004), RIM, .00015)
    index.parent = root
    for label, du, v in [('GRD', -.027, .937), ('AUTO', 0, .925),
                         ('CONT', .030, .937), ('FLT', .036, .954)]:
        strip_text(identifier+'_'+label, label, u+du, v, .0021)
    strip_text(identifier+'_NUMBER', str(idx), u, .984, .0026)

ignition = strip_switch('ignitionSelector', .563, .943, (-.55, 0, .55), horizontal=True)
ignition['controlType'] = 'stripHorizontal'
ignition.rotation_euler.x = 0
# The ignition selector uses a broad lateral grip instead of an upright toggle.
strip_text('IGN_BOTH', 'BOTH', .563, .921, .0024)
# Clear of the 20 mm grip (+/-.025 u) and its travel, as on the reference panel.
strip_text('IGN_LEFT', 'IGN\nL', .528, .966, .0021)
strip_text('IGN_RIGHT', 'IGN\nR', .598, .966, .0021)

for identifier, u, title in [('logoLight', .750, 'LOGO'),
                            ('positionLightMode', .797, 'POSITION'),
                            ('beacon', .852, 'ANTI\nCOLLISION'),
                            ('wingLight', .892, 'WING'),
                            ('wheelWellLight', .931, 'WHEEL\nWELL')]:
    strip_switch(identifier, u, angles=(0, TOGGLE_DETENT_ANGLE, -TOGGLE_DETENT_ANGLE) if identifier == 'positionLightMode' else (-TOGGLE_DETENT_ANGLE, TOGGLE_DETENT_ANGLE))
    strip_text(identifier+'_TITLE', title, u, .914 if '\n' in title else .912 if identifier == 'positionLightMode' else .919, .0030)
    strip_text(identifier+'_OFF', 'OFF', u+.015 if identifier == 'positionLightMode' else u-.014,
               .950 if identifier == 'positionLightMode' else .932, .0019)
    if identifier == 'positionLightMode':
        strip_text(identifier+'_STROBE', 'STROBE &\nSTEADY', u, .932, .0017)
    strip_text(identifier+'_ON', 'STEADY' if identifier == 'positionLightMode' else 'ON',
               u, .976, .0021)
scratch_layer()

for z in (-HEIGHT/2+.004, HEIGHT/2-.004):
    for x in ((xcoord(.06), xcoord(.94)) if z < 0 else (-WIDTH/2+.004, WIDTH/2-.004)):
        cylinder('Corner fastener', .0018, .002, (x, -.013, z), RIM)

# Bind all parts of a modeled warning to the same state. Unmodeled door warnings
# remain reference artwork; this visual change does not invent door-open states.
for obj in list(bpy.data.objects):
    if obj.name.startswith('STATIC_LENS_') and obj.get('annunciator') and obj.get('annunciatorStyle') == 'legendOnly':
        name = obj.name.removeprefix('STATIC_LENS_')
        for part_name in ['STATIC_TEXT_'+name] + ['STATIC_BORDER_'+name+'_'+str(i) for i in range(4)]:
            part = bpy.data.objects.get(part_name)
            if part:
                part['annunciatorText'] = obj['annunciator']
                if part_name.startswith('STATIC_BORDER_'):
                    part['annunciatorBorder'] = True

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'assets/blender/reference-overhead.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/reference-overhead.glb'),
                          export_format='GLB', use_selection=True, export_apply=True,
                          export_extras=True)

# A straight-on visual checkpoint, added only after saving/exporting the asset.
if os.environ.get('OVERHEAD_SKIP_PREVIEW') == '1':
    sys.exit(0)
# Import the separate fuel module into the preview after exporting, so the
# inspection image shows the assembled overhead without duplicating its GLB.
fuel_glb = ROOT / 'public/models/fuel-pump-reference.glb'
if fuel_glb.exists():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(fuel_glb))
    imported = set(bpy.data.objects) - before
    mount = empty('Preview fuel insert mount', (-.156, -.020, -.090))
    mount.scale.x = .95
    for obj in imported:
        if obj.parent is None:
            obj.parent = mount
bpy.ops.object.camera_add(location=(0, -.85, 0))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, 0, 0)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = .414
bpy.context.scene.camera = camera
bpy.ops.object.light_add(type='AREA', location=(-.2, -.4, .5))
light = bpy.context.object
light.data.energy = 2.2
light.data.size = .55
light.rotation_euler = (Vector((0, 0, 0))-light.location).to_track_quat('-Z', 'Y').to_euler()
world = bpy.data.worlds.new('Preview studio')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.12, .14, .15, 1)
bpy.context.scene.world = world
render = bpy.context.scene.render
render.engine = 'CYCLES'
bpy.context.scene.cycles.samples = int(os.environ.get('OVERHEAD_PREVIEW_SAMPLES', '16'))
render.resolution_x = 1400
render.resolution_y = 1400
render.resolution_percentage = int(os.environ.get('OVERHEAD_PREVIEW_SCALE', '100'))
render.filepath = str(ROOT / 'assets/blender/reference-overhead-preview.png')
bpy.ops.render.render(write_still=True)
