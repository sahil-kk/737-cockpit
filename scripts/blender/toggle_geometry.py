"""Reusable round-bezel toggle, authored facing Blender -Y.

Dimensions are visual proportions, not certified aircraft measurements.
The mounting hardware is static; only the stem and ivory grip pivot.
"""
import math
import bpy

# Total endpoint-to-endpoint travel is 31 degrees, not 31 each side.
TOGGLE_DETENT_ANGLE = math.radians(31 / 2)


def material(name, color, metallic, roughness):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat


def lathe(name, profile, parent, mat, scale):
    vertices, faces = [], []
    segments = 48
    for distance, radius in profile:
        for i in range(segments):
            angle = i * math.tau / segments
            vertices.append((scale * radius * math.cos(angle), -scale * distance,
                             scale * radius * math.sin(angle)))
    for j in range(len(profile) - 1):
        for i in range(segments):
            a = j * segments + i
            b = j * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    return obj


def build_toggle(name, mount, moving, scale=1):
    metal = material('TOGGLE_SATIN_NICKEL', (.25, .27, .28), .55, .48)
    ivory = material('TOGGLE_IVORY', (.86, .84, .76), 0, .32)
    dark = material('TOGGLE_SOCKET', (.012, .014, .016), .2, .42)
    lathe(name + '_WASHER', [(0, .003), (0, .0085), (.0005, .009),
          (.0013, .009), (.0018, .0085), (.0018, .003), (0, .003)], mount, metal, scale*.72)
    lathe(name + '_RETAINING_RING', [(.0018, .003), (.0018, .0068),
          (.0023, .0072), (.0038, .0072), (.0044, .0065),
          (.0044, .003), (.0018, .003)], mount, dark, scale*.78)
    lathe(name + '_SOCKET', [(.002, 0), (.002, .0033), (.0045, .0033),
          (.005, .0025), (.005, 0)], mount, dark, scale)
    lathe(name + '_STEM', [(0, 0), (0, .0018), (.010, .0018),
          (.011, .0015), (.011, 0)], moving, metal, scale)
    lathe(name + '_IVORY_TIP', [(.008, 0), (.008, .0022), (.0086, .0028),
          (.010, .0032), (.018, .0036), (.020, .0034), (.0215, .0027),
          (.0222, .0015), (.0225, 0)], moving, ivory, scale)
