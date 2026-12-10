# Authored cockpit enclosure

`scripts/blender/build_cockpit_shell.py` writes editable `assets/blender/cockpit-shell.blend` and runtime `public/models/cockpit-shell.glb`. This is original, approximate geometry positioned around the existing panel modules; it does not reuse any geometry from the former static cockpit backdrop.

It includes the front and side windows with frames, ceiling and overhead carrier, glareshield, front instrument carrier, centre pedestal housing, side consoles, floor/footwells, two crew seats, rear partition, and four dark PFD/ND bezels. Windshield glazing is translucent. The scene has a flat sky-color background outside the windows, not an airport or terrain model.

The [737-NG flight deck photographs and descriptions](http://www.b737.org.uk/flightdeck737ng.htm) inform the overall layout: PFD/ND pairs on both sides of the centre display stack, MCP above the displays, overhead controls above the pilots, and central CDUs/pedestal. Locations are aligned to the existing project's scaled coordinates, not certified measurements. The PFD/ND bezels are **unpowered visual placeholders**, not flight instruments. Existing panel controls retain their own GLB owners and input handlers; the shell does not intercept pointer raycasts.

Visual smoke check: `node scripts/browser-smoke.mjs` with the dev server on port 3000. The prior backdrop remains on disk only for archival/rebuild purposes.

## Furnishings and lining (2026-12-10)

`CockpitShell.tsx` recolours the moulded liner and roof liner cream at load time (real NG sidewalls and ceiling are a cream lining, not mid grey). `CockpitFurnishings.tsx` adds scenery the shell lacks: the captain's nosewheel tiller, both crew oxygen-mask stowage boxes, sliding-window cranks, EFB mounts, two gasper (eyeball) vents per side and a dome light per side. Each item is placed by raycasting against the shell's liner and aligned to the surface normal, so it follows the geometry if the shell is rebuilt. They are visual only: no nosewheel steering, mask oxygen, airflow or dome-light switching. Shapes and sizes are representative, not measured.
