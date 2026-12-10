"""Record source/runtime mesh statistics and source console bounds without edits."""
from pathlib import Path
import json
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
report = {}
for label, file in [('source', 'assets/source/737-cockpit-source.glb'), ('runtime', 'public/models/737-cockpit.glb')]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root / file))
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    materials = []
    for mat in bpy.data.materials:
        shader = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if mat.use_nodes else None
        materials.append({'name': mat.name, 'base': list(shader.inputs['Base Color'].default_value) if shader else list(mat.diffuse_color),
                          'textures': [n.image.name for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image] if mat.use_nodes else []})
    console = []
    for obj in meshes:
        bounds = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        lo = [min(c[i] for c in bounds) for i in range(3)]
        hi = [max(c[i] for c in bounds) for i in range(3)]
        c = [(lo[i] + hi[i]) / 2 for i in range(3)]
        if abs(c[0]) < .13 and -.89 < c[1] < -.38 and .85 < c[2] < 1.21:
            console.append({'name': obj.name, 'lo': lo, 'hi': hi, 'faces': len(obj.data.polygons),
                            'materials': [m.name for m in obj.data.materials if m]})
    report[label] = {'meshes': len(meshes), 'faces': sum(len(o.data.polygons) for o in meshes),
                     'materials': materials, 'console': console}
(root / 'assets/blender/inspection/centre-console-audit.json').write_text(json.dumps(report, indent=2))
print(json.dumps({k: {'meshes': v['meshes'], 'faces': v['faces'], 'console_parts': len(v['console']), 'materials': len(v['materials'])} for k, v in report.items()}, indent=2))
