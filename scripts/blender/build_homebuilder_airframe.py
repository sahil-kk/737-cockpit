"""Dimension-driven cockpit shell, metres, MIP datum Y=0, +Y aft, Z floor=0.
Source: homebuilder PDF, not an aircraft production drawing. The selected exact
dimensions and source conflicts live in homebuilder-dimensions.json.
Undimensioned contours and seat geometry remain reference-derived estimates.
"""
from pathlib import Path
import json
import math
import sys
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from reference_seat import build_seat, material
bpy.ops.wm.read_factory_settings(use_empty=True)
D=json.loads((ROOT/'src/cockpit/homebuilder-dimensions.json').read_text())
INSTALL=json.loads((ROOT/'src/cockpit/cockpit-installation.json').read_text())
OVERHEAD_SHIFT=INSTALL['forwardOverheadForwardShift']
GREY=material('Airframe moulded grey liner',(.30,.31,.30))
DARK=material('Airframe charcoal window reveal',(.032,.038,.040))
FLOOR=material('Airframe nonslip floor',(.056,.062,.066),rough=.98)
METAL=material('Airframe satin frame hardware',(.25,.28,.29),.6,.4)
ROOF=material('Airframe warm roof liner',(.49,.48,.44),rough=.9)
BLACK=material('Airframe glareshield black',(.007,.008,.009),rough=.88)
GLASS=material('Airframe neutral glazing',(.39,.52,.58),rough=.2)
GLASS.diffuse_color=(.39,.52,.58,.045)
GLASS.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.045
GLASS.surface_render_method='DITHERED'

def box(name,dims,loc,mat=GREY,bevel=.004):
    bpy.ops.mesh.primitive_cube_add(); o=bpy.context.object; o.name=name; o.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.location=loc; o.data.materials.append(mat)
    if bevel:
        b=o.modifiers.new('Interior trim radii','BEVEL'); b.width=min(bevel,min(dims)*.4); b.segments=3
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o
def skin(name,vertices,faces=None,mat=GREY,thickness=.012):
    m=bpy.data.meshes.new(name); m.from_pydata(vertices,[],faces or [tuple(range(len(vertices)))]); m.update()
    o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o); m.materials.append(mat)
    if thickness:
        s=o.modifiers.new('Trim wall thickness','SOLIDIFY'); s.thickness=thickness
    return o
def beam(name,a,b,width=.025,mat=GREY):
    a,b=Vector(a),Vector(b); o=box(name,(width,width,(b-a).length),(a+b)/2,mat,width*.13)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); return o
def datum(name,points,source):
    o=bpy.data.objects.new('DIMENSION_'+name,None); bpy.context.collection.objects.link(o)
    o['pointsMetres']=points; o['sourcePage']=source
    o['measuredMetres']=(Vector(points[1])-Vector(points[0])).length
    return o

# Floor has a common zero datum; rudder floor is genuinely 70mm higher.
skin('Cabin floor',[(-.86,-.6,0),(.86,-.6,0),(1.225,1.325,0),
     (1.225,1.955,0),(-1.225,1.955,0),(-1.225,1.325,0)],mat=FLOOR,thickness=.024)
def floor_half(y):
    return .86+(1.225-.86)*max(0,min(1,(y+.6)/1.925))
for sign in (-1,1):
    side='Captain' if sign>0 else 'FirstOfficer'
    box(side+' rudder floor',(.61,.53,D['rudderFloorHeight']),(sign*.51,-.025,.035),FLOOR)
    build_seat(side,(sign*D['controlColumnSpacing']/2,.70,0))
box('Front instrument backing',(D['mipWidth'],.022,.30),(0,-.055,.80),DARK)
box('MIP lower structural rail',(D['mipWidth'],.026,.022),(0,0,D['mipLowerRailHeight']-.011),METAL)
# No duplicate display glass or control faces in the structural enclosure.
for sign in (-1,1):
    skin(('Captain' if sign>0 else 'FirstOfficer')+' MIP support',
         [(sign*.73,-.03,.61),(sign*.73,.06,.54),(sign*.73,.06,.07),(sign*.73,-.10,.07)],mat=DARK)

# The fuselage wall between the window sills and the floor is not flat: it
# follows the frame curvature, bowing outward by up to SIDEWALL_BULGE half way
# down (by eye from flight-deck photos; not a Boeing figure).
SIDEWALL_BULGE=.055
def bulge(k):
    # k: 0 at the sill, 1 at the floor.
    return SIDEWALL_BULGE*math.sin(math.pi*max(0,min(1,k)))
