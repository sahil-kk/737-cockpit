"""Build 737-style dual control columns, wheels and rudder/toe-brake pedals
at full size in cockpit coordinates (runtime scale 1).

Run: blender --background --python scripts/blender/build_flight_controls.py

Frame: Blender X = captain side, Y = aft of the MIP lower edge, Z = height above
the flight-deck floor (glTF export: +Y up, -Z aft). Dimensions are from the
markuspilot homebuilder sheet (assets/references/centre-console/
737-homebuilder-measurements.pdf, "CONTROL YOKE / COLUMN / RUDDER PEDALS DATA"):
  yoke 345 mm wide at the top, 260 mm at the bottom, 195 mm tall, 32-36 mm grip;
  column 80 mm diameter, yoke axis 810 mm above the floor, 220 mm aft of the
  MIP at 630 mm and 260 mm at the floor; columns 1020 mm apart;
  rudder pedals 150 x 230 mm, bottom 135 mm above the rudder floor, which is
  70 mm above the flight-deck floor.
Recreational measurements (~10 mm), not Boeing drawings. No flight dynamics.
"""
from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)

COLUMN_SPACING = 1.02
YOKE_AXIS_HEIGHT = .81
RUDDER_FLOOR = .07
# Column pitch pivot, below the flight-deck floor (by eye; the real linkage is under the floor).
COLUMN_PIVOT_DEPTH = -.05


def material(name, color, metallic=0, roughness=.65):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat


GRAPHITE = material('Wheel and pedal graphite', (.052, .059, .063), .12)
GRIP = material('Rubber hand grips', (.022, .026, .028), 0, .88)
METAL = material('Satin alloy', (.27, .29, .29), .65, .38)
SHROUD = material('Column shroud grey', (.16, .17, .175), .1, .6)
BLACK = material('Switch caps', (.015, .019, .021), .04)
WHITE = material('Switch lettering', (.73, .74, .70))
CLIPBOARD = material('Checklist clipboard', (.36, .37, .36), .35, .45)
PAPER = material('Checklist card', (.80, .80, .74), 0, .9)


def root(name, position, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    if parent:
        obj.parent = parent
    return obj


def box(name, size, position, mat, parent, radius=.002, tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.x = tilt
    obj.parent = parent
    obj.data.materials.append(mat)
    if radius:
        bevel = obj.modifiers.new('Rounded edges', 'BEVEL')
        bevel.width = min(radius, min(size) * .4)
        bevel.segments = 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def rod(name, start, end, radius, mat, parent, top_radius=None):
    a, b = Vector(start), Vector(end)
    mid = (a + b) / 2
    if top_radius is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=radius, depth=(b-a).length, location=mid)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=radius, radius2=top_radius, depth=(b-a).length, location=mid)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (b-a).to_track_quat('Z', 'Y').to_euler()
    obj.parent = parent
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new('Soft rim', 'BEVEL')
    bevel.width = radius * .2
    bevel.segments = 2
    obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def tube(name, points, radius, mat, parent, closed=False):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 24
    curve.bevel_depth = radius
    curve.bevel_resolution = 5
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    spline.use_cyclic_u = closed
    for point, position in zip(spline.bezier_points, points):
        point.co = position
        point.handle_left_type = 'AUTO'
        point.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    curve.materials.append(mat)
    return obj


# Column line through 260 mm aft at the floor and 220 mm aft at 630 mm height.
def column_aft(height):
    return .26 - .04 * height / .63


