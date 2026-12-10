"""Build the 737-800 center overhead panel with accurate components.

This script creates:
- Toggle switches with white tips and black bezels
- Rotary knobs with pointers and detents
- Push buttons with guards
- Annunciators with proper colors
- Panel base with section dividers
- Labels for all controls

Usage:
    blender --background --python scripts/blender/build_overhead_panel.py
"""
from pathlib import Path
import bpy
import math
import runpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
ASSET_DIR = root / "assets" / "blender"
PUBLIC_DIR = root / "public" / "models"
ASSET_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
build_toggle = runpy.run_path(str(root / 'scripts/blender/toggle_geometry.py'))['build_toggle']


def mat(name, color, metallic=0.0, roughness=0.6, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1.0)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


# Materials
PANEL_MAT = mat("MAT_PANEL", (0.08, 0.085, 0.09), 0.1, 0.7)
BEZEL_MAT = mat("MAT_BEZEL", (0.01, 0.012, 0.015), 0.3, 0.3)
LEVER_MAT = mat("MAT_LEVER", (0.92, 0.92, 0.90), 0.0, 0.5)
KNOB_MAT = mat("MAT_KNOB", (0.85, 0.85, 0.83), 0.0, 0.4)
GUARD_MAT = mat("MAT_GUARD", (0.75, 0.05, 0.05), 0.2, 0.4)
WHITE_MAT = mat("MAT_WHITE", (0.95, 0.95, 0.93), 0.0, 0.5)
LABEL_MAT = mat("MAT_LABEL", (0.9, 0.9, 0.88), 0.0, 0.7)
GREEN_MAT = mat("MAT_GREEN", (0.0, 0.85, 0.1), 0.0, 0.4, (0.0, 1.0, 0.15), 1.2)
AMBER_MAT = mat("MAT_AMBER", (0.9, 0.5, 0.0), 0.0, 0.4, (1.0, 0.6, 0.0), 1.2)
RED_MAT = mat("MAT_RED", (0.9, 0.05, 0.05), 0.0, 0.4, (1.0, 0.1, 0.1), 1.2)
BLUE_MAT = mat("MAT_BLUE", (0.0, 0.4, 0.9), 0.0, 0.4, (0.1, 0.5, 1.0), 1.2)
BLACK_MAT = mat("MAT_BLACK", (0.02, 0.02, 0.025), 0.2, 0.5)


