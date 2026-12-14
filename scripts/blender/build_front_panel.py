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
RED = mat('Unlit red lens', (.035, .004, .003))
# Glareshield panels (MCP, EFIS, caution clusters) are a darker grey than the
# MIP in the reference, and stay out of the runtime MIP brightening.
GLARE_GREY = (.150, .150, .142)
GLARE = mat('Glareshield panel paint', GLARE_GREY, 0, .8)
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

# Futura-style Boeing lettering: Jost (SIL OFL, assets/fonts). Blender fits
# Jost's tall ascent+descent into the size, so x1.42 keeps the cap height.
PANEL_FONT_PATH = ROOT / 'assets/fonts/Jost-Medium.ttf'
PANEL_FONT = bpy.data.fonts.load(str(PANEL_FONT_PATH)) if PANEL_FONT_PATH.exists() else None

def text(name, body, u, v, size=7, material=WHITE, y=FACE+.003):
    c=bpy.data.curves.new(name,'FONT'); c.body=body; c.align_x='CENTER'; c.align_y='CENTER'
    c.size=size*S; c.space_line=1.15; c.resolution_u=2
    if PANEL_FONT is not None and not body.strip('8. ')=='':
        c.font=PANEL_FONT; c.size=size*S*1.42; c.space_line=1.0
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

def plate(name,u,v,w,h,material=PANEL):
    box(name,u,v,w,h,material)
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

def lamp(name,u,v,label,w=29,h=17,material=AMBER,status=None,size=5):
    box(name+' socket',u,v,w+4,h+4,DARK)
    o=box(name+' lens',u,v,w,h,material,FACE+.003,.002)
    if status: o['status']=status
    text(name+' legend',label,u,v,size,y=FACE+.0042)

def toggle(name,u,v,control=None,up='',down='',middle=''):
    """Bat-handle toggle switch: boss on the face, lever toward the crew. The
    runtime tilts the control root about X (up = ON)."""
    disc(name+' boss',u,v,7,METAL,FACE+.004,.003)
    root=control_root(control,u,v,'toggle') if control else None
    lever=box(name+' lever',u,v,4,4,METAL,FACE+.013,.018,.0008)
    tip=disc(name+' tip',u,v,3.2,METAL,FACE+.022,.003,12)
    if root:
        for o in (lever,tip): parent_keep(o,root)
    for label,dv in ((up,-13),(down,13)):
        if label: text(name+' '+label,label,u,v+dv,4.6)
    if middle: text(name+' '+middle,middle,u+13,v,4.2)

def thumbwheel(name,u,v,control):
    """Vertical-speed thumbwheel: a ribbed wheel turning about the panel's
    horizontal axis, only its rim proud of a slot."""
    box(name+' slot',u,v,14,46,DARK,FACE+.002,.003)
    root=control_root(control,u,v,'thumbwheel')
    bpy.ops.mesh.primitive_cylinder_add(vertices=28,radius=21*S,depth=10*S,
        location=pos(u,v,FACE-.0055),rotation=(0,math.pi/2,0))
    wheel=bpy.context.object; wheel.name=name+' wheel'; wheel.data.materials.append(BLACK)
    for i in range(14):
        a=i*math.pi/7
        rib=box(name+' rib',u,v,10.5,1.6,EDGE,FACE-.0055,.0012,0)
        rib.location=pos(u,v-math.cos(a)*21,FACE-.0055+math.sin(a)*21*S)
        rib.rotation_euler=(a,0,0)
        parent_keep(rib,root)
    parent_keep(wheel,root)
    text(name+' UP','UP',u,v-29,4.5); text(name+' DN','DN',u,v+29,4.5)

def ring_legends(prefix,u,v,radius,labels,start,end,size=3.8):
    for i,label in enumerate(labels):
        a=math.radians(start+(end-start)*i/max(1,len(labels)-1))
        text(prefix+' '+label,label,u+math.sin(a)*radius,v-math.cos(a)*radius,size)

def centre_button(name,u,v,label):
    disc(name,u,v,4.2,DARK,FACE+.0145,.0015,16)
    text(name+' legend',label,u,v,2.6,y=FACE+.0154)

