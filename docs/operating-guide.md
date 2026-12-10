# Operating guide (detailed)

A browser-based cockpit systems prototype built with Next.js, React Three Fiber, Three.js,
and Blender-authored GLB assets.

## Current milestone

The old static cockpit backdrop is not rendered. The scene contains an original
Blender-authored cockpit shell (floor, seats, windshield, sidewalls, ceiling,
glareshield and instrument supports), panel/display modules, and a pair of
Blender-authored control wheels and rudder/toe-brake assemblies. The shared panel
catalog is `src/cockpit/panels/overhead-panels.json`.

The overhead uses a unified reference-guided Blender panel with a separately authored
fuel-pump insert rather than scattered individual plates. Existing ground-operation bindings remain active; controls from
the reference photograph without a modeled system are visual-only and cannot be clicked.
Overlapping decorative copies of live switches were removed from the lower light/start strip
and major overhead sections; the remaining reference-only details still need an interaction
and photo-fidelity audit.
The lower light/start strip was rebuilt against the user's close-up: landing-light housing,
paired runway-turnoff switches, taxi/APU controls, two starter selectors, ignition selector,
and logo/position/anti-collision/wing/wheel-well switches. Click to change a detent;
Shift-click reverses multi-position selections. Position-light selection combines steady
navigation lights and strobes. Ignition L/BOTH/R and taxi DIM are stored selections;
the prototype does not simulate individual igniter faults or exterior lamp brightness.
Its toggle switches share the same rounded bezel/stem/ivory-tip geometry as the other
overhead toggles. Standby power, bus routing, cooling, hydraulic and recorder/cabin-gauge
placement has been revised against `assets/references/overhead/full-overhead-target.png`;
remaining typography, reference-only hardware and system fidelity are still incomplete.
The latest whole-overhead audit compares 33 sub-panels using actual Chrome screenshots:
`assets/blender/inspection/overhead-segments/all-segments.png`.
See `docs/overhead-browser-audit.md` for the individual comparisons and remaining gaps.
The cockpit enclosure now has the NG six-window layout with joined pillars/sills,
curved roof and sidewall liners. Browser/reference comparisons and remaining shell
limitations are documented in `docs/cockpit-shell-reference-rebuild.md`.
Front paint and black-face amber warning corrections are shown in
`assets/blender/inspection/front-panel-colour-comparison.png` and documented in
`docs/panel-colour-and-annunciator-correction.md`.

| Area | Implemented modules |
| --- | --- |
| Overhead | Electrical, fuel pumps, hydraulics, bleed air, air conditioning, pressurization, anti-ice, window/probe heat, flight controls, exterior/panel lighting, engine start, oxygen, IRS |
| Main panel | MCP speed/heading/altitude/V/S and independent course selections, captain/F/O EFIS and flight-director switches, independent standby baro, gear-handle and autobrake detents, engine/power, fuel/hydraulic and air/cabin status displays |
| Pedestal | Throttle/flap/speed-brake quadrant, engine fuel cutoff, fire isolation/test, COM/NAV tuning and frequency transfer, audio selections, transponder, trim/parking brake |
| CDU | Keyboard scratchpad, validated origin/destination/cruise-altitude entry, route storage |

**Current milestone:** a simplified ground-operations cockpit prototype; the goal is a
complete interactive cockpit, not a flyable aircraft. This is not a completed model of
every 737 panel or aircraft system. There are no flight dynamics, navigation database,
FMC legs/VNAV/LNAV guidance, radio audio, weather radar, or live PFD/ND flight instruments.
MCP values are selections; they do not fly the aircraft. Trim and audio controls store
selections without an aerodynamic or audio backend. Electrical standby/bus-transfer
selection logic is still incomplete. The PFD/ND screens respond to power and available
cockpit modes but flag flight measurements as unavailable; the yokes and pedals follow pilot inputs but do not affect
aircraft motion or braking distance (neither is required for cockpit interaction).
The gear handle and autobrake knob select and display detents; gear-status lamps stay
unlit because no physical gear-position feedback or braking simulation is modeled.

## Run locally

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), select **Play**, and choose a crew
position or **CENTRE (DEV)**. The centre development view sits above the throttle
pedestal facing the front panel; use the in-cockpit view buttons to switch viewpoints
without resetting cockpit state.

