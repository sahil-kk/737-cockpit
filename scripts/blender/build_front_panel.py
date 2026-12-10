"""737NG main instrument panel. Coordinates transcribed from the supplied front elevation.

u/v are millimetre-like drawing coordinates on a 2000 x 740 reference canvas.
The crew-facing normal is +Y; one owner per display/control, no stacked modules.
"""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from paint_texture import weathered_paint

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = .00046
FACE = -.902

def mat(name, color, metal=0, rough=.65):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    return m

PANEL_GREY = (.145, .155, .148)
PANEL = mat('MIP Boeing neutral grey paint', PANEL_GREY, 0, .84)
EDGE = mat('Instrument bezel charcoal', (.050, .055, .052), .08, .78)
BLACK = mat('Glareshield black leather', (.002, .003, .004), 0, .9)
DARK = mat('Recess black', (.003, .005, .006))
WHITE = mat('Engraved ivory legends', (.77, .80, .76))
IVORY = mat('Selector ivory', (.68, .67, .59), 0, .70)
METAL = mat('Fastener steel', (.20, .21, .20), .45, .65)
AMBER = mat('Unlit amber lens', (.045, .023, .003))
RED = mat('Unlit red lens', (.19, .006, .004))
weathered_paint(PANEL, PANEL_GREY, 7378, ROOT)

def pos(u, v, y=FACE):
    return ((1000-u)*S, y, 1.32-v*S)

def box(name, u, v, w, h, material=PANEL, y=FACE, depth=.004, bevel=.0007):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos(u,v,y))
    o=bpy.context.object; o.name=name; o.dimensions=(w*S,depth,h*S)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material)
    if bevel:
        b=o.modifiers.new('Machined edges','BEVEL'); b.width=bevel; b.segments=3
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o

def text(name, body, u, v, size=7, material=WHITE, y=FACE+.003):
    c=bpy.data.curves.new(name,'FONT'); c.body=body; c.align_x='CENTER'; c.align_y='CENTER'
    c.size=size*S; c.space_line=1.15; c.resolution_u=2
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o)
    o.location=pos(u,v,y); o.rotation_euler=(math.pi/2,0,math.pi); c.materials.append(material)
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.convert(target='MESH'); o.select_set(False)
    return o

def disc(name,u,v,r,material=METAL,y=FACE+.004,depth=.002,vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r*S,depth=depth,
                                      location=pos(u,v,y),rotation=(math.pi/2,0,0))
    o=bpy.context.object; o.name=name; o.data.materials.append(material)
    b=o.modifiers.new('Rim radius','BEVEL'); b.width=.00035; b.segments=2
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL'); return o

def screw(u,v):
    disc('Captive fastener',u,v,4)
    box('Fastener slot',u,v,5,1,DARK,y=FACE+.0052,depth=.0003,bevel=0)

def plate(name,u,v,w,h):
    box(name,u,v,w,h)
    for x in (u-w/2+7,u+w/2-7):
        for z in (v-h/2+7,v+h/2-7): screw(x,z)

def silhouette(name, points, material, y=FACE, depth=.008):
    verts=[pos(u,v,y+d) for d in (-depth/2,depth/2) for u,v in points]
    n=len(points); faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update()
    mesh.uv_layers.new()
    for poly in mesh.polygons:
        for index in poly.loop_indices:
            co=mesh.vertices[mesh.loops[index].vertex_index].co
            mesh.uv_layers.active.data[index].uv=((co.x+.46)/.92,(co.z-.92)/.40)
    o=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(o); mesh.materials.append(material)
    b=o.modifiers.new('Profile edge radius','BEVEL'); b.width=.0015; b.segments=3
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL'); return o

def control_root(name,u,v,kind):
    o=bpy.data.objects.new('CTRL_'+name,None); bpy.context.collection.objects.link(o)
    o.location=pos(u,v,FACE+.010); o['controlId']=name; o['controlType']=kind
    return o

def parent_keep(o,parent):
    world=o.matrix_world.copy(); o.parent=parent; o.matrix_world=world

def knob(name,u,v,label='',r=11,control=None):
    disc(name+' socket',u,v,r+3,DARK)
    paddle=any(key in name for key in ('panel DU','lower DU','Autobrake','Speed reference'))
    grip=(box(name+' paddle',u,v,r*.85,r*2.2,IVORY,FACE+.010,.009,.0015) if paddle
          else disc(name+' grip',u,v,r,IVORY,FACE+.010,.008,16))
    mark=box(name+' index',u,v-5,2,9,DARK,FACE+.0143,.0006,.0001)
    if control:
        bpy.context.view_layer.update(); root=control_root(control,u,v,'rotary')
        bpy.context.view_layer.update()
        for o in (grip,mark): parent_keep(o,root)
    if label: text(name+' legend',label,u,v-22,6)