def screen(name,u,v,w,h,framed=True):
    if framed:
        plate('DISPLAY_'+name,u,v,w+26,h+25)
        box(name+' rubber surround',u,v,w+5,h+5,EDGE,FACE+.004,.006,.002)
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

def gauge(name,u,v,r=33,display=None,title=True):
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
        # No needle without a data source; a compass card's cardinal letters
        # only (the old 'INOP' caption is not on the aircraft).
        for letter,(dx,dv) in zip('NESW',[(0,-1),(1,0),(0,1),(-1,0)]):
            text(name+' card '+letter,letter,u+dx*(r-13),v+dv*(r-13),7,y=FACE+.009)
    if title:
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
plate('MCP face',1000,103,720,113,GLARE)
for u,label,name in [(695,'COURSE','courseLeft'),(825,'IAS / MACH','selectedSpeed'),
                     (947,'HEADING','selectedHeading'),(1060,'ALTITUDE','selectedAltitude'),
                     (1180,'VERT SPEED','verticalSpeed'),(1306,'COURSE','courseRight')]:
    text(name+' heading',label,u,57,6)
    screen('mcp_'+name,u,75,80 if name not in ('courseLeft','courseRight') else 46,21,False)
    # V/S is operated by the dedicated thumbwheel below; no inert knob.
    if name != 'verticalSpeed': knob(name,u,111,'',11,name)
# Bank-angle limit: outer ring of the heading selector, 10-30 degrees.
bank=control_root('bankLimit',947,111,'rotary')
ring=disc('Bank angle ring',947,111,18,EDGE,FACE+.006,.004,32)
pointer=box('Bank angle pointer',947,95,2.2,5,WHITE,FACE+.0085,.0005,0)
for o in (ring,pointer): parent_keep(o,bank)
ring_legends('Bank angle',947,111,25,['10','15','20','25','30'],-60,60)
text('Bank angle title','BANK LIMIT',903,66,3.6)
# NG MCP selector buttons (FCOM layout): N1/SPEED under the IAS window, VNAV
# over LVL CHG at the right of the speed section, HDG SEL under the heading
# selector, LNAV/VOR LOC/APP stacked right of it, ALT HLD under the altitude
# selector, V/S under its thumbwheel, then the A/P engage block.
for u,v,label,id,w,h in [(790,142,'N1','n1',27,25),(832,142,'SPEED','speed',27,25),
    (893,91,'VNAV','vnav',27,25),(893,142,'LVL CHG','levelChange',27,25),
    (947,146,'HDG SEL','hdgSel',27,22),(1000,88,'LNAV','lnav',30,20),
    (1000,114,'VOR LOC','vorLoc',30,20),(1000,140,'APP','app',30,20),
    (1060,142,'ALT HLD','altHld',27,25),(1185,142,'V/S','vs',27,25),
    (1230,86,'CMD A','autopilot',27,25),(1270,86,'CMD B','cmdB',27,25),
    (1230,123,'CWS A','cwsA',27,25),(1270,123,'CWS B','cwsB',27,25)]:
    button('MCP '+label,u,v,label,id,w,h,latching=True)