- Move the cursor to look around.
- Hold **Alt** to keep the view still while operating controls.
- Use the **left mouse button** to operate panel controls; **Shift-click** decreases rotary/lever values.
- Click the gear handle to move DOWN → OFF → UP or Shift-click to reverse. Click the autobrake selector to move OFF → 1 → 2 → 3 → MAX; Shift-click moves toward RTO. The lower systems display labels both as selections.
- Click the MCP course knobs for independent left/right course selections; the dedicated V/S wheel changes selected vertical speed. The standby baro knob adjusts the standby setting without changing the captain or F/O EFIS setting.
- Captain and first-officer flight-director switches are independent; the corresponding PFD shows the selected mode only with AC power. Flight guidance and aircraft motion are not simulated.
- Use the **mouse wheel** to zoom.
- Use **W/S** for pitch, **A/D** for roll, **Q/E** for rudder and **Z/X** for left/right toe brakes. Release keys to return the inputs to neutral; these do not yet move or stop the aircraft.
- Look upward to reach the electrical panel.
- For CDU entry, type letters/digits, then click ORIGIN, DEST, or CRZ FT; click EXEC to store a complete route. Backspace clears scratchpad characters.

### Ground startup sequence

1. Switch on the battery; click the APU control through ON to START, wait about 60 simulation seconds (the handle returns to ON), then connect both APU GEN switches (each feeds one transfer bus). The APU burns fuel from the left manifold and shuts itself down (FAULT) without fuel.
2. Select APU bleed and isolation, then engine GRD start (the other selector detents do not crank the starter).
3. Open the corresponding engine fuel cutoff to RUN. Starter air must raise N2 to 20% before ignition; idle (60% in this model) takes about 45 seconds.
4. Electrical hydraulic pumps require AC power. Engine pumps require running engines.
5. Packs need both AC and bleed air. IRS NAV alignment takes about 5–17 minutes depending on latitude; type the position (for example `N4727W12218`) into the CDU and press INIT REF, otherwise ALIGN flashes and NAV stays unavailable. The instructor station (top left) has a 60-second fast-align option.
6. Fire handles are locked unless their warning is lit (Shift-click = manual override). Fire TEST lights only while held. The instructor station injects fires, faults, door states and calls.

See `docs/systems-realism-pass.md` for the electrical, fire, oxygen, door, recorder, trim and IRS details.

## Quality checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
# Live sequence audit (requires `npm run dev` on localhost:3000):
npm run test:browser-sequences
# Optional local Chrome render check (requires a running dev server):
node scripts/browser-smoke.mjs
# Optional pilot-input browser check (requires running dev server):
SMOKE_PILOT_KEYS=1 node scripts/browser-smoke.mjs
# Optional centre-view and live view-switch check:
SMOKE_SEAT=CENTRE SMOKE_VIEW_SWITCH=1 node scripts/browser-smoke.mjs
```

## Blender assets

Editable source:

```text
assets/blender/overhead-electrical-panel.blend
assets/blender/overhead-fuel-panel.blend
assets/blender/overhead-systems.blend
assets/blender/reference-overhead.blend
assets/blender/fuel-pump-reference.blend
assets/blender/cockpit-shell.blend
assets/blender/flight-controls.blend
```

Runtime export:

```text
public/models/overhead-electrical-panel.glb
public/models/overhead-fuel-panel.glb
public/models/overhead-systems.glb
public/models/flight-controls.glb
public/models/cockpit-shell.glb
public/models/reference-overhead.glb
public/models/fuel-pump-reference.glb
```

Regenerate the runtime assets with Blender installed:

```bash
blender --background --python scripts/blender/build_system_panels.py
blender --background --python scripts/blender/build_flight_controls.py
blender --background --python scripts/blender/build_cockpit_shell.py
blender --background --python scripts/blender/build_fuel_pump_reference.py
blender --background --python scripts/blender/build_reference_overhead.py
```

Every usable control is parented to a named `CTRL_*` object. The application resolves
clicks through those names, animates the authored object around its Blender pivot, and
dispatches the corresponding aircraft-system action.

The unified overhead and its fuel insert replace the separately rendered electrical
and fuel panels; those files remain available as earlier source assets. The insert has
six independent pump switches and low-pressure annunciators. Fuel pressure requires AC
power and fuel in its tank. Initial conditions are 2,500 kg per wing tank and an
empty center tank; fuel consumption, crossfeed, and transfer are not yet modeled.

For archival use only, to rebuild the legacy backdrop with superseded panel meshes removed:

```bash
blender --background --python scripts/blender/prepare_panel_backdrop.py
```

This requires the original source GLB and can take several minutes. It preserves
the source and writes an optimized backdrop, but that backdrop is no longer rendered.
Inspection bounds and the overhead reference render can be regenerated with
`scripts/blender/inspect_overhead.py`.

The original large cockpit source is retained locally under `assets/source/` and ignored
by Git. Only optimized runtime models belong in `public/models/`.

## Asset license

The static cockpit backdrop is based on the CC BY 4.0 model documented in
[`public/models/ATTRIBUTION.md`](public/models/ATTRIBUTION.md). The replacement electrical
panel geometry in this repository is generated by the included Blender script.
