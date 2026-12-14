"""Checkpoint 1: photo-guided NG quadrant; dimensions are estimates in metres.
Runtime cockpit is a reduced-scale scene: authored assembly uses 0.42 scale.
No certified dimensions claimed. Original reference: ATA 737-800 cockpit photo.
"""
from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, metal=0, rough=.65):
    m = bpy.data.materials.new(name); m.diffuse_color = (*rgb, 1); m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    return m

GREY = mat('Quadrant neutral grey paint', (.115,.135,.15))
BLACK = mat('Quadrant black rubber', (.012,.014,.016))
WHITE = mat('Quadrant light grey grips', (.40,.41,.40), 0, .45)
KNOB = mat('Thrust lever cream knobs', (.60,.56,.45), 0, .42)
INK = mat('Quadrant black numerals', (.01,.01,.012))
STEEL = mat('Quadrant satin metal', (.42,.44,.45), .85, .28)
RED = mat('Quadrant red guard', (.45,.02,.02), 0, .5)
GREEN = mat('Quadrant green takeoff band', (.02,.32,.07), 0, .5)

def root(name, loc=(0,0,0)):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o); o.location=loc
    return o

def box(name, dims, loc, material, bevel=.002, parent=None):
    bpy.ops.mesh.primitive_cube_add(); o=bpy.context.object; o.name=name; o.dimensions=dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location=loc; o.parent=parent; o.data.materials.append(material)
    if bevel:
        b=o.modifiers.new('Rounded machined edges','BEVEL'); b.width=bevel; b.segments=3
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o

def cylinder(name, radius, depth, loc, material, parent=None, rotation=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth)
    o=bpy.context.object; o.name=name; o.location=loc; o.rotation_euler=rotation; o.parent=parent
    o.data.materials.append(material)
    b=o.modifiers.new('Rim rounding','BEVEL'); b.width=.001; b.segments=2
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL'); return o

def thrust_grip(name, height, parent, offset=0):
    # Real NG knob: a straight cylinder (~30 mm) with rounded ends, not a
    # flared spool (user reference close-up).
    profile=[(-.033,.010),(-.0325,.0128),(-.031,.0145),(-.028,.0152),
             (.028,.0152),(.031,.0145),(.0325,.0128),(.033,.010)]
    vertices=[(x+offset,math.cos(i*math.tau/48)*r,height+math.sin(i*math.tau/48)*r)
              for x,r in profile for i in range(48)]
    faces=[]
    for ring in range(len(profile)-1):
        for i in range(48):
            j=(i+1)%48
            faces.append((ring*48+i,ring*48+j,(ring+1)*48+j,(ring+1)*48+i))
    faces += [tuple(reversed(range(48))),tuple((len(profile)-1)*48+i for i in range(48))]
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(vertices,[],faces); mesh.update()
    o=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(o); o.parent=parent
    mesh.materials.append(KNOB)
    for poly in mesh.polygons: poly.use_smooth=len(poly.vertices)==4
    return o

def label(name, caption, loc, size=.009, parent=None, material=None):
    """3D text, used only for numerals on lever knobs. Deck legends are
    printed at runtime (ThrottleQuadrant.tsx) so they stay crisp and flat."""
    c=bpy.data.curves.new(name,'FONT'); c.body=caption; c.size=size; c.align_x='CENTER'
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o)
    o.location=loc if parent else (loc[0],loc[1],deck_height(loc[1])+.0015)
    o.parent=parent; c.materials.append(material or WHITE); return o

assembly=root('NG_throttle_quadrant')
assembly['dimensionStatus']='Photo-derived estimates; not Boeing production dimensions'
# The runtime lifts the whole quadrant 60 mm (QUADRANT_LIFT); the housing
# reaches that much lower and the trim wheels drop by it, so only the deck and
# levers rise and the quadrant stands as a hump above the aft pedestal.
LIFT=.06
box('Quadrant curved housing base',(.28,.36,.10+LIFT),(0,0,-.06-LIFT/2),GREY,.018)
def deck_height(y):
    return .018 - .040*(y/.18)**2
def deck_strip(name,left,right,material,offset=0,span=(-.18,.18)):
    vertices=[]
    for i in range(25):
        y=span[0]+i*(span[1]-span[0])/24
        vertices += [(left,y,deck_height(y)+offset),(right,y,deck_height(y)+offset)]
    faces=[(i*2,i*2+1,i*2+3,i*2+2) for i in range(24)]
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(vertices,[],faces); mesh.update()
    o=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(o); mesh.materials.append(material)
    solid=o.modifiers.new('Deck sheet thickness','SOLIDIFY'); solid.thickness=.006
    return o