text('AP engage title','A/P ENGAGE',1250,66,4.2)
# Momentary button housings must not cover the latching N1/LVL CHG/ALT HLD buttons.
button('MCP C/O',733,111,'C/O','changeover',latching=False)
button('MCP SPD INTV',858,105,'SPD INTV','spdIntv',22,18,latching=False)
button('MCP ALT INTV',1105,105,'ALT INTV','altIntv',latching=False)
# F/D and A/T ARM are lever toggle switches, not push buttons.
toggle('AT arm',760,92,'autothrottle','ARM','OFF')
lamp('AT arm light',778,92,'ARM',14,9,DARK,'autothrottle')
toggle('FD captain',728,140,'flightDirector','ON','OFF')
toggle('FD FO',1330,140,'flightDirectorFo','ON','OFF')
text('FD captain title','F/D',716,130,4.2); text('FD FO title','F/D',1342,130,4.2)
# Green MA (master) light beside each F/D switch: lit on the side whose flight
# director is master.
lamp('FD captain MA',746,140,'MA',13,9,DARK,'fdMasterCaptain')
lamp('FD FO MA',1312,140,'MA',13,9,DARK,'fdMasterFo')
box('AP disconnect bar',1250,151,71,12,IVORY,FACE+.009)
thumbwheel('Vertical speed wheel',1150,118,'verticalSpeed')
for side,u,baro,rng,n in [('Captain',549,'baroLeft','rangeLeft','1'),('FO',1455,'baroRight','rangeRight','2')]:
    plate(side+' EFIS',u,108,181,101,GLARE)
    for dx,label,id in [(-55,'MINS',None),(55,'BARO',baro),(-28,'MODE',None),(28,'RANGE',rng)]:
        knob(side+label,u+dx,91 if abs(dx)==55 else 123,label,8,id)
    # Outer selector legends and the centre push buttons of each EFIS knob.
    ring_legends(side+' MINS',u-55,91,15,['RADIO','BARO'],-70,70,3.4)
    ring_legends(side+' BARO',u+55,91,15,['IN','HPA'],-70,70,3.4)
    ring_legends(side+' MODE',u-28,123,16,['APP','VOR','MAP','PLN'],-75,75,3.2)
    ring_legends(side+' RANGE',u+28,123,16,['5','10','20','40','80','160','320','640'],-110,110,3.0)
    for dx,dv,label in [(-55,91,'RST'),(55,91,'STD'),(-28,123,'CTR'),(28,123,'TFC')]:
        centre_button(side+' '+label,u+dx,dv,label)
    button(side+' FPV',u-16,84,'FPV',None,20,14,latching=False)
    button(side+' MTRS',u+16,84,'MTRS',None,20,14,latching=False)
    for i,label in enumerate(['WXR','STA','WPT','ARPT','DATA','POS','TERR']):
        button(side+label,u-72+i*24,149,label,None,17,11,latching=False)
    # VOR/ADF selectors are three-position toggles (VOR / OFF / ADF).
    for dx,k in ((-74,n+' L'),(74,n+' R')):
        toggle(side+' VOR ADF '+k,u+dx,122,None,'VOR','ADF')
for side,u in [('Captain',351),('FO',1650)]:
    plate(side+' caution cluster',u,121,161,52,GLARE)
    lamp(side+' fire',u-54,121,'FIRE\nWARN',25,30,RED,'fireTest')
    lamp(side+' master',u-17,121,'MASTER\nCAUTION',29,30,AMBER,'masterCaution')
    for row in range(2):
        captions=([['FLT CONT','IRS','FUEL'],['ELEC','APU','OVHT/DET']] if side=='Captain'
                  else [['ANTI-ICE','HYD','DOORS'],['ENG','OVERHEAD','AIR COND']])[row]
        for col,caption in enumerate(captions):
            lamp(side+caption,u+20+col*21,113+row*16,caption,18,11)

# Five across: captain PFD/ND, upper engine DU, FO ND/PFD. Lower DU on centre stack.
for name,u in [('pfdLeft',350),('ndLeft',625),('engine',1030),('ndRight',1375),('pfdRight',1650)]:
    screen(name,u,468,237,219)
screen('systems',1030,776,237,165)
for side,u in [('Captain',493),('FO',1510)]:
    plate(side+' display selectors',u,295,179,82)
    knob(side+' main panel DU',u-39,312,'',14)
    knob(side+' lower DU',u+39,312,'',14)
    text(side+' main DU title','MAIN PANEL DUs',u-39,265,6)
    text(side+' lower DU title','LOWER DU',u+39,265,6)
    ring_legends(side+' main DU',u-39,310,21,['OUTBD PFD','NORM','ENG PRI','PFD','MFD'],-80,80,3.2)
    ring_legends(side+' lower DU',u+39,310,21,['ENG PRI','NORM','ND'],-60,60,3.2)
for side,u in [('Captain',679),('FO',1340)]:
    plate(side+' AFDS alerts',u,287,152,47)
    for i,label in enumerate(['A/P','A/T','FMC']): lamp(side+label,u-46+i*23,282,label,17,18)
    knob(side+' test',u+53,286,'TEST',5)
    # NG warning row under the AFDS lights: BELOW G/S, TAKEOFF CONFIG and
    # CABIN ALTITUDE (red), SPEED BRAKE ARMED / DO NOT ARM, STAB OUT OF TRIM.
    row=[('below GS','BELOW\nG/S',AMBER),('takeoff config','TAKEOFF\nCONFIG',RED),
         ('cabin altitude','CABIN\nALTITUDE',RED),('speedbrake','SPEED BRAKE\nDO NOT ARM',AMBER),
         ('stab out of trim','STAB OUT\nOF TRIM',AMBER)]
    for i,(key,label,material) in enumerate(row):
        lamp(side+' '+key,u-60+i*30,332,label,28,15,material=material,size=3.2)
