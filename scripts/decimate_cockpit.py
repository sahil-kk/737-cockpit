"""Headless Blender decimation for imported cockpit GLB assets.

Usage:
    blender --background --python scripts/decimate_cockpit.py -- <input.glb> <output.glb> [ratio] [max_dist]

`ratio` is the Decimate modifier's collapse ratio (0-1), applied per mesh object.
Defaults to 0.1 (~10% of original triangle count).
`max_dist` drops mesh objects whose bounding-box center is farther than this from the
origin (strips stray/background geometry unrelated to the cockpit). Defaults to 3.0.
"""

import sys
import bpy
import mathutils

argv = sys.argv[sys.argv.index("--") + 1:]
input_path, output_path = argv[0], argv[1]
ratio = float(argv[2]) if len(argv) > 2 else 0.1
max_dist = float(argv[3]) if len(argv) > 3 else 3.0

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=input_path)

mesh_objects = [obj for obj in bpy.data.objects if obj.type == "MESH"]
total_before = sum(len(obj.data.polygons) for obj in mesh_objects)

dropped = 0
kept = []
for obj in mesh_objects:
    center = mathutils.Vector((0, 0, 0))
    for corner in obj.bound_box:
        center += obj.matrix_world @ mathutils.Vector(corner)
    center /= 8
    if center.length > max_dist:
        bpy.data.objects.remove(obj, do_unlink=True)
        dropped += 1
    else:
        kept.append(obj)

print(f"Dropped {dropped} stray objects farther than {max_dist} units from origin")

for i, obj in enumerate(kept):
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new(name="Decimate", type="DECIMATE")
    modifier.ratio = ratio
    bpy.ops.object.modifier_apply(modifier="Decimate")
    if i % 200 == 0:
        print(f"decimated {i}/{len(kept)}")

total_after = sum(len(obj.data.polygons) for obj in kept)
print(f"Triangles: {total_before} -> {total_after} (ratio={ratio}, kept {len(kept)} objects)")

bpy.ops.export_scene.gltf(
    filepath=output_path,
    export_format="GLB",
    export_draco_mesh_compression_enable=False,
    export_apply=True,
)
print(f"Wrote {output_path}")
