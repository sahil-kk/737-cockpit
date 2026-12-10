"""Render the shared toggle geometry for visual inspection."""
from pathlib import Path
import runpy
import math
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
lib = runpy.run_path(str(root / 'scripts/blender/toggle_geometry.py'))
for index, angle in enumerate([22, 0, -22]):
    mount = bpy.data.objects.new('MOUNT_' + str(index), None)
    bpy.context.collection.objects.link(mount)
    mount.location.x = (index - 1) * .033
    moving = bpy.data.objects.new('MOVING_' + str(index), None)
    bpy.context.collection.objects.link(moving)
    moving.location = (mount.location.x, -.005, 0)
    moving.rotation_euler.x = math.radians(angle)
    lib['build_toggle']('TOGGLE_' + str(index), mount, moving)
bpy.ops.mesh.primitive_cube_add(location=(0, .003, 0), scale=(.060, .003, .025))
bpy.context.object.data.materials.append(lib['material']('CHARCOAL', (.045, .052, .058), .1, .7))
bpy.ops.object.camera_add(location=(.052, -.13, .075))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, -.006, 0)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = .135
scene = bpy.context.scene
scene.camera = camera
for location, power, size in [((-.05, -.06, .1), .15, .08), ((.06, -.04, .04), .07, .05)]:
    bpy.ops.object.light_add(type='AREA', location=location)
    light = bpy.context.object
    light.data.energy = power
    light.data.shape = 'DISK'
    light.data.size = size
    light.rotation_euler = (-light.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.world = bpy.data.worlds.new('World')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.18, .18, .18, 1)
scene.render.resolution_x = 1200
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.filepath = str(root / 'assets/blender/toggle-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'assets/blender/toggle-preview.blend'))
bpy.ops.render.render(write_still=True)
