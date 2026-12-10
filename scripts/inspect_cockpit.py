import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
input_path = argv[0]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=input_path)

mesh_objects = [obj for obj in bpy.data.objects if obj.type == "MESH"]
total = 0
print(f"--- {len(mesh_objects)} mesh objects ---")
for obj in sorted(mesh_objects, key=lambda o: -len(o.data.polygons))[:20]:
    n = len(obj.data.polygons)
    total += n
    print(f"{obj.name}: {n} polys, dims={tuple(round(x, 3) for x in obj.dimensions)}")

grand_total = sum(len(o.data.polygons) for o in mesh_objects)
print(f"--- grand total polys: {grand_total} ---")

# overall scene bounds
import mathutils
min_co = mathutils.Vector((float("inf"),) * 3)
max_co = mathutils.Vector((float("-inf"),) * 3)
for obj in mesh_objects:
    for corner in obj.bound_box:
        world = obj.matrix_world @ mathutils.Vector(corner)
        min_co = mathutils.Vector(min(a, b) for a, b in zip(min_co, world))
        max_co = mathutils.Vector(max(a, b) for a, b in zip(max_co, world))
print(f"scene bounds min={tuple(round(x,3) for x in min_co)} max={tuple(round(x,3) for x in max_co)}")
print(f"scene size={tuple(round(a-b,3) for a,b in zip(max_co, min_co))}")