deck_strip('Quadrant arched top deck',-.14,.14,GREY)
# Thrust lever slots run close to the centreline (photo); the knobs reach outboard.
for x in (-.112,-.024,.024,.112):
    deck_strip('Lever travel slot',x-.006,x+.006,BLACK,.001,
               (-.115 if abs(x)>.1 else -.10, .16))
for id,x,grip in [('speedBrake',-.112,WHITE),('throttle1',-.024,WHITE),('throttle2',.024,WHITE),('flaps',.112,WHITE)]:
    p=root('CTRL_'+id,(x,0,-.045)); p['controlId']=id; p['controlType']='lever'
    p['minimum']=0; p['maximum']=100 if id.startswith('throttle') else 8 if id=='flaps' else 2
    # Homebuilder sheet: thrust total 185mm / grip 50 x diameter30;
    # speedbrake 150mm / grip25x15; flap110mm / grip40x30.
    height = .215 if id.startswith('throttle') else .1725 if id=='speedBrake' else .14
    # ATA 737-800 photo: thrust lever arms are broad light-grey plates, not
    # thin metal bars; the speed brake arm stays satin metal.
    stem_size=(.022,.018,height) if id=='flaps' else (.016,.026,height) if id.startswith('throttle') else (.012,.018,height)
    stem_mat=BLACK if id=='flaps' else WHITE if id.startswith('throttle') else STEEL
    box('STEM_'+id,stem_size,(0,0,height/2),stem_mat,.002,p)
    if id.startswith('throttle'):
        outboard=-1 if id=='throttle1' else 1
        # Each knob is offset outboard on its arm (arms near the centreline) so
        # the pair nearly meet and read as one flared bar (photo), ~4 mm apart.
        knob_x=outboard*.012
        thrust_grip('GRIP_'+id,height,p,knob_x)
        # TO/GA switch on the pilot-facing side just below the knob, and the
        # A/T disengage switch on the outboard end of the knob.
        # A/T disengage: black button set into the outboard end face of the knob
        # (knob ends 33 mm from its centre), standing just proud of the face.
        at=root('CTRL_atDisengage'+id[-1],(knob_x+outboard*.0335,0,height)); at.parent=p
        at['controlId']='atDisengage'; at['controlType']='push'
        cylinder('AT_DISENGAGE_'+id,.0055,.003,(0,0,0),BLACK,at,(0,math.pi/2,0))
        # Chunky light-grey bracket (clevis) that carries the knob on the arm,
        # with its fastener heads, as on the aircraft.
        box('Knob bracket '+id,(.030,.028,.026),(knob_x*.5,0,height-.024),WHITE,.003,p)
        for dx in (-.009,.009):
            for dz in (-.031,-.017):
                cylinder('Knob bracket screw '+id,.0017,.001,(knob_x*.5+dx,-.0145,height+dz),STEEL,p,(math.pi/2,0,0))
        # TO/GA switch on the pilot-facing face of the bracket, under the knob.
        box('TOGA_'+id,(.011,.004,.007),(knob_x*.5,-.0155,height-.024),BLACK,.0012,p)
        label('Thrust number '+id,id[-1],(knob_x,-.008,height+.0157),.014,p,INK)
        # Reverse thrust lever: a piggyback lever on the forward face of the
        # thrust lever whose crossbar grip sits just ahead of and a little
        # below the knob (photo), not a small stub low on the arm.
        reverse=root('CTRL_reverse'+id[-1],(knob_x,.013,height-.060)); reverse.parent=p
        reverse['controlId']='reverse'+id[-1]; reverse['controlType']='reverser'
        reverse['minimum']=0; reverse['maximum']=1
        box('Reverse support '+id,(.012,.008,.058),(0,.006,.029),WHITE,.002,reverse)
        box('Reverse hook '+id,(.012,.030,.009),(0,.018,.056),WHITE,.003,reverse)
        cylinder('Reverse paddle '+id,.0075,.046,(0,.031,.052),WHITE,reverse,(0,math.pi/2,0))
    else:
        box('GRIP_'+id,(.024,.016,.040) if id=='speedBrake' else (.042,.016,.026),(0,0,height),grip,.006,p)