for seat, x in [('Captain', COLUMN_SPACING / 2), ('FirstOfficer', -COLUMN_SPACING / 2)]:
    station = root(seat + '_flight_controls', (x, 0, 0))
    top = YOKE_AXIS_HEIGHT - .03
    box(seat + '_column_boot', (.15, .16, .045), (0, column_aft(0), .0225), GRAPHITE, station, .015)
    moving = [
        rod(seat + '_column_shroud', (0, column_aft(.04), .04), (0, column_aft(.42), .42), .046, SHROUD, station, .041),
        rod(seat + '_control_column', (0, column_aft(.40), .40), (0, column_aft(top), top), .040, METAL, station, .034),
        rod(seat + '_column_collar', (0, column_aft(.41), .41), (0, column_aft(.44), .44), .048, GRAPHITE, station),
    ]

    wheel = root(seat + '_wheel_roll_pivot', (0, column_aft(YOKE_AXIS_HEIGHT) + .025, YOKE_AXIS_HEIGHT), station)
    wheel['controlId'] = 'yoke' + seat
    # Hub on the column head; grips form the 737 "ram's horn" outline:
    # 345 mm across the horns, 260 mm across the lower bar, 195 mm tall.
    box(seat + '_hub', (.105, .055, .085), (0, -.012, 0), GRAPHITE, wheel, .018)
    r = .017
    tube(seat + '_rim', [(-.172 + r, 0, .105), (-.162, 0, .060), (-.140, 0, -.010),
                         (-.130 + r, 0, -.073), (-.060, 0, -.085), (0, 0, -.087),
                         (.060, 0, -.085), (.130 - r, 0, -.073), (.140, 0, -.010),
                         (.162, 0, .060), (.172 - r, 0, .105)], r, GRIP, wheel)
    # Pilot's left hand is +X (pilot faces forward, -Y); trim switches go outboard.
    for sign, hand in [(1, 'left'), (-1, 'right')]:
        tube(seat + '_' + hand + '_spoke', [(sign * .045, 0, .010), (sign * .095, .004, .030), (sign * .150, 0, .070)],
             .013, GRAPHITE, wheel)
        box(seat + '_' + hand + '_thumb_rest', (.045, .030, .026),
            (sign * .150, .006, .098), GRAPHITE, wheel, .009)
        box(seat + '_' + hand + '_trim_switch', (.020, .012, .016),
            (sign * .150, .024, .108), BLACK, wheel, .003)
        box(seat + '_' + hand + '_switch_mark', (.008, .001, .003),
            (sign * .150, .0305, .110), WHITE, wheel, .0005)
    # Checklist clipboard over the hub (95 mm top, 65 mm bottom, 195 mm long).
    box(seat + '_clipboard', (.085, .006, .150), (0, .024, -.005), CLIPBOARD, wheel, .004)
    box(seat + '_checklist', (.070, .001, .118), (0, .0275, -.010), PAPER, wheel, 0)
    box(seat + '_clipboard_clip', (.050, .010, .014), (0, .028, .066), METAL, wheel, .003)

    # The whole column fore/aft-tilts about a pivot under the floor (the boot
    # stays put); the runtime rotates this node for pitch input.
    pitch = root(seat + '_column_pitch_pivot', (0, column_aft(0), COLUMN_PIVOT_DEPTH), station)
    bpy.context.view_layer.update()
    for obj in moving + [wheel]:
        world = obj.matrix_world.copy()
        obj.parent = pitch
        obj.matrix_world = world

    # Rudder floor and two pedal pairs under the MIP, hanging from above.
    pedal_aft = -.17
    box(seat + '_pedal_track', (.42, .30, .012), (0, pedal_aft, RUDDER_FLOOR - .006), GRAPHITE, station, .004)
    hinge = RUDDER_FLOOR + .135
    for side, offset in [('left', .14), ('right', -.14)]:
        pedal = root(seat + '_' + side + '_rudder_pivot', (offset, pedal_aft, hinge), station)
        pedal['controlId'] = 'rudder' + seat + side.title()
        rod(seat + '_' + side + '_pedal_arm', (0, -.075, .27), (0, -.005, .02), .011, METAL, pedal)
        lean = -.42
        box(seat + '_' + side + '_pedal_lower', (.150, .014, .150),
            (0, .030, .068), METAL, pedal, .010, lean)
        brake = root(seat + '_' + side + '_toe_brake_pivot', (0, .062, .140), pedal)
        brake['controlId'] = 'brake' + seat + side.title()
        box(seat + '_' + side + '_brake_plate', (.150, .016, .085),
            (0, .016, .040), METAL, brake, .010, lean)
        for stripe in range(4):
            box(seat + '_' + side + '_brake_grip_' + str(stripe), (.120, .003, .006),
                (0, .026 + stripe * .007, .018 + stripe * .016), GRIP, brake, .001, lean)
        rod(seat + '_' + side + '_hinge', (-.075, 0, 0), (.075, 0, 0), .006, BLACK, brake)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'assets/blender/flight-controls.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/flight-controls.glb'),
                          export_format='GLB', use_selection=True, export_apply=True,
                          export_extras=True)
