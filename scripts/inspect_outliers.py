import sys
import bpy
import mathutils

argv = sys.argv[sys.argv.index("--") + 1:]
input_path = argv[0]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=input_path)

mesh_objects = [obj for obj in bpy.data.objects if obj.type == "MESH"]

far = []
for obj in mesh_objects:
    center = mathutils.Vector((0, 0, 0))
    for corner in obj.bound_box:
        center += obj.matrix_world @ mathutils.Vector(corner)
    center /= 8
    dist = center.length
    far.append((dist, obj.name, len(obj.data.polygons), tuple(round(x, 2) for x in center)))

far.sort(reverse=True)
print("--- 30 objects farthest from origin ---")
for dist, name, polys, center in far[:30]:
    print(f"dist={dist:.2f} polys={polys} center={center} name={name}")

near = [f for f in far if f[0] < 3]
print(f"\n--- {len(near)} objects within 3 units of origin (likely the actual cockpit) ---")
print(f"--- {len(far) - len(near)} objects farther than 3 units (likely stray geometry) ---")
