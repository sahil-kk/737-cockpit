"""Build the first simulation-ready 737 overhead electrical panel asset.

The resulting GLB deliberately keeps each usable control under a named CTRL_ empty.
React can identify a clicked mesh by walking up to that parent and animate the same
object around its authored pivot.

Usage:
    blender --background --python scripts/blender/build_electrical_panel.py
"""

from pathlib import Path
import math
import runpy

import bpy


ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "assets" / "blender"
PUBLIC_DIR = ROOT / "public" / "models"

ASSET_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
build_toggle = runpy.run_path(str(ROOT / 'scripts/blender/toggle_geometry.py'))['build_toggle']


def material(name, color, metallic=0.0, roughness=0.55, emission=None):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1.0)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    if emission:
        shader.inputs["Emission Color"].default_value = (*emission, 1.0)
        shader.inputs["Emission Strength"].default_value = 1.4
    return mat


PANEL = material("MAT_PANEL", (0.075, 0.09, 0.10), metallic=0.15, roughness=0.72)
EDGE = material("MAT_EDGE", (0.004, 0.006, 0.007), metallic=0.4, roughness=0.45)
CONTROL = material("MAT_CONTROL", (0.76, 0.78, 0.76), metallic=0.32, roughness=0.36)
CONTROL_DARK = material("MAT_CONTROL_DARK", (0.055, 0.06, 0.06), metallic=0.2, roughness=0.42)
WHITE = material("MAT_LETTERING", (0.88, 0.9, 0.86), roughness=0.75, emission=(0.08, 0.08, 0.07))
AMBER = material("MAT_ANNUNCIATOR_AMBER", (0.22, 0.09, 0.012), roughness=0.32, emission=(0.32, 0.1, 0.01))
GREEN = material("MAT_ANNUNCIATOR_GREEN", (0.018, 0.19, 0.055), roughness=0.32, emission=(0.02, 0.25, 0.07))


