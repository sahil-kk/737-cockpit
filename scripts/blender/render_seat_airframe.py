"""Six user-reference seat views and dimension-driven shell cutaways."""
from pathlib import Path
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets/blender/inspection/seat-airframe'
OUT.mkdir(exist_ok=True)
def render(name,camera,target,scale,seat=False,cutaway=False,resolution=(650,850)):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/cockpit-shell.blend'))
    for o in bpy.context.scene.objects:
        if seat: o.hide_render=not (o.name.startswith('Captain ') and 'seat' in o.name)
        elif cutaway: o.hide_render=any(k in o.name.lower() for k in ['roof','ceiling','overhead'])
    bpy.ops.object.camera_add(location=camera); c=bpy.context.object
    c.rotation_euler=(Vector(target)-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.type='ORTHO'; c.data.ortho_scale=scale; bpy.context.scene.camera=c
    for offset,energy,size in [((2,-3,4),500,4),((-3,-1,2),300,3),((0,3,3),450,3)]:
        p=Vector(target)+Vector(offset)
        bpy.ops.object.light_add(type='AREA',location=p); l=bpy.context.object
        l.rotation_euler=(Vector(target)-l.location).to_track_quat('-Z','Y').to_euler()
        l.data.energy=energy; l.data.size=size
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=32
    s.render.resolution_x,s.render.resolution_y=resolution; s.render.resolution_percentage=100
    if not s.world: s.world=bpy.data.worlds.new('Reference blue background')
    s.world.use_nodes=True; s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.11,.23,.29,1)
    s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.5
    s.view_settings.view_transform='AgX'
    s.render.filepath=str(OUT/(name+'.png')); bpy.ops.render.render(write_still=True)

t=(.51,.70,.70)
render('seat-front-left',(-1.3,-2.5,1.35),t,1.52,seat=True)
render('seat-front',(.51,-3,1.45),t,1.52,seat=True)
render('seat-front-right',(2.4,-2.5,1.35),t,1.52,seat=True)
render('seat-side',(-3.5,.70,.90),t,1.52,seat=True)
render('seat-rear',(.51,4,.98),t,1.52,seat=True)
render('seat-rear-right',(2.4,3.6,1.35),t,1.52,seat=True)
render('airframe-plan',(0,.60,6),(0,.60,0),3.2,cutaway=True,resolution=(1200,1200))
render('airframe-cutaway',(3.6,-3,3.1),(0,.65,.85),3.7,cutaway=True,resolution=(1400,1000))