for side,u in [('Captain',125),('FO',1880)]:
    # Real MIP: no 'CLOCK' / registration / limitation captions here.
    gauge(side+' CLOCK',u,447,43,'clock'+side,title=False)
    knob(side+' display brightness',u if side=='Captain' else 1915,686,'PANEL',13)

# Standby instrument column, autobrake/flap indications, landing-gear handle.
gauge('YAW DAMPER',808,217,20,'yawDamper')
plate('Standby top placard',833,281,111,89)
screen('standby',832,416,61,66)
knob('Standby BARO',870,445,'',7,'baroStandby')
gauge('STANDBY RMI',833,526,40,title=False)
# Engine display control panel (NG): N1 SET and SPD REF over the FUEL FLOW
# RESET/RATE/USED switch and the MFD ENG / SYS / C/R buttons.
plate('Autobrake controls',968,275,128,112)
knob('N1 set',940,250,'N1 SET',10)
knob('Speed reference',997,250,'SPD REF',10)
# Outer selector positions (NG): N1 SET 2/1/AUTO/BOTH; SPD REF AUTO..SET.
ring_legends('N1 set',940,250,17,['2','1','AUTO','BOTH'],-80,80,3.2)
ring_legends('Speed reference',997,250,17,['AUTO','V1','VR','WT','VREF','80','SET'],-120,120,2.8)
toggle('Fuel flow',936,306,None,'USED','RESET','RATE')
text('Fuel flow title','FUEL FLOW',936,323,3.4)
text('MFD title','MFD',995,291,3.8)
for i,label in enumerate(['ENG','SYS','C/R']): button('MFD '+label,973+i*22,309,label,None,19,15,latching=False)
# AUTO BRAKE selector with DISARM above and ANTI SKID INOP below.
plate('Autobrake selector plate',1065,275,64,112)
knob('Autobrake',1065,284,'',13,'autobrakeSelector')
text('Autobrake legend','AUTO BRAKE',1065,252,4.2)
# Detents read round the knob, RTO lower left to MAX lower right.
for i,label in enumerate(['RTO','OFF','1','2','3','MAX']):
    a=math.radians(-125+250*i/5)
    text('autobrake '+label,label,1065+math.sin(a)*22,284-math.cos(a)*22,3.4)
lamp('Autobrake disarm',1065,236,'DISARM',33,14)
lamp('Anti skid inop',1065,316,'ANTI SKID\nINOP',36,14,size=3.4)
gauge('FLAPS',1136,262,26,'flaps',title=False)
text('FLAPS title','FLAPS',1136,302,4.4)
# LE FLAPS TRANSIT (amber) / EXT (green) under the flap position indicator.
lamp('LE flaps transit',1121,322,'LE FLAPS\nTRANSIT',27,14,size=3.0)
lamp('LE flaps ext',1151,322,'LE FLAPS\nEXT',27,14,material=DARK,status='leFlapsExt',size=3.0)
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
# GROUND PROXIMITY panel (F/O lower MIP): guarded FLAP / GEAR / TERR
# INHIBIT switches, INOP light and SYS TEST (visual only; GPWS not modelled).
plate('Ground proximity panel',1335,690,250,92)
text('GPWS title','GROUND PROXIMITY',1335,655,5)
lamp('GPWS inop',1240,688,'INOP',24,14,size=4)
button('GPWS sys test',1240,718,'SYS\nTEST',None,24,20,latching=False)
for i,label in enumerate(['FLAP','GEAR','TERR']):
    gu=1290+i*45
    toggle('GPWS '+label.lower()+' inhibit',gu,693,None,'NORM','INHIBIT')
    box('GPWS '+label.lower()+' guard',gu,693,16,30,RED,FACE+.016,.004,.0012)
    text('GPWS '+label.lower()+' title',label+' INHIBIT',gu,722,3.4)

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
