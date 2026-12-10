"""Remove superseded baked controls, then optimize the cockpit reference shell.

Run with blender --background --python scripts/blender/prepare_panel_backdrop.py.
The original source is retained unchanged. Bounds are in Blender world coordinates.
"""
from pathlib import Path
import json
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / 'assets/source/737-cockpit-source.glb'))
kept = []
removed = []
catalog = json.loads((root / 'src/cockpit/panels/overhead-panels.json').read_text())
console_layout = json.loads((root / 'src/cockpit/panels/centre-console-layout.json').read_text())
for obj in list(bpy.data.objects):
    if obj.type != 'MESH':
        continue
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector(tuple(min(c[i] for c in corners) for i in range(3)))
    hi = Vector(tuple(max(c[i] for c in corners) for i in range(3)))
    c = (lo + hi) / 2
    size = hi - lo
    electrical = 0.012 < c.x < 0.070 and -0.765 < c.y < -0.581
    fuel = 0.070 < c.x < 0.126 and -0.779 < c.y < -0.707
    panel_part = (electrical or fuel) and 1.32 < c.z < 1.49 and size.x < 0.07 and size.y < 0.20
    for region in console_layout['sourceRemovalBounds']:
        if all(lo[i] >= region['min'][i] and hi[i] <= region['max'][i] for i in range(3)):
            panel_part = True
    for panel in catalog:
        if panel['id'] in console_layout['replacedPanels']:
            continue
        px, pz, forward = panel['position']
        width, height = panel['size']
        if panel.get('rotation') == [-90, 0, 180]:
            along = -c.y - forward
            normal = c.z - pz
            along_size = size.y
        elif panel.get('rotation') == [0, 180, 0]:
            along = c.z - pz
            normal = c.y + forward
            along_size = size.z
        else:
            along = (c.y + forward) * .894427 + (c.z - pz) * .447214
            normal = (c.y + forward) * .447214 - (c.z - pz) * .894427
            along_size = size.y
        if (abs(c.x - px) < width / 2 and abs(along) < height / 2
                and abs(normal) < .035 and size.x < width * 1.2 and along_size < height * 1.2):
            panel_part = True
    if c.length > 3 or panel_part:
        removed.append(obj.name)
        bpy.data.objects.remove(obj, do_unlink=True)
    else:
        kept.append(obj)
for obj in kept:
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new('Web decimation', 'DECIMATE')
    # Small legends and controls must not be collapsed into a handful of triangles.
    # Preserve source detail around the centre stand while its sections are rebuilt.
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    center = sum(corners, Vector()) / 8
    console = abs(center.x) < .14 and -.90 < center.y < -.36 and .85 < center.z < 1.22
    modifier.ratio = (1.0 if len(obj.data.polygons) < 1500 else .65) if console else .1
    bpy.ops.object.modifier_apply(modifier=modifier.name)
bpy.ops.object.select_all(action='DESELECT')
for obj in kept:
    obj.select_set(True)
bpy.context.view_layer.objects.active = kept[0]
bpy.ops.object.join()
bpy.context.object.name = 'Cockpit_Backdrop'
bpy.ops.export_scene.gltf(filepath=str(root / 'public/models/737-cockpit.glb'),
    export_format='GLB', use_selection=True, export_apply=True)
print(f'Removed {len(removed)} superseded panel parts/outliers; merged {len(kept)} remaining meshes')
