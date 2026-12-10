"""Build the photo-guided 737 fuel-pump overhead insert.

Run: blender --background --python scripts/blender/build_fuel_pump_reference.py
The six authored pump roots and crossfeed selector operate their systems. Fuel
temperature/filter and unmodeled shutoff-valve hardware remain visual-only. One lever per
pump is exported; the reference's overlaid ON/OFF positions are not duplicated.
"""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from toggle_geometry import build_toggle, TOGGLE_DETENT_ANGLE
from annunciator_style import AMBER_FACE, AMBER_LEGEND, AMBER_BORDER, bold_legend_font, outline
from paint_texture import weathered_paint

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metallic=0, roughness=.66, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    if emission:
        shader.inputs['Emission Color'].default_value = (*color, 1)
        shader.inputs['Emission Strength'].default_value = emission
    return mat


TOP = material('Upper fuel panel blue grey', (.285, .308, .327), .06, .82)
LOWER = material('Pump panel brushed pale grey', (.67, .68, .66), .08, .72)
STRIP = material('Crossfeed panel silver', (.69, .70, .68), .08, .7)
BLACK = material('Recessed charcoal', (.016, .022, .026), .12)
METAL = material('Steel fasteners', (.27, .30, .32), .68, .38)
IVORY = material('Ivory pump grips', (.81, .81, .76), 0, .48)
WHITE = material('White engraved legends', (.86, .88, .84), 0, .68, .16)
DARK_LABEL = material('Black screenprint on light insert', (.045, .050, .052), 0, .84)
AMBER = material('Amber annunciator black glass', AMBER_FACE, 0, .7)
AMBER_TEXT = material('Amber backlit legends', AMBER_LEGEND, 0, .6, 1.5)
AMBER_OUTLINE = material('Amber lens outline', AMBER_BORDER, 0, .7, .65)
ANNUNCIATOR_FONT = bold_legend_font()
BLUE = material('Blue valve lens', (.015, .18, .49), .04, .26, .27)

for paint, tint, seed in ((TOP, (.285,.308,.327), 61),
                          (LOWER, (.67,.68,.66), 73),
                          (STRIP, (.69,.70,.68), 83)):
    weathered_paint(paint, tint, seed, ROOT)

WIDTH, HEIGHT = .090, .140


def xy(u, v):
    return ((u-.5)*WIDTH, (.5-v)*HEIGHT)


