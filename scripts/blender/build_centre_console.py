"""First console checkpoint: detailed legacy CDU and layout blockout.

Run: blender --background --python scripts/blender/build_centre_console.py
Local panel coordinates are X/Z, facing -Y (glTF: X/Y facing +Z).
Dimensions are proportional estimates; runtime placement uses source bounds.
"""
from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets/blender'
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal=0, rough=.5):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    return m


PANEL = material('CDU charcoal', (.055, .062, .068), .08, .72)
EDGE = material('CDU bezel', (.012, .015, .018), .12, .38)
KEY = material('CDU key rubber', (.028, .032, .036), 0, .72)
WHITE = material('CDU legends', (.86, .88, .82), 0, .62)
METAL = material('CDU fasteners', (.34, .36, .38), .85, .24)
GLASS = material('CDU unpowered screen', (.002, .004, .005), 0, .18)


def empty(name, loc=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.parent = parent
    return obj


def box(name, dims, loc, mat, bevel=.001, parent=None):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_cube_add()
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.location = loc
    obj.parent = parent
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Manufactured edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return obj


def text(name, body, loc, size, parent=None, mat=WHITE):
    bpy.ops.object.select_all(action='DESELECT')
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body = body
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.size = size
    curve.space_line = .82
    curve.resolution_u = 3
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler.x = math.pi / 2
    obj.parent = parent
    curve.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    return obj


def key(id, label, x, z, width=.024, height=.011, size=.0044):
    pivot = empty('KEY_' + id, (x, -.012, z), cdu)
    pivot['key'] = id
    pivot['controlType'] = 'push'
    box('CAP_' + id, (width, .004, height), (0, 0, 0), KEY, .0011, pivot)
    text('LEGEND_' + id, label, (0, -.00215, 0), size, pivot)


cdu = empty('CDU')
box('CDU housing', (.18, .034, .29), (0, .012, 0), EDGE, .004, cdu)
box('CDU faceplate', (.176, .005, .286), (0, -.006, 0), PANEL, .002, cdu)
# A four-piece frame leaves a real recess instead of layering coplanar faces.
for x in [-.064, .064]:
    box('Screen side bezel', (.008, .009, .108), (x, -.009, .081), EDGE, .002, cdu)
for z in [.027, .135]:
    box('Screen horizontal bezel', (.136, .009, .008), (0, -.009, z), EDGE, .002, cdu)
bpy.ops.mesh.primitive_plane_add(size=2, location=(0, -.010, .081), rotation=(math.pi / 2, 0, 0))
screen = bpy.context.object
screen.name = 'CDU_SCREEN'
screen.scale = (.060, .050, 1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
screen.parent = cdu
screen.data.materials.append(GLASS)
screen['display'] = 'cdu'
for side, x in [('L', -.078), ('R', .078)]:
    for row in range(6):
        z = .122 - row * .017
        key(f'{side}{row + 1}', '', x, z, .012, .007)
        box('Line select index', (.004, .0004, .0007), (x + (.009 if side == 'L' else -.009), -.009, z), WHITE, 0, cdu)

function_rows = [
    [('INIT_REF', 'INIT\nREF'), ('RTE', 'RTE'), ('CLB', 'CLB'), ('CRZ', 'CRZ'), ('DES', 'DES')],
    [('MENU', 'MENU'), ('LEGS', 'LEGS'), ('DEP_ARR', 'DEP\nARR'), ('HOLD', 'HOLD'), ('PROG', 'PROG')],
    [('N1_LIMIT', 'N1\nLIMIT'), ('FIX', 'FIX'), ('PREV', 'PREV\nPAGE'), ('NEXT', 'NEXT\nPAGE'), ('EXEC', 'EXEC')],
]
for row, keys in enumerate(function_rows):
    for col, (id, label) in enumerate(keys):
        key(id, label, -.063 + col * .0315, .012 - row * .016, size=.0036)
for row, letters in enumerate(['ABCDE', 'FGHIJ', 'KLMNO', 'PQRST', 'UVWXY', 'Z /']):
    keys = list(letters) if row != 5 else ['Z', 'SP', 'DEL', '/', 'CLR']
    for col, letter in enumerate(keys):
        key(letter, letter, -.004 + col * .016, -.045 - row * .016, .013, .012, .0041)
for row, numbers in enumerate(['123', '456', '789', '.0±']):
    for col, number in enumerate(numbers):
        key(number, number, -.072 + col * .019, -.052 - row * .021, .015, .015, .005)
key('BRT', 'BRT', -.07, -.135, .023, .009, .0035)
key('DIM', 'DIM', -.039, -.135, .023, .009, .0035)
box('EXEC annunciator', (.015, .0005, .0017), (.063, -.009, -.010), WHITE, .0003, cdu)
for x in [-.079, .079]:
    for z in [-.138, .137]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.0025, depth=.0012, location=(x, -.0095, z), rotation=(math.pi / 2, 0, 0))
        screw = bpy.context.object
        screw.name = 'CDU captive screw'
        screw.parent = cdu
        screw.data.materials.append(METAL)
        box('Screw slot', (.0033, .0003, .0005), (x, -.0102, z), EDGE, 0, cdu)

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'centre-cdu.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/centre-cdu.glb'), export_format='GLB',
                          use_selection=True, export_apply=True, export_extras=True)