def button(name,u,v,label,control=None,w=27,h=25,latching=True):
    """Create a button with proper pivot for latching (stay-in) or momentary (spring-back).
    latching=True: deeper pivot travel (~3.5mm), button stays depressed when ON
    latching=False: shallow pivot (~1.5mm), button springs back when released"""
    root=control_root(control,u,v,'button') if control else None
    if control:
        root['controlSubType'] = 'latching' if latching else 'momentary'
    # Pivot point at base of button; deeper for latching so it visibly stays in
    pivot_depth = .0045 if latching else .002
    rim=box(name+' rim',u,v,w+4,h+4,EDGE)
    btn=box(name+' button',u,v,w,h,DARK,FACE+pivot_depth,pivot_depth)
    lbl=text(name+' label',label,u,v-3,5.5,y=FACE+pivot_depth+.0025)
    strip=box(name+' status',u,v+h/2-5,w-7,2,DARK,FACE+pivot_depth+.0025,.0004)
    if control:
        strip['status']=control
        for o in (rim,btn,lbl,strip): parent_keep(o,root)

def lamp(name,u,v,label,w=29,h=17,material=AMBER,status=None):
    box(name+' socket',u,v,w+4,h+4,DARK)
    o=box(name+' lens',u,v,w,h,material,FACE+.003,.002)
    if status: o['status']=status
    text(name+' legend',label,u,v,5,y=FACE+.0042)

def screen(name,u,v,w,h,framed=True):
    if framed:
        plate('DISPLAY_'+name,u,v,w+26,h+25)
        box(name+' rubber surround',u,v,w+11,h+11,BLACK,FACE+.004,.006,.003)
    mesh=bpy.data.meshes.new(name+' pixels')
    mesh.from_pydata([pos(u+w/2,v+h/2,FACE+.008),pos(u-w/2,v+h/2,FACE+.008),
                     pos(u-w/2,v-h/2,FACE+.008),pos(u+w/2,v-h/2,FACE+.008)],[],[(3,2,1,0)])
    mesh.uv_layers.new()
    # Blender exports UV V inverted into glTF; top of a CanvasTexture is V=0.
    for loop,uv in zip(mesh.uv_layers.active.data,((1,1),(0,1),(0,0),(1,0))): loop.uv=uv
    o=bpy.data.objects.new(name+'_screen',mesh); bpy.context.collection.objects.link(o)
    o['display']=name; mesh.materials.append(mat(name+' LCD',(.002,.003,.004),0,.85))
    if framed:
        box(name+' lower bezel',u,v+h/2+10,w+20,17,EDGE,FACE+.009)
        for x in (u-w/2+12,u+w/2-12): screw(x,v+h/2+10)
        disc(name+' brightness',u+w/2-32,v+h/2+10,4,IVORY,FACE+.012)

def gauge(name,u,v,r=33,display=None):
    plate(name+' mounting',u,v,r*2+14,r*2+14)
    disc(name+' bezel',u,v,r+3,BLACK,FACE+.005)
    disc(name+' face',u,v,r,DARK,FACE+.007,.001)
    for i in range(36):
        a=math.radians(i*10)
        o=box(name+' tick',u+math.sin(a)*(r-4),v-math.cos(a)*(r-4),1,4 if i%3 else 7,WHITE,FACE+.008,.0003,0)
        o.rotation_euler.y=-a
    if display:
        screen(display,u,v,r*1.28,r*1.28,False)
    else:
        # No arbitrary needle position on instruments without a data source.
        text(name+' unavailable','INOP',u,v,8,y=FACE+.009)
    text(name+' title',name,u,v+r+19,6)

# Main sheet-metal profile and sculpted dark eyebrow follow the reference contour.
silhouette('MIP contoured carrier',[(25,610),(1975,610),(1965,338),(1800,272),(1510,248),
    (1280,169),(725,169),(560,239),(205,273),(45,338)],PANEL,FACE-.007)
silhouette('Glareshield rear shroud',[(25,164),(250,80),(640,35),(1380,35),(1750,80),
    (1975,164),(1970,329),(1800,275),(1450,228),(1275,170),(725,170),(550,228),(190,275),(28,329)],
    BLACK,FACE-.018,.004)
silhouette('Glareshield padded crown',[(18,118),(250,56),(630,13),(1380,13),(1750,56),(1982,118),
    (1970,162),(1750,111),(1370,42),(640,42),(250,111),(30,164)],BLACK,FACE+.003,.025)
for side in (0,1):
    pts=[(25,164),(245,162),(635,170),(550,228),(190,275),(28,329)]
    silhouette(('Captain' if side==0 else 'FO')+' glareshield wing',[(2000-u if side else u,v) for u,v in pts],BLACK,FACE-.002,.018)
