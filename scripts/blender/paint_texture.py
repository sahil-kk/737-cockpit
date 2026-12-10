"""Deterministic painted-panel maps for editable Blender and runtime glTF assets."""
from pathlib import Path
import math
import random
import bpy


def weathered_paint(mat, base, seed, root):
    """Write a subtle, baked color map (not a crop of the reference photo)."""
    texture_dir = Path(root) / 'assets/blender/textures'
    texture_dir.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    size = 256

    def srgb(value):
        return 12.92*value if value <= .0031308 else 1.055*value**(1/2.4)-.055

    image = bpy.data.images.new('Weathered '+mat.name, width=size, height=size,
                                alpha=True, float_buffer=False)
    pixels = []
    for row in range(size):
        v = row / size
        for col in range(size):
            u = col / size
            broad = .045 * math.sin(u*11+seed) * math.sin(v*9-seed)
            mottling = .025 * math.sin(u*34+v*11) * math.cos(v*27-u*6)
            brushed = .008 * math.sin(u*450+v*18)
            grain = rng.gauss(0, .023)
            factor = 1 + broad + mottling + brushed + grain
            pixels.extend((*(srgb(max(.005, min(.96, c*factor))) for c in base), 1))
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str(texture_dir / (mat.name.lower().replace(' ', '-')+'.png'))
    image.file_format = 'PNG'
    image.save()
    image.pack()
    shader = mat.node_tree.nodes.get('Principled BSDF')
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    shader.inputs['Base Color'].default_value = (1, 1, 1, 1)
    mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