def cube(name, dims, loc=(0, 0, 0), m=PANEL_MAT, bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.name = name
    o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if m:
        o.data.materials.append(m)
    if bevel > 0:
        bm = o.modifiers.new("Bevel", "BEVEL")
        bm.width = bevel
        bm.segments = 2
    if parent:
        o.parent = parent
    return o


def cyl(name, radius, depth, loc=(0, 0, 0), m=KNOB_MAT, parent=None, vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    o = bpy.context.object
    o.name = name
    o.rotation_euler.x = math.pi / 2
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if m:
        o.data.materials.append(m)
    if parent:
        o.parent = parent
    return o


def txt(name, body, loc, size=0.012, m=LABEL_MAT, parent=None):
    curve = bpy.data.curves.new(name + "_C", "FONT")
    curve.body = body
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.size = size
    curve.extrude = 0.0002
    curve.resolution_u = 2
    o = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler.x = math.pi / 2
    o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o.select_set(False)
    if parent:
        o.parent = parent
    return o


def toggle_switch(name, loc, parent=None, positions=2):
    """Create a toggle switch with white tip and black bezel."""
    root = bpy.data.objects.new("CTRL_" + name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    if parent:
        root.parent = parent

    mount = bpy.data.objects.new(name + '_MOUNT', None)
    bpy.context.collection.objects.link(mount)
    mount.parent = root
    mount.location.y = -.0126
    moving = bpy.data.objects.new('MOVING_' + name, None)
    bpy.context.collection.objects.link(moving)
    moving.parent = root
    moving.location.y = -.0176
    moving.rotation_euler.x = math.radians(22)
    build_toggle(name, mount, moving)

    root["controlType"] = "toggle"
    root["positions"] = positions
    root["controlId"] = name
    return root


def rotary_knob(name, loc, parent=None, positions=3, radius=0.012):
    """Create a rotary knob with pointer and detents."""
    root = bpy.data.objects.new("CTRL_" + name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    if parent:
        root.parent = parent

    # Knob body
    cyl(name + "_BODY", radius, 0.015, (0, -0.008, 0), KNOB_MAT, root)
    # Pointer
    cube(name + "_POINTER", (0.002, 0.002, radius * 0.8), (0, -0.016, 0), WHITE_MAT, 0, root)

    root["controlType"] = "rotary"
    root["positions"] = positions
    root["controlId"] = name
    return root


def push_button(name, loc, parent=None, guarded=False):
    """Create a push button with optional guard."""
    root = bpy.data.objects.new("CTRL_" + name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    if parent:
        root.parent = parent

    # Bezel
    cube(name + "_BEZEL", (0.014, 0.006, 0.014), (0, -0.003, 0), BEZEL_MAT, 0.001, root)
    # Button cap
    cube(name + "_CAP", (0.010, 0.008, 0.010), (0, -0.006, 0), WHITE_MAT, 0.001, root)

    if guarded:
        # Guard
        cube(name + "_GUARD", (0.016, 0.004, 0.020), (0, -0.002, 0.008), GUARD_MAT, 0.001, root)
        root["guarded"] = True

    root["controlType"] = "push"
    root["positions"] = 2
    root["controlId"] = name
    return root


def annunciator(name, loc, parent=None, color="green"):
    """Create an annunciator light."""
    color_map = {"green": GREEN_MAT, "amber": AMBER_MAT, "red": RED_MAT, "blue": BLUE_MAT}
    m = color_map.get(color, GREEN_MAT)

    root = bpy.data.objects.new("ANN_" + name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    if parent:
        root.parent = parent

    # Housing
    cube(name + "_HOUSING", (0.012, 0.004, 0.008), (0, -0.002, 0), BEZEL_MAT, 0.001, root)
    # Lens
    cube(name + "_LENS", (0.010, 0.002, 0.006), (0, -0.004, 0), m, 0.001, root)

    root["controlType"] = "annunciator"
    root["color"] = color
    return root


def label(name, body, loc, parent=None, size=0.010):
    return txt(name, body, loc, size, LABEL_MAT, parent)


# ============================================================
# PANEL ASSEMBLY
# ============================================================

# Panel base (737-800 center overhead: ~1200mm x 600mm)
panel = bpy.data.objects.new("PANEL_OVERHEAD", None)
bpy.context.collection.objects.link(panel)

# Main plate
cube("PLATE", (1.20, 0.025, 0.60), (0, 0, 0), PANEL_MAT, 0.005, panel)

# Section dividers (thin white lines)
for x in [-0.40, -0.20, 0.0, 0.20, 0.40]:
    cube("DIVIDER", (0.001, 0.026, 0.58), (x, 0, 0), LABEL_MAT, 0, panel)

# ============================================================
# SECTION 1: IRS Mode Selectors (Top Left)
# ============================================================
section1 = bpy.data.objects.new("SECTION_IRS", None)
bpy.context.collection.objects.link(section1)
section1.parent = panel
section1.location = (-0.50, 0, 0.20)

label("IRS_LABEL", "IRS", (-0.05, -0.015, 0.04), section1, 0.012)
rotary_knob("IRS_L", (-0.08, 0, 0), section1, positions=3)
label("IRS_L_LABEL", "L", (-0.08, -0.015, -0.02), section1, 0.008)
rotary_knob("IRS_R", (0.02, 0, 0), section1, positions=3)
label("IRS_R_LABEL", "R", (0.02, -0.015, -0.02), section1, 0.008)

# ============================================================
# SECTION 2: Yaw Damper
# ============================================================
section2 = bpy.data.objects.new("SECTION_YAW", None)
bpy.context.collection.objects.link(section2)
section2.parent = panel
section2.location = (-0.50, 0, 0.10)

label("YAW_LABEL", "YAW DAMPER", (-0.03, -0.015, 0.03), section2, 0.010)
toggle_switch("YAW_DAMPER", (-0.03, 0, 0), section2, positions=2)
label("YAW_OFF", "OFF", (-0.03, -0.015, -0.01), section2, 0.008)
label("YAW_ON", "ON", (-0.03, -0.015, -0.03), section2, 0.008)

# ============================================================
# SECTION 3: Navigation Selectors
# ============================================================
section3 = bpy.data.objects.new("SECTION_NAV", None)
bpy.context.collection.objects.link(section3)
section3.parent = panel
section3.location = (-0.50, 0, 0.0)

label("NAV_LABEL", "NAVIGATION", (-0.05, -0.015, 0.05), section3, 0.010)
toggle_switch("VHF_NAV", (-0.08, 0, 0.02), section3, positions=3)
label("VHF_L", "BOTH ON 1", (-0.08, -0.015, 0.0), section3, 0.006)
label("VHF_N", "NORMAL", (-0.08, -0.015, -0.01), section3, 0.006)
label("VHF_R", "BOTH ON 2", (-0.08, -0.015, -0.02), section3, 0.006)

toggle_switch("IRS_NAV", (-0.02, 0, 0.02), section3, positions=3)
label("IRS_L", "BOTH ON L", (-0.02, -0.015, 0.0), section3, 0.006)
label("IRS_N", "NORMAL", (-0.02, -0.015, -0.01), section3, 0.006)
label("IRS_R", "BOTH ON R", (-0.02, -0.015, -0.02), section3, 0.006)

toggle_switch("FMC", (0.04, 0, 0.02), section3, positions=3)
label("FMC_L", "BOTH ON L", (0.04, -0.015, 0.0), section3, 0.006)
label("FMC_N", "NORMAL", (0.04, -0.015, -0.01), section3, 0.006)
label("FMC_R", "BOTH ON R", (0.04, -0.015, -0.02), section3, 0.006)

# ============================================================
# SECTION 4: Crossfeed
# ============================================================
section4 = bpy.data.objects.new("SECTION_XFEED", None)
bpy.context.collection.objects.link(section4)
section4.parent = panel
section4.location = (-0.50, 0, -0.10)

label("XFEED_LABEL", "CROSS FEED", (-0.03, -0.015, 0.03), section4, 0.010)
rotary_knob("CROSSFEED", (-0.03, 0, 0), section4, positions=3)
label("XFEED_OFF", "OFF", (-0.03, -0.015, -0.01), section4, 0.008)
label("XFEED_AUTO", "AUTO", (-0.03, -0.015, -0.02), section4, 0.008)
label("XFEED_OPEN", "OPEN", (-0.03, -0.015, -0.03), section4, 0.008)

# ============================================================
# SECTION 5: Fuel Pumps
# ============================================================
section5 = bpy.data.objects.new("SECTION_FUEL", None)
bpy.context.collection.objects.link(section5)
section5.parent = panel
section5.location = (-0.50, 0, -0.20)

label("FUEL_LABEL", "FUEL PUMPS", (-0.05, -0.015, 0.04), section5, 0.010)
toggle_switch("FUEL_L_FWD", (-0.10, 0, 0.0), section5, positions=2)
label("FUEL_L_FWD_L", "L FWD", (-0.10, -0.015, -0.02), section5, 0.008)
toggle_switch("FUEL_L_AFT", (-0.06, 0, 0.0), section5, positions=2)
label("FUEL_L_AFT_L", "L AFT", (-0.06, -0.015, -0.02), section5, 0.008)
toggle_switch("FUEL_R_FWD", (0.02, 0, 0.0), section5, positions=2)
label("FUEL_R_FWD_L", "R FWD", (0.02, -0.015, -0.02), section5, 0.008)
toggle_switch("FUEL_R_AFT", (0.06, 0, 0.0), section5, positions=2)
label("FUEL_R_AFT_L", "R AFT", (0.06, -0.015, -0.02), section5, 0.008)

# ============================================================
# SECTION 6: Landing/Taxi/APU Lights
# ============================================================
section6 = bpy.data.objects.new("SECTION_LIGHTS", None)
bpy.context.collection.objects.link(section6)
section6.parent = panel
section6.location = (-0.50, 0, -0.30)

label("LIGHTS_LABEL", "LANDING / TAXI / APU", (-0.05, -0.015, 0.04), section6, 0.008)
toggle_switch("LAND_L", (-0.10, 0, 0.0), section6, positions=2)
label("LAND_L_L", "LANDING L", (-0.10, -0.015, -0.02), section6, 0.006)
toggle_switch("LAND_R", (-0.06, 0, 0.0), section6, positions=2)
label("LAND_R_L", "LANDING R", (-0.06, -0.015, -0.02), section6, 0.006)
toggle_switch("TAXI", (-0.02, 0, 0.0), section6, positions=2)
label("TAXI_L", "TAXI", (-0.02, -0.015, -0.02), section6, 0.006)
toggle_switch("APU_LIGHT", (0.02, 0, 0.0), section6, positions=2)
label("APU_LIGHT_L", "APU", (0.02, -0.015, -0.02), section6, 0.006)

# ============================================================
# SECTION 7: Engine Start
# ============================================================
section7 = bpy.data.objects.new("SECTION_START", None)
bpy.context.collection.objects.link(section7)
section7.parent = panel
section7.location = (-0.30, 0, 0.20)

label("START_LABEL", "ENGINE START", (-0.03, -0.015, 0.05), section7, 0.010)
rotary_knob("ENG_START", (-0.03, 0, 0.02), section7, positions=4, radius=0.015)
label("START_GRD", "GRD", (-0.03, -0.015, 0.0), section7, 0.008)
label("START_OFF", "OFF", (-0.03, -0.015, -0.01), section7, 0.008)
label("START_CONT", "CONT", (-0.03, -0.015, -0.02), section7, 0.008)
label("START_FLT", "FLT", (-0.03, -0.015, -0.03), section7, 0.008)

# ============================================================
# SECTION 8: Electrical
# ============================================================
section8 = bpy.data.objects.new("SECTION_ELEC", None)
bpy.context.collection.objects.link(section8)
section8.parent = panel
section8.location = (-0.30, 0, 0.05)

label("ELEC_LABEL", "ELECTRICAL", (-0.05, -0.015, 0.05), section8, 0.010)
toggle_switch("BATTERY", (-0.10, 0, 0.02), section8, positions=2)
label("BATTERY_L", "BATTERY", (-0.10, -0.015, 0.0), section8, 0.008)
toggle_switch("APU_GEN", (-0.06, 0, 0.02), section8, positions=2)
label("APU_GEN_L", "APU GEN", (-0.06, -0.015, 0.0), section8, 0.008)
toggle_switch("GEN1", (-0.02, 0, 0.02), section8, positions=2)
label("GEN1_L", "GEN 1", (-0.02, -0.015, 0.0), section8, 0.008)
toggle_switch("GEN2", (0.02, 0, 0.02), section8, positions=2)
label("GEN2_L", "GEN 2", (0.02, -0.015, 0.0), section8, 0.008)
toggle_switch("BUS_XFER", (0.06, 0, 0.02), section8, positions=2)
label("BUS_XFER_L", "BUS TRANSFER", (0.06, -0.015, 0.0), section8, 0.008)

# ============================================================
# SECTION 9: Hydraulics
# ============================================================
section9 = bpy.data.objects.new("SECTION_HYD", None)
bpy.context.collection.objects.link(section9)
section9.parent = panel
section9.location = (-0.30, 0, -0.10)

label("HYD_LABEL", "HYDRAULICS", (-0.05, -0.015, 0.04), section9, 0.010)
toggle_switch("HYD_ELEC1", (-0.10, 0, 0.0), section9, positions=2)
label("HYD_ELEC1_L", "ELEC 1", (-0.10, -0.015, -0.02), section9, 0.008)
toggle_switch("HYD_ELEC2", (-0.06, 0, 0.0), section9, positions=2)
label("HYD_ELEC2_L", "ELEC 2", (-0.06, -0.015, -0.02), section9, 0.008)
toggle_switch("HYD_ENG1", (-0.02, 0, 0.0), section9, positions=2)
label("HYD_ENG1_L", "ENG 1", (-0.02, -0.015, -0.02), section9, 0.008)
toggle_switch("HYD_ENG2", (0.02, 0, 0.0), section9, positions=2)
label("HYD_ENG2_L", "ENG 2", (0.02, -0.015, -0.02), section9, 0.008)

# ============================================================
# SECTION 10: Bleed Air
# ============================================================
section10 = bpy.data.objects.new("SECTION_BLEED", None)
bpy.context.collection.objects.link(section10)
section10.parent = panel
section10.location = (-0.30, 0, -0.25)

label("BLEED_LABEL", "BLEED AIR", (-0.05, -0.015, 0.04), section10, 0.010)
toggle_switch("APU_BLEED", (-0.10, 0, 0.0), section10, positions=2)
label("APU_BLEED_L", "APU BLEED", (-0.10, -0.015, -0.02), section10, 0.008)
toggle_switch("ISOL_VALVE", (-0.06, 0, 0.0), section10, positions=3)
label("ISOL_VALVE_L", "ISOLATION VALVE", (-0.06, -0.015, -0.02), section10, 0.006)
toggle_switch("PACK_L", (-0.02, 0, 0.0), section10, positions=3)
label("PACK_L_L", "PACK L", (-0.02, -0.015, -0.02), section10, 0.008)
toggle_switch("PACK_R", (0.02, 0, 0.0), section10, positions=3)
label("PACK_R_L", "PACK R", (0.02, -0.015, -0.02), section10, 0.008)

# ============================================================
# SECTION 11: Air Conditioning
# ============================================================
section11 = bpy.data.objects.new("SECTION_AC", None)
bpy.context.collection.objects.link(section11)
section11.parent = panel
section11.location = (-0.10, 0, 0.20)

label("AC_LABEL", "AIR CONDITIONING", (-0.03, -0.015, 0.05), section11, 0.008)
toggle_switch("TRIM_AIR", (-0.06, 0, 0.02), section11, positions=2)
label("TRIM_AIR_L", "TRIM AIR", (-0.06, -0.015, 0.0), section11, 0.008)
toggle_switch("RECIRC_L", (-0.02, 0, 0.02), section11, positions=2)
label("RECIRC_L_L", "RECIRC FAN L", (-0.02, -0.015, 0.0), section11, 0.006)
toggle_switch("RECIRC_R", (0.02, 0, 0.02), section11, positions=2)
label("RECIRC_R_L", "RECIRC FAN R", (0.02, -0.015, 0.0), section11, 0.006)

# ============================================================
# SECTION 12: Pressurization
# ============================================================
section12 = bpy.data.objects.new("SECTION_PRESS", None)
bpy.context.collection.objects.link(section12)
section12.parent = panel
section12.location = (-0.10, 0, 0.05)

label("PRESS_LABEL", "PRESSURIZATION", (-0.03, -0.015, 0.05), section12, 0.008)
rotary_knob("FLT_ALT", (-0.06, 0, 0.02), section12, positions=10, radius=0.010)
label("FLT_ALT_L", "FLT ALT", (-0.06, -0.015, 0.0), section12, 0.008)
rotary_knob("LAND_ALT", (-0.02, 0, 0.02), section12, positions=10, radius=0.010)
label("LAND_ALT_L", "LAND ALT", (-0.02, -0.015, 0.0), section12, 0.008)
toggle_switch("OUTFLOW", (0.02, 0, 0.02), section12, positions=3)
label("OUTFLOW_L", "OUTFLOW VALVE", (0.02, -0.015, 0.0), section12, 0.006)

# ============================================================
# SECTION 13: Anti-Ice
# ============================================================
section13 = bpy.data.objects.new("SECTION_AICE", None)
bpy.context.collection.objects.link(section13)
section13.parent = panel
section13.location = (-0.10, 0, -0.10)

label("AICE_LABEL", "ANTI-ICE", (-0.03, -0.015, 0.04), section13, 0.010)
toggle_switch("WING_AICE", (-0.06, 0, 0.0), section13, positions=2)
label("WING_AICE_L", "WING ANTI-ICE", (-0.06, -0.015, -0.02), section13, 0.006)
toggle_switch("ENG1_AICE", (-0.02, 0, 0.0), section13, positions=2)
label("ENG1_AICE_L", "ENG 1 ANTI-ICE", (-0.02, -0.015, -0.02), section13, 0.006)
toggle_switch("ENG2_AICE", (0.02, 0, 0.0), section13, positions=2)
label("ENG2_AICE_L", "ENG 2 ANTI-ICE", (0.02, -0.015, -0.02), section13, 0.006)

# ============================================================
# SECTION 14: Window Heat
# ============================================================
section14 = bpy.data.objects.new("SECTION_WIN", None)
bpy.context.collection.objects.link(section14)
section14.parent = panel
section14.location = (-0.10, 0, -0.25)

label("WIN_LABEL", "WINDOW HEAT", (-0.03, -0.015, 0.04), section14, 0.010)
toggle_switch("SIDE_L", (-0.08, 0, 0.0), section14, positions=2)
label("SIDE_L_L", "SIDE L", (-0.08, -0.015, -0.02), section14, 0.008)
toggle_switch("FWD_L", (-0.04, 0, 0.0), section14, positions=2)
label("FWD_L_L", "FWD L", (-0.04, -0.015, -0.02), section14, 0.008)
toggle_switch("FWD_R", (0.0, 0, 0.0), section14, positions=2)
label("FWD_R_L", "FWD R", (0.0, -0.015, -0.02), section14, 0.008)
toggle_switch("SIDE_R", (0.04, 0, 0.0), section14, positions=2)
label("SIDE_R_L", "SIDE R", (0.04, -0.015, -0.02), section14, 0.008)
push_button("OVHT_TEST", (0.08, 0, 0.0), section14)
label("OVHT_TEST_L", "OVHT TEST", (0.08, -0.015, -0.02), section14, 0.006)

# ============================================================
# SECTION 15: Fire Protection
# ============================================================
section15 = bpy.data.objects.new("SECTION_FIRE", None)
bpy.context.collection.objects.link(section15)
section15.parent = panel
section15.location = (0.10, 0, 0.20)

label("FIRE_LABEL", "FIRE PROTECTION", (-0.03, -0.015, 0.05), section15, 0.010)
push_button("FIRE_ENG1", (-0.06, 0, 0.02), section15, guarded=True)
label("FIRE_ENG1_L", "FIRE ENG 1", (-0.06, -0.015, 0.0), section15, 0.008)
push_button("FIRE_ENG2", (-0.02, 0, 0.02), section15, guarded=True)
label("FIRE_ENG2_L", "FIRE ENG 2", (-0.02, -0.015, 0.0), section15, 0.008)
push_button("FIRE_APU", (0.02, 0, 0.02), section15, guarded=True)
label("FIRE_APU_L", "FIRE APU", (0.02, -0.015, 0.0), section15, 0.008)
push_button("FIRE_TEST", (0.06, 0, 0.02), section15)
label("FIRE_TEST_L", "FIRE TEST", (0.06, -0.015, 0.0), section15, 0.008)

# ============================================================
# SECTION 16: Oxygen
# ============================================================
section16 = bpy.data.objects.new("SECTION_OXY", None)
bpy.context.collection.objects.link(section16)
section16.parent = panel
section16.location = (0.10, 0, 0.05)

label("OXY_LABEL", "OXYGEN", (-0.03, -0.015, 0.04), section16, 0.010)
toggle_switch("CREW_OXY", (-0.04, 0, 0.0), section16, positions=2)
label("CREW_OXY_L", "CREW", (-0.04, -0.015, -0.02), section16, 0.008)
toggle_switch("PAX_OXY", (0.0, 0, 0.0), section16, positions=2)
label("PAX_OXY_L", "PASSENGER", (0.0, -0.015, -0.02), section16, 0.008)

# ============================================================
# SECTION 17: Equipment Cooling
# ============================================================
section17 = bpy.data.objects.new("SECTION_EQUIP", None)
bpy.context.collection.objects.link(section17)
section17.parent = panel
section17.location = (0.10, 0, -0.10)

label("EQUIP_LABEL", "EQUIP COOLING", (-0.03, -0.015, 0.04), section17, 0.008)
toggle_switch("SUPPLY", (-0.04, 0, 0.0), section17, positions=3)
label("SUPPLY_L", "SUPPLY", (-0.04, -0.015, -0.02), section17, 0.008)
toggle_switch("EXHAUST", (0.0, 0, 0.0), section17, positions=3)
label("EXHAUST_L", "EXHAUST", (0.0, -0.015, -0.02), section17, 0.008)

# ============================================================
# SECTION 18: Emer Exit Lights
# ============================================================
section18 = bpy.data.objects.new("SECTION_EMER", None)
bpy.context.collection.objects.link(section18)
section18.parent = panel
section18.location = (0.10, 0, -0.25)

label("EMER_LABEL", "EMER EXIT LIGHTS", (-0.03, -0.015, 0.04), section18, 0.008)
toggle_switch("EMER_EXIT", (-0.03, 0, 0.0), section18, positions=3)
label("EMER_OFF", "OFF", (-0.03, -0.015, -0.01), section18, 0.008)
label("EMER_ARMED", "ARMED", (-0.03, -0.015, -0.02), section18, 0.008)
label("EMER_ON", "ON", (-0.03, -0.015, -0.03), section18, 0.008)

# ============================================================
# SECTION 19: No Smoking / Fasten Belts
# ============================================================
section19 = bpy.data.objects.new("SECTION_SEAT", None)
bpy.context.collection.objects.link(section19)
section19.parent = panel
section19.location = (0.30, 0, 0.20)

label("SEAT_LABEL", "NO SMOKING / FASTEN BELTS", (-0.05, -0.015, 0.05), section19, 0.008)
toggle_switch("NO_SMOKING", (-0.06, 0, 0.02), section19, positions=3)
label("NO_SMOKING_L", "NO SMOKING", (-0.06, -0.015, 0.0), section19, 0.006)
toggle_switch("FASTEN_BELTS", (-0.02, 0, 0.02), section19, positions=3)
label("FASTEN_BELTS_L", "FASTEN BELTS", (-0.02, -0.015, 0.0), section19, 0.006)

# ============================================================
# SECTION 20: Exterior Lights
# ============================================================
section20 = bpy.data.objects.new("SECTION_EXT", None)
bpy.context.collection.objects.link(section20)
section20.parent = panel
section20.location = (0.30, 0, 0.05)

label("EXT_LABEL", "EXTERIOR LIGHTS", (-0.05, -0.015, 0.05), section20, 0.008)
toggle_switch("LOGO", (-0.10, 0, 0.02), section20, positions=2)
label("LOGO_L", "LOGO", (-0.10, -0.015, 0.0), section20, 0.008)
toggle_switch("POSITION", (-0.06, 0, 0.02), section20, positions=3)
label("POSITION_L", "POSITION", (-0.06, -0.015, 0.0), section20, 0.006)
toggle_switch("ANTI_COLL", (-0.02, 0, 0.02), section20, positions=2)
label("ANTI_COLL_L", "ANTI-COLLISION", (-0.02, -0.015, 0.0), section20, 0.006)
toggle_switch("WING", (0.02, 0, 0.02), section20, positions=2)
label("WING_L", "WING", (0.02, -0.015, 0.0), section20, 0.008)
toggle_switch("WHEEL_WELL", (0.06, 0, 0.02), section20, positions=2)
label("WHEEL_WELL_L", "WHEEL WELL", (0.06, -0.015, 0.0), section20, 0.008)

# ============================================================
# SECTION 21: Trim Air
# ============================================================
section21 = bpy.data.objects.new("SECTION_TRIM", None)
bpy.context.collection.objects.link(section21)
section21.parent = panel
section21.location = (0.30, 0, -0.10)

label("TRIM_LABEL", "TRIM AIR", (-0.03, -0.015, 0.04), section21, 0.010)
toggle_switch("TRIM_AIR", (-0.03, 0, 0.0), section21, positions=2)
label("TRIM_OFF", "OFF", (-0.03, -0.015, -0.01), section21, 0.008)
label("TRIM_ON", "ON", (-0.03, -0.015, -0.02), section21, 0.008)

# ============================================================
# SECTION 22: Dome White
# ============================================================
section22 = bpy.data.objects.new("SECTION_DOME", None)
bpy.context.collection.objects.link(section22)
section22.parent = panel
section22.location = (0.30, 0, -0.25)

label("DOME_LABEL", "DOME WHITE", (-0.03, -0.015, 0.04), section22, 0.010)
rotary_knob("DOME_WHITE", (-0.03, 0, 0.0), section22, positions=3)
label("DOME_BRIGHT", "BRIGHT", (-0.03, -0.015, -0.01), section22, 0.008)
label("DOME_OFF", "OFF", (-0.03, -0.015, -0.02), section22, 0.008)
label("DOME_DIM", "DIM", (-0.03, -0.015, -0.03), section22, 0.008)

# ============================================================
# SECTION 23: Panel Brightness
# ============================================================
section23 = bpy.data.objects.new("SECTION_BRIGHT", None)
bpy.context.collection.objects.link(section23)
section23.parent = panel
section23.location = (0.50, 0, 0.20)

label("BRIGHT_LABEL", "PANEL BRIGHTNESS", (-0.03, -0.015, 0.04), section23, 0.008)
rotary_knob("PANEL_BRIGHT", (-0.03, 0, 0.0), section23, positions=3)
label("BRIGHT_BRIGHT", "BRIGHT", (-0.03, -0.015, -0.01), section23, 0.008)
label("BRIGHT_OFF", "OFF", (-0.03, -0.015, -0.02), section23, 0.008)
label("BRIGHT_DIM", "DIM", (-0.03, -0.015, -0.03), section23, 0.008)

# ============================================================
# EXPORT
# ============================================================

bpy.ops.wm.save_as_mainfile(filepath=str(ASSET_DIR / "overhead-panel.blend"))
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=str(PUBLIC_DIR / "overhead-panel.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_extras=True,
)
print("Wrote overhead-panel.blend and overhead-panel.glb")
print(f"Total objects: {len(bpy.data.objects)}")