box('MIP bottom rounded rail',1000,615,1970,19,EDGE,FACE+.010,.014,.004)

# EFIS + MCP across the upper eyebrow, not floating in the centre of the MIP.
plate('MCP face',1000,103,720,113)
for u,label,name in [(695,'COURSE','courseLeft'),(825,'IAS / MACH','selectedSpeed'),
                     (947,'HEADING','selectedHeading'),(1060,'ALTITUDE','selectedAltitude'),
                     (1180,'VERT SPEED','verticalSpeed'),(1306,'COURSE','courseRight')]:
    text(name+' heading',label,u,57,6)
    screen('mcp_'+name,u,75,68 if name not in ('courseLeft','courseRight') else 40,18,False)
    # V/S is operated by the dedicated wheel below; don't add a duplicate inert knob.
    if name != 'verticalSpeed': knob(name,u,111,'',11,name)
for u,v,label,id in [(790,142,'N1','n1'),(832,142,'SPEED','speed'),(875,142,'LVL CHG','levelChange'),
    (948,142,'HDG SEL','hdgSel'),(1000,91,'LNAV','lnav'),(1000,122,'VNAV','vnav'),
    (1060,142,'ALT HLD','altHld'),(1230,86,'CMD A','autopilot'),
    (1270,86,'CMD B','cmdB'),(1230,123,'CWS A','cwsA'),(1270,123,'CWS B','cwsB')]:
    button('MCP '+label,u,v,label,id,latching=True)
# Momentary button housings must not cover the latching N1/LVL CHG/ALT HLD buttons.
button('MCP C/O',733,111,'C/O','changeover',latching=False)
button('MCP SPD INTV',880,105,'SPD INTV','spdIntv',latching=False)
button('MCP ALT INTV',1105,105,'ALT INTV','altIntv',latching=False)
button('AT arm',760,87,'A/T','autothrottle',18,23,latching=True)
button('FD captain',731,139,'F/D','flightDirector',17,23,latching=True)
button('FD FO',1328,139,'F/D','flightDirectorFo',17,23,latching=True)
button('APU fire',800,87,'APU FIRE',None,18,23,latching=False)
box('AP disconnect bar',1250,151,71,12,IVORY,FACE+.009)
knob('Vertical speed wheel',1169,122,'',10,'verticalSpeed')
for side,u,baro,rng in [('Captain',549,'baroLeft','rangeLeft'),('FO',1455,'baroRight','rangeRight')]:
    plate(side+' EFIS',u,108,181,101)
    for dx,label,id in [(-55,'MINS',None),(55,'BARO',baro),(-28,'MODE',None),(28,'RANGE',rng)]:
        knob(side+label,u+dx,91 if abs(dx)==55 else 123,label,8,id)
    for i,label in enumerate(['WXR','STA','WPT','ARPT','DATA','POS','TERR']):
        button(side+label,u-72+i*24,149,label,None,17,11,latching=False)
    for dx in (-74,74): disc(side+' ADF VOR',u+dx,122,4,IVORY)
for side,u in [('Captain',351),('FO',1650)]:
    plate(side+' caution cluster',u,121,161,52)
    lamp(side+' fire',u-54,121,'FIRE\nWARN',25,30,RED,'fireTest')
    lamp(side+' master',u-17,121,'MASTER\nCAUTION',29,30,AMBER,'masterCaution')
    for row in range(2):
        for col,caption in enumerate((['FLT CONT','IRS','FUEL'] if row==0 else ['ELEC','APU','OVHT'])):
            lamp(side+caption,u+20+col*21,113+row*16,caption,18,11)

# Five across: captain PFD/ND, upper engine DU, FO ND/PFD. Lower DU on centre stack.
for name,u in [('pfdLeft',350),('ndLeft',625),('engine',1030),('ndRight',1375),('pfdRight',1650)]:
    screen(name,u,468,237,219)
screen('systems',1030,744,237,177)
for side,u in [('Captain',493),('FO',1510)]:
    plate(side+' display selectors',u,295,179,82)
    knob(side+' main panel DU',u-39,310,'',12)
    knob(side+' lower DU',u+39,310,'',12)
    text(side+' main DU title','MAIN PANEL DUs',u-39,265,6)
    text(side+' lower DU title','LOWER DU',u+39,265,6)
    for dx in (-39,39):
        for j,label in enumerate(['OUTBD','NORM','INBD']): text(side+label+str(dx),label,u+dx+(j-1)*24,287,4.5)
for side,u in [('Captain',679),('FO',1340)]:
    plate(side+' AFDS alerts',u,287,152,47)
    for i,label in enumerate(['A/P','A/T','FMC']): lamp(side+label,u-46+i*23,282,label,17,18)
    knob(side+' test',u+53,286,'TEST',5)
    lamp(side+' below GS',u+17,321,'BELOW G/S',41,16)