def curved_wall(name,sill_a,sill_b,floor_a,floor_b,sign,rows=8,cols=4,mat=GREY):
    # A smooth grid from a sill edge down to a floor edge, bowed outward.
    vertices=[]
    for r in range(rows+1):
        k=r/rows
        for c in range(cols+1):
            t=c/cols
            top=Vector(sill_a).lerp(Vector(sill_b),t); bottom=Vector(floor_a).lerp(Vector(floor_b),t)
            p=top.lerp(bottom,k); p.x+=sign*bulge(k)
            vertices.append(tuple(p))
    faces=[(r*(cols+1)+c,r*(cols+1)+c+1,(r+1)*(cols+1)+c+1,(r+1)*(cols+1)+c) for r in range(rows) for c in range(cols)]
    o=skin(name,vertices,faces,mat=mat)
    for polygon in o.data.polygons: polygon.use_smooth=True
    return o

top_y=[.115,.59,1.07]; bottom_y=[-.185,.55,1.00]
top_z=[1.28,1.50,1.60]; bottom_z=[.98,1.03,1.10]
all_top=[]
all_bottom=[]
for sign in (-1,1):
    side='Captain' if sign>0 else 'FirstOfficer'
    tops=[(sign*.018,-.25,1.28)]
    bottoms=[(sign*.018,-.55,.98)]
    for i,station in enumerate(D['windowStations']):
        tops.append((sign*station['topGlassSpan']/2,top_y[i],top_z[i]))
        bottoms.append((sign*station['bottomGlassSpan']/2,bottom_y[i],bottom_z[i]))
    all_top.append(tops); all_bottom.append(bottoms)
    for i,title in enumerate(['Front windshield pane '+side,side+' side window pane',side+' aft fixed window pane']):
        corners=[tops[i],tops[i+1],bottoms[i+1],bottoms[i]]
        o=skin(title,corners,mat=GLASS,thickness=0)
        o['windowNumber']=i+1; o['seatSide']=side; o['apertureCorners']=[list(p) for p in corners]
        for j in range(4):
            beam(title+' glazing gasket '+str(j),corners[j],corners[(j+1)%4],.015,DARK)
        # A connected wall below each pane, widening to the floor.
        curved_wall(side+[' windscreen lower cheek',' window sill transition',' aft upper sidewall'][i],
                    bottoms[i],bottoms[i+1],(sign*floor_half(bottoms[i][1]),bottoms[i][1],.04),
                    (sign*floor_half(bottoms[i+1][1]),bottoms[i+1][1],.04),sign)
        beam(side+' window sill '+str(i),bottoms[i],bottoms[i+1],.035)
        beam(side+' upper window shoulder '+str(i),tops[i],tops[i+1],.028)
    for i,s in enumerate(D['windowStations']):
        # Page7's red clear span and blue glass span differ by two post widths.
        # Build the actual inner/outer faces at those endpoints, rather than
        # mistaking the red span for post centres and leaving a gap to the glass.
        vertices=[]
        for z,y,inner,outer in [(top_z[i],top_y[i],s['topPostSpan']/2,s['topGlassSpan']/2),
                              (bottom_z[i],bottom_y[i],s['bottomPostSpan']/2,s['bottomGlassSpan']/2)]:
            vertices += [(sign*x,y+d,z) for d in (-.019,.019) for x in (inner,outer)]
        skin(side+' window post '+str(i+1),vertices,
             [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],mat=GREY,thickness=0)
    beam(side+' sliding window lower track',bottoms[1],bottoms[2],.019,METAL)
    beam(side+' window grab rail 0',(sign*.91,.27,1.10),(sign*.96,.37,1.10),.012,METAL)
    # Side console: a shelf at armrest height that grows out of the sloping
    # lower sidewall, with a cream fascia down to the floor and a chart
    # holder pocket, instead of a ledge buried inside the wall.
    def wall_x(y,z):
        # Lower sidewall under pane i: sill edge at z, flaring to the floor.
        i=1 if y<bottoms[2][1] else 2
        a,b=bottoms[i],bottoms[i+1]; t=max(0,min(1,(y-a[1])/(b[1]-a[1])))
        sill=abs(a[0])+(abs(b[0])-abs(a[0]))*t; sill_z=a[2]+(b[2]-a[2])*t
        k=(sill_z-z)/(sill_z-.04)
        return sill+(floor_half(y)-sill)*k+bulge(k)
    shelf_z=.70; depth=.15; ys=[-.10,.15,.40,.62]
    outer=[(sign*(wall_x(y,shelf_z)+.01),y) for y in ys]
    inner=[(x-sign*depth,y) for x,y in outer]
    skin(side+' side-console shelf',[(x,y,shelf_z) for x,y in outer]+[(x,y,shelf_z) for x,y in reversed(inner)],
         mat=DARK,thickness=.025)
    skin(side+' side-console fascia',[(x,y,shelf_z-.025) for x,y in inner]+[(x,y,.04) for x,y in reversed(inner)],
         mat=GREY,thickness=.012)
    for end in (0,-1):
        skin(side+' side-console end '+str(end),[(inner[end][0],ys[end],shelf_z-.025),(outer[end][0],ys[end],shelf_z-.025),
             (sign*wall_x(ys[end],.04),ys[end],.04),(inner[end][0],ys[end],.04)],mat=GREY,thickness=.012)
    px=inner[1][0]-sign*.016
    box(side+' chart holder pocket',(.012,.30,.20),(px,.30,shelf_z-.16),DARK,bevel=.003)
    # Floor edge first, keeping the original face winding (the bow is symmetric).
    curved_wall(side+' lower aft sidewall',(sign*1.15,1,.04),(sign*1.225,1.955,.04),
                (sign*1.15,1,1.10),(sign*1.225,1.955,1.18),sign,rows=8,cols=3)
    # Liner above panes; crown heights are inferred, not dimension claims.
    roof_centres=[(-.25,1.48),(.115,1.54),(.59,1.78),(1.07,1.94),(1.955,1.98)]
    side_tops=tops+[(sign*1.225,1.955,1.23)]
    for i in range(4):
        a,b=roof_centres[i],roof_centres[i+1]
        vertices=[]
        for longitudinal in range(6):
            t=longitudinal/5
            edge=Vector(side_tops[i]).lerp(Vector(side_tops[i+1]),t)
            centre=Vector((0,a[0],a[1])).lerp(Vector((0,b[0],b[1])),t)
            for cross in range(9):
                v=cross/8; p=edge.lerp(centre,v)
                p.z+=math.sin(v*math.pi)*.045
                vertices.append(tuple(p))
        faces=[(r*9+c,r*9+c+1,(r+1)*9+c+1,(r+1)*9+c) for r in range(5) for c in range(8)]
        roof=skin(side+' roof liner section '+str(i),vertices,faces,mat=ROOF)
        for polygon in roof.data.polygons: polygon.use_smooth=True
    box(side+' emergency rope access hatch',(.17,.21,.010),(sign*.59,.52,1.65),GREY)
    box(side+' roof speaker grille',(.105,.075,.009),(sign*.43,.82,1.80),DARK)
    for j in range(7): box(side+' speaker slot '+str(j),(.071,.004,.001),(sign*.43,.793+j*.008,1.794),METAL)