# Render the exact exported hardware. Preview text is added only after export.
PREVIEW = material('Preview phosphor', (.45, .7, .55))
for i, line in enumerate(['RTE  1', 'ORIGIN       DEST', '----         ----', '', 'ROUTE ENTRY', '', '', '', 'ACTIVATE>', '________________', '']):
    text('Preview line', line, (0, -.0102, .122 - i * .0085), .0043, cdu, PREVIEW)

def render(path, position, target, ortho, width=1100, height=1500):
    bpy.ops.object.camera_add(location=position)
    camera = bpy.context.object
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = ortho
    scene = bpy.context.scene
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.15, .15, .15, 1)
    for loc, energy, size in [((-.2, -.4, .5), 12, .4), ((.3, -.2, .1), 5, .3)]:
        bpy.ops.object.light_add(type='AREA', location=loc)
        light = bpy.context.object
        light.data.energy = energy
        light.data.shape = 'DISK'
        light.data.size = size
        light.rotation_euler = (Vector(target) - light.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / path)
    bpy.ops.render.render(write_still=True)

render('centre-cdu-preview.png', (.13, -.7, .22), (0, 0, 0), .36)

# Full-console blockout in source-world coordinates; not mounted as dummy runtime controls.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
block = material('Blockout graphite', (.085, .10, .11), .05, .7)
sections = [
    ('UPPER DU', (.066, .012, .067), (.003, -.86, 1.115)),
    ('LOWER DU', (.065, .087, .008), (.003, -.830, 1.060)),
    ('CAPT CDU', (.057, .087, .009), (.069, -.830, 1.060)),
    ('FO CDU', (.057, .087, .009), (-.0575, -.830, 1.060)),
    ('THROTTLE QUADRANT', (.13, .17, .10), (.003, -.70, .998)),
    ('AFT PEDESTAL', (.157, .24, .10), (.003, -.48, .992)),
]
for name, dims, loc in sections:
    panel = box(name, dims, loc, block, .003)
    if name in ['LOWER DU', 'CAPT CDU', 'FO CDU']:
        panel.rotation_euler.x = math.radians(-26)
    label = text('BLOCKOUT ' + name, name, (loc[0], loc[1], loc[2] + dims[2] / 2 + .002), .004)
    label.rotation_euler = (0, 0, math.pi)
box('Forward stand support', (.19, .09, .11), (.003, -.83, .993), block, .003)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'centre-console-blockout.blend'))
render('centre-console-blockout.png', (.36, -.28, 1.45), (0, -.68, 1.03), .65, 1400, 1000)