for side,u in [('Captain',125),('FO',1880)]:
    gauge(side+' CLOCK',u,447,43,'clock'+side)
    plate(side+' annunciator test',u,533,94,29)
    text(side+' clock placard','CLOCK',u,536,7)
    text(side+' registration','B737-800',u,585,8)
    text(side+' limitation','DO NOT EXCEED AIRFRAME LIMITS',u,368,4.7)
    knob(side+' display brightness',u if side=='Captain' else 1915,686,'PANEL',13)

# Standby instrument column, autobrake/flap indications, landing-gear handle.
gauge('YAW DAMPER',808,217,20,'yawDamper')
plate('Standby top placard',833,281,111,89)
box('Standby instrument warning plate',833,312,93,24,DARK,FACE+.003,.001)
text('standby placard','STANDBY\nINSTRUMENTS',833,312,6,y=FACE+.004)
screen('standby',832,416,61,66)
knob('Standby BARO',870,445,'',7,'baroStandby')
gauge('STANDBY RMI',833,526,40)
plate('Autobrake controls',1000,271,198,110)
knob('N1 set',945,260,'N1 SET',10)
knob('Speed reference',1006,260,'SPD REF',10)
knob('Autobrake',1063,284,'AUTO BRAKE',13,'autobrakeSelector')
for i,label in enumerate(['RTO','OFF','1','2','3','MAX']): text('autobrake '+label,label,1029+i*13,256,4.5)
lamp('Autobrake disarm',1062,235,'DISARM',33,16)
gauge('FLAPS',1136,273,28,'flaps')
plate('Gear strip',1213,429,67,350)
for u,v,label in [(1213,244,'NOSE'),(1194,274,'LEFT'),(1232,274,'RIGHT')]: lamp('Gear '+label,u,v,label,21,22,material=DARK)
box('Gear lever recess',1220,410,39,167,BLACK,FACE+.005,.004,.006)
gr=control_root('gearLever',1220,444,'lever')
shaft=box('Gear lever shaft',1220,444,11,57,METAL,FACE+.018,.018)
wheel=disc('Gear handle wheel',1220,467,13,IVORY,FACE+.029,.012)
for o in (shaft,wheel): parent_keep(o,gr)
for v,label in [(330,'UP'),(401,'OFF'),(485,'DN')]: text('Gear '+label,label,1189,v,8)
text('Gear title','LANDING\nGEAR',1217,531,8)
for i,label in enumerate(['MAX EXT 270 KIAS','MAX RET 235 KIAS','MAX OPERATING','VLO / MLO']): text('Gear limit '+str(i),label,1217,554+i*10,4.5)

# Lower knee panels, lighting controls and air outlets.
for side,u in [('Captain',490),('FO',1640)]:
    plate(side+' lower panel',u,685,290,108)
    for dx,label in [(-100,'MAIN PANEL'),(-25,'BACKGROUND'),(45,'AFDS FLOOD'),(110,'FOOT')]:
        knob(side+label,u+dx,680,label,9)
    for dx in (-100,-50,0): knob(side+' lower dimmer '+str(dx),u+dx,724,'',5)
for u in (235,1840):
    plate('Air outlet plate',u,686,100,69)
    for dx in (-23,23): disc('Eyeball air outlet rim',u+dx,689,17,METAL); disc('Eyeball air outlet',u+dx,689,12,BLACK,FACE+.009,.008)
plate('FO lower switches',1410,687,160,106)
for i,label in enumerate(['FUEL FLOW','ENG','SYS']): button('Lower '+label,1368+i*48,688,label,None,32,49,latching=False)
text('Lower DU title','LOWER DISPLAY UNIT',1030,641,7)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender/front-panel.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/front-panel.glb'),export_format='GLB',use_selection=True,export_apply=True,export_extras=True)
bpy.ops.object.camera_add(location=(0,-.15,1.15))
cam=bpy.context.object; cam.rotation_euler=(Vector((0,FACE,1.15))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=.97
scene=bpy.context.scene; scene.camera=cam; scene.render.engine='CYCLES'; scene.cycles.samples=24
scene.render.resolution_x=2000; scene.render.resolution_y=900; scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Studio'); scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.08,.08,.08,1)
for loc,energy,size in [((.3,-.3,1.6),4,1),((-.4,-.4,1.3),2,.8)]:
    bpy.ops.object.light_add(type='AREA',location=loc); light=bpy.context.object
    light.data.energy=energy; light.data.shape='DISK'; light.data.size=size
    light.rotation_euler=(Vector((0,FACE,1.15))-light.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(ROOT/'assets/blender/front-panel-preview.png'); bpy.ops.render.render(write_still=True)
