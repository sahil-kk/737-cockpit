"""Generate the remaining overhead panels from the shared runtime panel catalog."""
from pathlib import Path
import runpy
import json
import math
import bpy

root = Path(__file__).resolve().parents[2]
lib = runpy.run_path(str(root / 'scripts/blender/build_electrical_panel.py'))
cube, text, toggle, annunciator = [lib[k] for k in ['cube', 'text', 'toggle', 'annunciator']]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
catalog = json.loads((root / 'src/cockpit/panels/overhead-panels.json').read_text())
for index, panel in enumerate(catalog):
    existing = set(bpy.data.objects)
    cube('FACE_' + panel['id'], (.6, .016, .4), mat=lib['PANEL'], bevel=.006)
    text('TITLE_' + panel['id'], panel['title'], (0, -.013, .172), .021)
    screen_height = .28 if panel.get('displayOnly') else .12 if panel.get('keypad') else .032
    screen_z = 0 if panel.get('displayOnly') else .08 if panel.get('keypad') else .132
    bpy.ops.mesh.primitive_plane_add(size=2, location=(0, -.018, screen_z), rotation=(math.pi / 2, 0, 0))
    screen = bpy.context.object
    screen.name = 'READOUT_' + panel['id']
    screen.scale = (.24, screen_height / 2, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    screen.data.materials.append(lib['CONTROL_DARK'])
    screen['readout'] = True
    columns = min(4 if len(panel['controls']) > 6 else 3, len(panel['controls']))
    if panel.get('keypad'):
        columns = 5
    for i, control in enumerate(panel['controls']):
        key, label = control[:2]
        x = (i % columns - (columns - 1) / 2) * (.135 if columns == 4 else .185)
        z = .085 - (i // columns) * .125
        if panel.get('keypad'):
            x = (i - 2) * .1
            z = -.08
        obj = toggle(key, x, z, label)
        obj['controlId'] = key
        sx, sy = panel['size'][0] / .6, panel['size'][1] / .4
        uniform = min(sx, sy)
        # Keep handles round even when the plate is fitted to a wide/shallow bay.
        obj.scale = (uniform / sx, uniform / .09, uniform / sy)
        if key == 'fireTest':
            obj['controlType'] = 'momentary'
        if panel.get('keypad'):
            for child in list(obj.children):
                bpy.data.objects.remove(child, do_unlink=True)
            cube('KEY_' + key, (.065, .02, .04), (0, -.01, 0), lib['CONTROL_DARK'], bevel=.003, parent=obj)
            obj['controlType'] = 'push'
        if len(control) > 2:
            obj['controlType'] = 'rotary'
            for child in list(obj.children):
                bpy.data.objects.remove(child, do_unlink=True)
            lib['cylinder']('KNOB_' + key, .025, .032, (0, -.012, 0), lib['CONTROL'], obj)
            cube('INDEX_' + key, (.003, .002, .018), (0, -.03, .011), lib['EDGE'], parent=obj)
            if key in ['throttle1', 'throttle2', 'flaps', 'speedBrake']:
                obj['controlType'] = 'lever'
                for child in list(obj.children):
                    bpy.data.objects.remove(child, do_unlink=True)
                cube('STEM_' + key, (.01, .075, .014), (0, -.035, 0), lib['CONTROL'], parent=obj)
                cube('GRIP_' + key, (.045, .018, .025), (0, -.075, 0), lib['CONTROL_DARK'], bevel=.004, parent=obj)
    for i, (output, label) in enumerate(panel['lamps']):
        x = (i - (len(panel['lamps']) - 1) / 2) * .16
        annunciator(output, x, -.158, label, lib['GREEN'])
    group = bpy.data.objects.new('PANEL_' + panel['id'], None)
    bpy.context.collection.objects.link(group)
    for obj in set(bpy.data.objects) - existing - {group}:
        if obj.parent is None:
            obj.parent = group
    group.location.x = (index % 4) * .7
    group.location.z = -(index // 4) * .5
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'assets/blender/overhead-systems.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(root / 'public/models/overhead-systems.glb'),
    export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