for sign in (-1,1):
    x=sign*.159
    wheel=root('CTRL_trimWheel'+('Left' if sign<0 else 'Right'),(x,.016,-.025-LIFT))
    wheel['controlId']='trimWheel'+('Left' if sign<0 else 'Right'); wheel['controlType']='trimWheel'
    wheel['minimum']=0; wheel['maximum']=15
    cylinder('Stabilizer trim wheel '+str(sign),.114,.030,(0,0,0),BLACK,wheel,rotation=(0,math.pi/2,0))
    cylinder('Trim wheel hub '+str(sign),.027,.009,(sign*.018,0,0),STEEL,wheel,rotation=(0,math.pi/2,0))
    for i in range(8):
        a=i*math.tau/8
        mark=box('Trim wheel white index',(.003,.032,.008),(sign*.016,math.sin(a)*.106,math.cos(a)*.106),WHITE,.001,wheel)
        mark.rotation_euler.x=-a
    cylinder('Trim crank '+str(sign),.009,.028,(sign*.019,-.068,.052),STEEL,wheel,rotation=(0,math.pi/2,0))
    # Scalloped finger grip round the rim (reference close-up): raised lobes.
    for i in range(32):
        a=i*math.tau/32
        cylinder('Trim wheel grip lobe '+str(sign),.0058,.026,(0,math.sin(a)*.113,math.cos(a)*.113),BLACK,wheel,rotation=(0,math.pi/2,0))
TRIM_PANEL=(.106,-.152)
box('Stab trim cutout panel',(.064,.050,.004),(TRIM_PANEL[0],TRIM_PANEL[1],deck_height(TRIM_PANEL[1])+.002),BLACK,.001)
for id,x in [('trimMainCutout',TRIM_PANEL[0]-.016),('trimAutopilotCutout',TRIM_PANEL[0]+.016)]:
    y=TRIM_PANEL[1]
    p=root('CTRL_'+id,(x,y,deck_height(y)+.004)); p['controlId']=id; p['controlType']='toggle'
    p['minimum']=0; p['maximum']=1
    cylinder('Trim cutout socket '+id,.005,.003,(x,y,deck_height(y)+.005),STEEL)
    box('Trim cutout handle '+id,(.005,.005,.018),(0,0,.010),STEEL,.0015,p)
    # Red guards either side hold each switch at NORMAL.
    for dx in (-.0075,.0075):
        box('Trim cutout guard '+id,(.002,.020,.014),(x+dx,y,deck_height(y)+.010),RED,.0008)
for value in range(16):
    y=-.075+value*.01
    box('Stabilizer trim scale tick '+str(value),(.006 if value%5==0 else .003,.001,.0008),
        (-.075,y,deck_height(y)+.002),WHITE,0)

# Green takeoff band beside the trim scale. Its real limits depend on the
# airframe and CG; 2.5-8.5 units is representative only.
for i in range(12):
    lo=-.075+(2.5+i*.5)*.01; y=lo+.0025
    box('Stabilizer trim green band '+str(i),(.0035,.0052,.0008),(-.0705,y,deck_height(y)+.0021),GREEN,0)

indicator=box('STAB_TRIM_INDEX',(.006,.005,.003),(-.067,-.025,deck_height(-.025)+.005),WHITE,.001)
indicator['trimIndicator']=True
cylinder('HORN_CUTOUT_BUTTON',.007,.006,(-.128,.158,deck_height(.158)+.004),BLACK)

for id,x in [('fuel1',-.044),('fuel2',.044)]:
    p=root('CTRL_'+id,(x,-.14,.018)); p['controlId']=id; p['controlType']='toggle'
    box('Fuel switch slot '+id,(.012,.040,.004),(x,-.14,deck_height(-.14)+.001),BLACK,.001)
    box('Fuel switch stem '+id,(.008,.008,.041),(0,0,.020),WHITE,.001,p)
    box('Fuel switch cap '+id,(.024,.014,.016),(0,0,.043),BLACK,.004,p)


for x in (-.127,.127):
    for y in (-.166,.166):
        cylinder('Deck fastener',.003,.002,(x,y,deck_height(y)+.002),STEEL)
for o in list(bpy.context.scene.objects):
    if o != assembly and o.parent is None: o.parent=assembly
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender/throttle-quadrant.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/throttle-quadrant.glb'),export_format='GLB',export_extras=True,export_apply=True)
