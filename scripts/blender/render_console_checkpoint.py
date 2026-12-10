"""Render each authored component independently, without changing saved assets.
blender --background --python scripts/blender/render_console_checkpoint.py
"""
from pathlib import Path
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets/blender/inspection'
def render(file, name, camera, target, prefix=None, ortho=.6):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/file))
    if prefix:
        for o in bpy.context.scene.objects:
            o.hide_render = not (o.name.startswith(prefix) and 'seat' in o.name)
    bpy.ops.object.camera_add(location=camera)
    c=bpy.context.object; c.rotation_euler=(Vector(target)-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.type='ORTHO'; c.data.ortho_scale=ortho; bpy.context.scene.camera=c
    for pos, power, size in [(Vector(target)+Vector((1,-2,3)),350,3), (Vector(target)+Vector((-2,1,2)),180,2)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        l=bpy.context.object; l.data.energy=power; l.data.shape='DISK'; l.data.size=size
        l.rotation_euler=(Vector(target)-l.location).to_track_quat('-Z','Y').to_euler()
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24
    s.render.resolution_x=1000; s.render.resolution_y=1000; s.render.resolution_percentage=100
    if not s.world: s.world=bpy.data.worlds.new('Inspection background')
    s.world.color=(.18,.18,.18); s.render.filepath=str(OUT/name)
    bpy.ops.render.render(write_still=True)

render('throttle-quadrant.blend','quadrant-component-perspective.png',(.65,-.9,.8),(0,0,.02),ortho=.58)
render('throttle-quadrant.blend','quadrant-component-plan.png',(0,0,1),(0,0,0),ortho=.46)
render('cockpit-shell.blend','seat-component-perspective.png',(2.4,-2.5,1.35),(.51,.70,.70),prefix='Captain',ortho=1.65)
