"""Black annunciator glass with backlit legends, not an illuminated fill."""
from pathlib import Path
import bpy

AMBER_FACE = (.006, .008, .010)
AMBER_LEGEND = (.95, .30, .003)
AMBER_BORDER = (.62, .13, .002)


def bold_legend_font():
    # Fonts are converted to mesh; no font file is distributed in the GLB.
    for path in ('/System/Library/Fonts/Supplemental/Arial Narrow Bold.ttf',
                 '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf'):
        if Path(path).exists():
            return bpy.data.fonts.load(path)
    return bpy.data.fonts.get('Bfont')


def outline(name, width, height, x, y, z, mat, box):
    inset, stroke = .00023, .00024
    parts = []
    for index, dz in enumerate((-height/2+inset, height/2-inset)):
        parts.append(box(name+'_'+str(index), (width-2*inset, .00015, stroke),
                         (x,y,z+dz), mat, 0))
    for index, dx in enumerate((-width/2+inset, width/2-inset), start=2):
        parts.append(box(name+'_'+str(index), (stroke, .00015, height-2*inset),
                         (x+dx,y,z), mat, 0))
    for part in parts:
        part['annunciatorAmberLegend'], part['annunciatorBorder'] = True, True
    return parts
