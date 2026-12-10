"""Join all mesh objects into one to collapse draw calls to ~one per material.

Usage:
    blender --background --python scripts/merge_cockpit.py -- <input.glb> <output.glb>
"""

import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
input_path, output_path = argv[0], argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=input_path)

mesh_objects = [obj for obj in bpy.data.objects if obj.type == "MESH"]
print(f"joining {len(mesh_objects)} mesh objects")

bpy.ops.object.select_all(action="DESELECT")
for obj in mesh_objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = mesh_objects[0]
bpy.ops.object.join()

remaining = [obj for obj in bpy.data.objects if obj.type == "MESH"]
print(f"joined into {len(remaining)} object(s), {len(remaining[0].data.materials)} material slots")

bpy.ops.export_scene.gltf(
    filepath=output_path,
    export_format="GLB",
    export_draco_mesh_compression_enable=False,
    export_apply=True,
)
print(f"Wrote {output_path}")