def cube(name, dimensions, location=(0, 0, 0), mat=PANEL, bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Edge bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    if parent:
        obj.parent = parent
    return obj


def cylinder(name, radius, depth, location=(0, 0, 0), mat=EDGE, parent=None, vertices=24):
    # Blender cylinder axis Z -> rotate onto panel normal (-Y).
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler.x = math.pi / 2
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def empty(name, location, control_type):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.empty_display_type = "PLAIN_AXES"
    obj["controlType"] = control_type
    return obj


def text(name, body, location, size=0.011, align="CENTER"):
    curve = bpy.data.curves.new(name + "_CURVE", "FONT")
    curve.body = body
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.size = size
    curve.extrude = 0.00025
    curve.resolution_u = 2
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler.x = math.pi / 2
    obj.data.materials.append(WHITE)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
    return obj


def toggle(control_id, x, z, label):
    mount = empty(control_id + '_MOUNT', (x, -.012, z), 'mount')
    root = empty("CTRL_" + control_id, (x, -0.026, z), "toggle")
    build_toggle(control_id, mount, root, scale=2.6)
    text("LABEL_" + control_id, label, (x, -0.028, z - 0.045), 0.0095)
    return root


def push_button(control_id, x, z, label):
    cube(control_id + "_BEZEL", (0.064, 0.012, 0.046), (x, -0.019, z), EDGE, 0.005)
    root = empty("CTRL_" + control_id, (x, -0.029, z), "push")
    cap = cube(control_id + "_CAP", (0.053, 0.018, 0.035), (0, -0.009, 0), CONTROL_DARK, 0.004, root)
    cap["hitTarget"] = True
    text("LABEL_" + control_id, label, (x, -0.041, z - 0.038), 0.0088)
    return root


def annunciator(name, x, z, label, mat):
    obj = cube("ANN_" + name, (0.066, 0.01, 0.032), (x, -0.021, z), mat, 0.003)
    obj["annunciator"] = name
    text("ANN_LABEL_" + name, label, (x, -0.028, z), 0.0068)
    return obj


# Main plate and raised border. The panel is authored in Blender's X/Z plane facing -Y;
# glTF exports it in X/Y facing +Z, convenient for mounting in Three.js.
cube("PANEL_ELECTRICAL", (0.24, 0.016, 0.65), (0, 0, 0), PANEL, 0.005)
cube("PANEL_BORDER_TOP", (0.24, 0.008, 0.006), (0, -0.01, 0.322), EDGE, 0.002)
cube("PANEL_BORDER_BOTTOM", (0.24, 0.008, 0.006), (0, -0.01, -0.322), EDGE, 0.002)
cube("PANEL_BORDER_LEFT", (0.006, 0.008, 0.65), (-0.117, -0.01, 0), EDGE, 0.002)
cube("PANEL_BORDER_RIGHT", (0.006, 0.008, 0.65), (0.117, -0.01, 0), EDGE, 0.002)

text("TITLE_ELECTRICAL", "ELECTRICAL POWER", (0, -0.012, 0.295), 0.014)

# Every clickable control below maps to a real state transition in aircraftStore.
toggle("BATTERY", -0.057, 0.22, "BATTERY")
toggle("STANDBY_POWER", 0.057, 0.22, "STANDBY PWR")
push_button("GROUND_POWER", -0.057, 0.09, "GROUND PWR")
toggle("BUS_TRANSFER", 0.057, 0.09, "BUS TRANSFER")
toggle("APU_START", -0.057, -0.04, "APU START")
push_button("APU_GENERATOR", 0.057, -0.04, "APU GEN")

annunciator("BUS_POWERED", -0.057, -0.15, "BUS POWER", GREEN)
annunciator("APU_RUNNING", 0.057, -0.15, "APU RUN", GREEN)
annunciator("APU_GENERATOR_ON", 0.057, -0.215, "APU GEN", GREEN)
annunciator("BAT_DISCHARGE", -0.057, -0.215, "BAT DISCH", AMBER)
annunciator("GROUND_CONNECTED", 0, -0.28, "GRD PWR", GREEN)

# Asset metadata survives the GLB export and documents its contract.
panel = bpy.data.objects["PANEL_ELECTRICAL"]
panel["asset"] = "737 overhead electrical panel"
panel["schemaVersion"] = 1

# Save an editable source file before adding preview-only scene objects.
bpy.ops.wm.save_as_mainfile(filepath=str(ASSET_DIR / "overhead-electrical-panel.blend"))

# Export only the authored asset.
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=str(PUBLIC_DIR / "overhead-electrical-panel.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_extras=True,
)

# Create a deterministic Blender preview for visual verification.
bpy.ops.object.camera_add(location=(0, -0.92, 0.02), rotation=(math.radians(90), 0, 0))
camera = bpy.context.object
camera.name = "PREVIEW_CAMERA"
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 0.74
bpy.context.scene.camera = camera

def point_at(obj, target):
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

from mathutils import Vector
point_at(camera, Vector((0, 0, 0)))

bpy.ops.object.light_add(type="AREA", location=(-0.3, -0.55, 0.5))
key = bpy.context.object
key.data.energy = 90
key.data.shape = "RECTANGLE"
key.data.size = 0.8
point_at(key, Vector((0, 0, 0)))

bpy.ops.object.light_add(type="AREA", location=(0.45, -0.3, -0.15))
fill = bpy.context.object
fill.data.energy = 45
fill.data.size = 0.5
point_at(fill, Vector((0, 0, 0)))

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 700
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(ASSET_DIR / "overhead-electrical-panel-preview.png")
scene.world = bpy.data.worlds.new("Preview World")
scene.world.color = (0.008, 0.01, 0.012)
bpy.ops.render.render(write_still=True)

print("Wrote:")
print(ASSET_DIR / "overhead-electrical-panel.blend")
print(PUBLIC_DIR / "overhead-electrical-panel.glb")
print(ASSET_DIR / "overhead-electrical-panel-preview.png")

# Adjacent fuel panel: independently named pump levers and pressure annunciators.
# Reuse the same material/control library, with a separate editable source/export.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
cube('PANEL_FUEL', (0.24, 0.016, 0.29), mat=PANEL, bevel=0.005)
text('TITLE_FUEL', 'FUEL PUMPS', (0, -0.012, 0.125), 0.014)
for row, bank in enumerate(['CENTER', 'LEFT', 'RIGHT']):
    z = 0.065 - row * 0.075
    for col, position in enumerate(['FWD', 'AFT']):
        x = -0.058 if col == 0 else 0.058
        control_id = bank + '_' + position
        control = toggle(control_id, x, z, bank + ' ' + position)
        # Fuel controls share the library but are smaller than electrical controls.
        control.scale = (0.65, 0.65, 0.65)
        annunciator(control_id + '_LOW_PRESSURE', x, z + 0.028, 'LOW PRESS', AMBER)
bpy.ops.wm.save_as_mainfile(filepath=str(ASSET_DIR / 'overhead-fuel-panel.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(PUBLIC_DIR / 'overhead-fuel-panel.glb'),
    export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
print('Wrote overhead-fuel-panel.blend and overhead-fuel-panel.glb')
