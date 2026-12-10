"""Render and inventory the source overhead in world coordinates for panel fitting."""
from pathlib import Path
import json
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
out = root / 'assets' / 'blender' / 'inspection'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / 'assets/source/737-cockpit-source.glb'))
records = []
for obj in list(bpy.data.objects):
    if obj.type != 'MESH':
        continue
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector(tuple(min(c[i] for c in corners) for i in range(3)))
    hi = Vector(tuple(max(c[i] for c in corners) for i in range(3)))
    center = (lo + hi) / 2
    if center.z < 1.35 or center.length > 3:
        obj.hide_render = True
        continue
    records.append({'name': obj.name, 'min': list(lo), 'max': list(hi), 'center': list(center)})
(out / 'overhead-bounds.json').write_text(json.dumps(records, indent=2))
bpy.ops.object.camera_add(location=(0, -0.627, 0.8))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, -0.627, 1.6)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 0.44
scene = bpy.context.scene
scene.camera = camera
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'MATERIAL'
scene.render.resolution_x = 1600
scene.render.resolution_y = 1600
scene.render.resolution_percentage = 100
scene.render.filepath = str(out / 'overhead.png')
bpy.ops.render.render(write_still=True)