beam('Windscreen centre structural pillar',(0,-.55,.98),(0,-.25,1.28),.045)
beam('Forward ceiling centre rib',(0,-.25,1.48),(0,.115,1.54),.025,ROOF)
box('Ceiling crown',(.10,1.60,.014),(0,.78,1.96),ROOF)

# Endpoint dimensions control overhead slope: the PDF's angles are approximate.
f=D['forwardOverhead']; a=D['aftOverhead']
run=math.sqrt(f['length']**2-(f['aftHeight']-f['forwardHeight'])**2)
aft_run=math.sqrt(a['length']**2-(a['aftHeight']-a['forwardHeight'])**2)
# The NG overhead is one continuous console: the aft panel starts where the
# (pilot-access relocated) forward panel ends, instead of leaving a gap to a
# separate tray at the bulkhead.
aft_start=f['forwardSetback']+run-OVERHEAD_SHIFT
aft_end=aft_start+aft_run
skin('Overhead console upper carrier',[(x,y,z+.032) for x,y,z in [
     (-f['width']/2,f['forwardSetback']-OVERHEAD_SHIFT,f['forwardHeight']),
     (f['width']/2,f['forwardSetback']-OVERHEAD_SHIFT,f['forwardHeight']),
     (f['width']/2,f['forwardSetback']+run-OVERHEAD_SHIFT,f['aftHeight']),
     (-f['width']/2,f['forwardSetback']+run-OVERHEAD_SHIFT,f['aftHeight'])]],mat=DARK)
skin('Aft overhead structural tray',[(x,y,z) for x,y,z in [
     (-a['width']/2,aft_start,a['forwardHeight']),(a['width']/2,aft_start,a['forwardHeight']),
     (a['width']/2,aft_end,a['aftHeight']),(-a['width']/2,aft_end,a['aftHeight'])]],mat=DARK)