def box(name, size, pos, mat, bevel=.0005, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Soft corners', 'BEVEL')
        mod.width = min(bevel, min(size)*.3)
        mod.segments = 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    if parent:
        obj.parent = parent
    return obj


def cylinder(name, radius, depth, pos, mat, parent=None, vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius,
                                        depth=depth, location=pos,
                                        rotation=(math.pi/2, 0, 0))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def text(name, body, u, v, size=.0028, y=-.012, mat=WHITE):
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body = body
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.size = size
    if mat == AMBER_TEXT:
        curve.font = ANNUNCIATOR_FONT
    curve.space_line = .84
    curve.extrude = .00005
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    x, z = xy(u, v)
    obj.location = (x, y, z)
    obj.rotation_euler.x = math.pi/2
    curve.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    return obj


def line(name, u0, v0, u1, v1, width=.0008, mat=BLACK):
    a = Vector((*xy(u0, v0),))
    b = Vector((*xy(u1, v1),))
    # xy returns X,Z; create a box on the front-facing X/Z plane.
    dx, dz = b.x-a.x, b.y-a.y
    obj = box(name, (width, .001, math.hypot(dx, dz)),
              ((a.x+b.x)/2, -.012, (a.y+b.y)/2), mat, width*.15)
    obj.rotation_euler.y = math.atan2(-dx, dz)
    return obj


def lamp(name, caption, u, v, color, width=.155, height=.043, dynamic=False):
    x, z = xy(u, v)
    w, h = width*WIDTH, height*HEIGHT
    box(name+'_socket', (w+.0017, .0024, h+.0015), (x, -.010, z), BLACK, .0003)
    pane = box(name+'_lens', (w, .001, h), (x, -.0118, z), color, .00025)
    borders = outline(name+'_border', w, h, x, -.01255, z, AMBER_OUTLINE, box) if color == AMBER else []
    if color == AMBER:
        pane['annunciatorStyle'] = 'legendOnly'
    if dynamic:
        pane.name = 'ANN_' + name
        pane['annunciator'] = name
    caption_mesh = text(name+'_legend', caption, u, v,
                        .00265 if len(caption) < 19 else .0022,
                        y=-.0128, mat=AMBER_TEXT if color == AMBER else WHITE)
    if color == AMBER:
        caption_mesh['annunciatorAmberLegend'] = True
    if dynamic:
        caption_mesh['annunciatorText'] = name
        for border in borders:
            border['annunciatorText'], border['annunciatorBorder'] = name, True
    return pane


def screw(name, u, v, radius=.0022, cross=False):
    x, z = xy(u, v)
    cylinder(name+'_head', radius, .0018, (x, -.009, z), METAL, vertices=24)
    box(name+'_slot', (radius*1.30, .0003, .00042),
        (x, -.0102, z), BLACK, 0)
    if cross:
        box(name+'_cross_slot', (.00042, .0003, radius*1.30),
            (x, -.0103, z), BLACK, 0)


# Upper temperature/valve subpanel, separate crossfeed cover, lower pumps.
box('FUEL_PANEL_BACKPLATE', (WIDTH+.002, .006, HEIGHT+.002),
    (0, .006, 0), BLACK, .001)
box('FUEL_TOP_FACE', (WIDTH, .005, HEIGHT*.326),
    (0, 0, xy(.5, .163)[1]), TOP, .0006)
box('FUEL_CROSSFEED_FACE', (WIDTH, .005, HEIGHT*.329),
    (0, 0, xy(.5, .4905)[1]), STRIP, .0006)
box('FUEL_PUMPS_FACE', (WIDTH, .005, HEIGHT*.345),
    (0, 0, xy(.5, .8275)[1]), LOWER, .0006)
for edge in (.326, .655):
    line('Panel seam', 0, edge, 1, edge, .001, METAL)

# The static dial recreates the tick arc and fixed needle of the photograph.
gx, gz = xy(.505, .145)
radius = .0156
cylinder('FUEL_TEMP_OUTER_RIM', radius+.0017, .0025, (gx, -.008, gz), METAL, vertices=64)
cylinder('FUEL_TEMP_BLACK_FACE', radius, .0017, (gx, -.010, gz), BLACK, vertices=64)
for i in range(49):
    # Leave clear pockets for the four large numerals instead of engraving
    # ticks through their strokes.
    if i in (7, 18, 30, 41):
        continue
    angle = math.radians(-137 + i*5.7)
    r = radius*(.86 if i%4 else .78)
    cx, cz = gx+math.sin(angle)*r, gz+math.cos(angle)*r
    tick = box('FUEL_TEMP_TICK', (.00042, .0003, .0015 if i%4 else .0025),
               (cx, -.0112, cz), WHITE, 0)
    tick.rotation_euler.y = angle
for caption, u, v in [('-40', .411, .190), ('-20', .405, .111),
                      ('0', .505, .068), ('20', .605, .111), ('40', .599, .190)]:
    text('FUEL_TEMP_NUMBER_'+caption, caption, u, v, .0026, y=-.0114)
text('FUEL_TEMP_LEGEND', 'FUEL TEMP', .505, .105, .0017, y=-.0115)
text('FUEL_TEMP_C', '°C', .414, .232, .0024, y=-.0115)
cylinder('FUEL_TEMP_HUB', .0039, .003, (gx, -.013, gz), BLACK)
line('Fuel temperature needle', .505, .158, .505, .233, .0011, METAL)

# Photo-matched valve/filter advisories; no valve/crossfeed simulation yet.
lamp('ENG_VALVE_CLOSED', 'ENG VALVE\nCLOSED', .211, .057, BLUE, .155, .046)
lamp('SPAR_VALVE_UPPER', 'SPAR VALVE\nCLOSED', .787, .057, BLUE, .164, .046)
lamp('SPAR_VALVE_LOWER', 'SPAR VALVE\nCLOSED', .787, .117, BLUE, .164, .046)
lamp('FILTER_BYPASS_LEFT', 'FILTER\nBYPASS', .220, .287, AMBER, .161, .050)
lamp('VALVE_OPEN', 'VALVE\nOPEN', .505, .287, BLUE, .154, .050, dynamic=True)
lamp('FILTER_BYPASS_RIGHT', 'FILTER\nBYPASS', .791, .287, AMBER, .161, .050)
# The reference has one engine-valve lens and two spar-valve lenses here;
# extra prototype L/R FWD/AFT lenses used to overlap this row.

# Black routed fuel manifold traces and single neutral crossfeed selector.
for name, a, b in [
    ('Top left pipe', (.185,.326), (.185,.380)),
    ('Top right pipe', (.815,.326), (.815,.380)),
    ('Crossfeed top', (.185,.384), (.815,.384)),
    ('Crossfeed left', (.205,.396), (.205,.620)),
    ('Crossfeed right', (.795,.396), (.795,.620)),
    ('Crossfeed branch left', (.205,.475), (.385,.475)),
    ('Crossfeed branch right', (.615,.475), (.795,.475)),
    ('Crossfeed lower left', (.205,.650), (.398,.650)),
    ('Crossfeed lower right', (.602,.650), (.795,.650)),
]:
    line(name, *a, *b, .0010)
text('CROSSFEED_LEFT', 'CROSS', .320, .358, .0032, y=-.012, mat=DARK_LABEL)
text('CROSSFEED_RIGHT', 'FEED', .680, .358, .0032, y=-.012, mat=DARK_LABEL)
kx, kz = xy(.505, .390)
cylinder('CROSSFEED_SHADOW', .0102, .002, (kx, -.010, kz), METAL)
selector = bpy.data.objects.new('CTRL_crossfeed', None)
bpy.context.collection.objects.link(selector)
selector.location = (kx, -.013, kz)
selector['controlId'], selector['controlType'] = 'crossfeed', 'stripRotary'
selector['minimum'], selector['maximum'], selector['step'] = 0, 1, 1
selector['detentAngles'], selector['detentLabels'] = [0, math.pi/2], ['CLOSED', 'OPEN']
knob = cylinder('CROSSFEED_KNOB', .0094, .005, (0, 0, 0), IVORY)
knob.parent = selector
grip = box('CROSSFEED_GRIP', (.018, .003, .0035), (0, -.004, 0), IVORY, .001)
grip.parent = selector
line('Crossfeed black index', .430, .390, .580, .390, .0006)


def pump(identifier, label, u, v, pressure_v):
    x, z = xy(u, v)
    lamp(identifier+'_LOW_PRESSURE', 'LOW\nPRESSURE', u, pressure_v,
         AMBER, .148, .050, dynamic=True)
    mount = bpy.data.objects.new('MOUNT_'+identifier, None)
    bpy.context.collection.objects.link(mount)
    mount.location = (x, -.010, z)
    pivot = bpy.data.objects.new('CTRL_'+identifier, None)
    bpy.context.collection.objects.link(pivot)
    pivot.location = (x, -.015, z)
    pivot.rotation_euler.x = -TOGGLE_DETENT_ANGLE
    pivot['controlId'] = identifier
    pivot['controlType'] = 'toggle'
    pivot['detentAngles'] = [-TOGGLE_DETENT_ANGLE, TOGGLE_DETENT_ANGLE]
    pivot['detentLabels'] = ['OFF', 'ON']
    build_toggle(identifier, mount, pivot, scale=.56)
    text('OFF_'+identifier, 'OFF', u+.081, v-.020, .0021, mat=DARK_LABEL)
    text('ON_'+identifier, 'ON', u+.081, v+.030 if identifier.startswith('CENTER_') else v+.055,
         .0021, mat=DARK_LABEL)
    if not identifier.startswith('CENTER_'):
        text('PUMP_LABEL_'+identifier, label, u, v+.093, .0026, mat=DARK_LABEL)


# Image shows superimposed ON/OFF states; export one handle per root.
pump('CENTER_FWD', 'CTR L', .416, .605, .504)
pump('CENTER_AFT', 'CTR R', .586, .605, .504)
text('CENTRE_LEFT_LABEL', 'L', .307, .612, .003, mat=DARK_LABEL)
text('CENTRE_RIGHT_LABEL', 'R', .698, .612, .003, mat=DARK_LABEL)
text('PUMPS_TITLE', 'FUEL\nPUMPS', .5, .770, .0030, mat=DARK_LABEL)
pump('LEFT_FWD', 'L 1', .195, .827, .689)
pump('LEFT_AFT', 'L 2', .371, .827, .689)
pump('RIGHT_FWD', 'R 1', .663, .827, .689)
pump('RIGHT_AFT', 'R 2', .837, .827, .689)
for idx, (u, v) in enumerate(((.09,.04),(.35,.04),(.66,.04),(.91,.04),
                               (.08,.36),(.92,.36),(.08,.62),(.92,.62),
                               (.09,.96),(.91,.96))):
    screw('FUEL_FASTENER_'+str(idx), u, v, cross=idx%3==0)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender/fuel-pump-reference.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/fuel-pump-reference.glb'),
                          export_format='GLB', use_selection=True,
                          export_apply=True, export_extras=True)

# Neutral studio view for comparison with the supplied straight-on photograph.
bpy.ops.object.camera_add(location=(0, -.48, 0))
cam = bpy.context.object
cam.rotation_euler = (Vector((0, 0, 0))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type = 'ORTHO'
cam.data.ortho_scale = .147
bpy.context.scene.camera = cam
bpy.ops.object.light_add(type='AREA', location=(-.13,-.24,.24))
light = bpy.context.object
light.data.energy = .95
light.data.size = .25
light.rotation_euler = (Vector((0,0,0))-light.location).to_track_quat('-Z','Y').to_euler()
world = bpy.data.worlds.new('Fuel panel preview')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.18,.20,.22,1)
bpy.context.scene.world = world
render = bpy.context.scene.render
render.engine = 'CYCLES'
bpy.context.scene.cycles.samples = 24
render.resolution_x = 1000
render.resolution_y = 1550
render.resolution_percentage = 100
render.filepath = str(ROOT/'assets/blender/fuel-pump-reference-preview.png')
bpy.ops.render.render(write_still=True)