# Cream housing cheeks and an aft end cap recess the overhead into the ceiling
# lining (they run up into the roof liner, which hides their tops).
overhead_profile=[(f['forwardSetback']-OVERHEAD_SHIFT,f['forwardHeight']),(aft_start,f['aftHeight']),(aft_end,a['aftHeight'])]
for sign in (-1,1):
    x=sign*(f['width']/2+.006)
    skin(('Captain' if sign>0 else 'FirstOfficer')+' overhead housing cheek',
         [(x,y,z) for y,z in overhead_profile]+[(x,y,z+.34) for y,z in reversed(overhead_profile)],mat=ROOF,thickness=.01)
skin('Overhead housing aft cap',[(-f['width']/2-.006,aft_end,a['aftHeight']),(f['width']/2+.006,aft_end,a['aftHeight']),
     (f['width']/2+.006,aft_end,a['aftHeight']+.34),(-f['width']/2-.006,aft_end,a['aftHeight']+.34)],mat=ROOF,thickness=.01)
# Separate, dimensioned pedestal bays instead of a single inflated rectangular slab.
box('Centre pedestal understructure',(.295,.315,.40),(0,(.20+.515)/2,.20),GREY)
box('Fire panel support',(.295,.080,.386),(0,(.515+.595)/2,.193),DARK)
box('Avionics rack understructure',(D['avionicsWidth'],D['avionicsLength'],.386),
    (0,D['fireAftSetback']+D['avionicsLength']/2,.193),GREY)
for sign in (-1,1):
    beam('Avionics raised rim',(sign*.2275,.595,.4),(sign*.2275,1.085,.435),.012,METAL)
skin('CDU lower sloping carrier',[(-.2575,.005,.575),(.2575,.005,.575),
     (.2575,.20,.4625),(-.2575,.20,.4625)],mat=DARK)

# Rear circuit-breaker boundary is 1325mm from the MIP, with a passage to a
# separate 560x1890mm flight-deck door 630mm farther aft.
rear=D['bulkheadSetback']; half=D['circuitBreakerWidth']/2; door=D['doorWidth']/2
for sign in (-1,1):
    box(('Captain' if sign>0 else 'FirstOfficer')+' rear circuit breaker bulkhead',
        (half-door,.025,1.89),(sign*(half+door)/2,rear,.945),GREY)
box('Rear cockpit partition',(.56,.025,.05),(0,rear,1.955),GREY)
door_y=rear+D['doorSetbackFromBulkhead']
box('Rear door inner panel',(D['doorWidth'],.02,D['doorHeight']),(0,door_y,D['doorHeight']/2),DARK)
box('Rear door handle',(.09,.02,.018),(.18,door_y-.02,.94),METAL)
for sign in (-1,1):
    skin('Rear passage wall '+str(sign),[(sign*door,rear,0),(sign*door,door_y,0),
         (sign*door,door_y,1.89),(sign*door,rear,1.89)],mat=GREY)

# These markers contain measured endpoints, not invented textual dimension flags.
datum('bulkhead_setback',[(0,0,0),(0,rear,0)],9)
datum('fuselage_width',[(-1.225,rear,0),(1.225,rear,0)],44)
datum('door_width',[(-door,door_y,0),(door,door_y,0)],45)
datum('door_height',[(0,door_y,0),(0,door_y,1.89)],45)
datum('door_setback',[(0,rear,0),(0,door_y,0)],45)
for i,s in enumerate(D['windowStations']):
    for key,y,z in [('topGlassSpan',top_y[i],top_z[i]),('bottomGlassSpan',bottom_y[i],bottom_z[i]),
                    ('topPostSpan',top_y[i],top_z[i]),('bottomPostSpan',bottom_y[i],bottom_z[i])]:
        datum('window'+str(i+1)+'_'+key,[(-s[key]/2,y,z),(s[key]/2,y,z)],7)
datum('forward_overhead_length',[(0,.41-OVERHEAD_SHIFT,1.285),(0,.41+run-OVERHEAD_SHIFT,1.585)],32)
datum('aft_overhead_length',[(0,aft_start,1.59),(0,aft_end,1.69)],37)
report={'units':'metres','source':D['source'],'decisions':D['decisions'],'installationOverride':INSTALL,
        'dimensions':{o.name: {'measured':o['measuredMetres'],'sourcePage':o['sourcePage']} for o in bpy.context.scene.objects if o.name.startswith('DIMENSION_')}}
(ROOT/'assets/blender/inspection/homebuilder-airframe-dimensions.json').write_text(json.dumps(report,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender/cockpit-shell.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/cockpit-shell.glb'),export_format='GLB',export_extras=True,export_apply=True)
