# Whole-overhead browser audit — 2026-10-05

Reference: `assets/references/overhead/full-overhead-target.png`.
Runtime capture: `assets/blender/inspection/overhead-browser-audit-after.png`.
Comparison sheet: `assets/blender/inspection/overhead-segments/all-segments.png`.

The 33 individual comparisons use actual Chrome/WebGL output, not the Blender
preview. Each image has the original on the left and browser output on the right.
Their crop coordinates are saved in `overhead-segments/regions.json`.
The latest captures use the user's corrected **31-degree total toggle travel**
(15.5 degrees either side of neutral), verified at 31.000 degrees in Chrome.
The inspection camera is front-facing and held still only in the disposable
browser page; normal cockpit camera controls are not changed.

## Coverage and corrections

| Sub-panels covered | Corrections made |
| --- | --- |
| Flight controls; standby hydraulic/alternate flaps | Rocker positions, stacked caution legends, guard/lever positions, detent markings |
| Navigation; display transfer | Rounded horizontal grips, source knob, NORMAL and transfer markings |
| Fuel temperature/valves; crossfeed/centre pumps; main pumps | Removed overlapping fictitious valve lamps, shared toggle shape/travel and face illumination |
| Electrical meter; selectors/battery | Proportioned glass, seven-segment digits, unit labels, warning cluster, round MAINT, selector markings, DC/AC divider and recessed battery hardware |
| Standby/disconnects; ground power; bus transfer/generators | Revised guards, toggle appearance and existing reference-aligned layout |
| APU EGT/left wiper; right wiper | EGT scale, missing four-lens advisory row, rounded selectors and speed markings |
| Panel lighting/lavatory | Rounded selector shapes and missing circuit-breaker legend |
| Equipment cooling; emergency exits; signs/calls | Consistent toggle travel, recessed metal exit selector, round call buttons |
| Window heat; probe heat; anti-ice | Source/detent labels, test buttons, probe warning stacks and separate cowl anti-ice/valve rows |
| Hydraulic pumps; door annunciators | Pale pump tray, pump-source labels, individual pressure outputs and warning typography |
| Recorder; cabin-pressure gauges/horn | Round buttons/socket, gauge scales/needles, octagonal recess, climb-rate labeling, pressure limitation placard and longer horn plate |
| Air temperature/trim air; cabin temperature selectors | Round-shouldered selector profiles, horizontal temperature selector and mode markings |
| Pneumatic recirc/duct gauge; packs/isolation/bleed | Pale face, corrected rows, duct gauge, missing ram-door/dual-bleed warnings, routed manifold lines and warning stacks |
| Pressurization | Corrected AUTO/MANUAL rows, altitude display/knob positions, valve gauge, mode and outflow controls |
| Landing/runway/taxi/APU; engine start/ignition; exterior lighting | Shared rounded toggle hardware/travel and rounded starter-selector profiles |

## Remaining differences — not a completion certificate

- One actual lever per switch is modeled; the reference overlays multiple travel
  positions. Adding extra static handles would not reproduce functioning hardware.
- Guard profiles, fastener details, fonts, painted wear and curved gauge artwork
  still differ. Many legends are approximations rather than exact transcriptions.
- Several photographed warnings are active because of the reference's scenario;
  matching their illuminated state is separate from matching their physical layout.
- The two oxygen controls in the navigation bay are prototype additions absent
  from the reference. They remain available rather than silently losing functions.
- Electrical source selectors, some heater switches, wipers, recorder controls,
  temperature selection and other reference-only hardware still lack system bindings.
- Standby/exit and other real multi-position detents still need accurate state models.
- Meter voltage/frequency are idealized modeled source values, not detailed measured
  bus behavior. Current draw is unavailable and intentionally blank. Analog needles
  and altitude readouts still contain reference-only artwork, not live physical data.

## Reproduce

Run from the project root with the app running at `http://localhost:3000/play`:

```sh
SMOKE_SEAT=CENTRE SMOKE_FRONT_POWER=1 SMOKE_OVERHEAD_AUDIT=1 SMOKE_X=800 SMOKE_Y=100 SMOKE_SCREENSHOT=assets/blender/inspection/overhead-browser-audit-after.png node scripts/browser-smoke.mjs
node scripts/compare-overhead-browser.mjs
```

Run Chrome smoke captures sequentially because they share debugging port 9233.
The desktop-browser tool was disconnected during this audit; local Chrome/CDP
provided the screenshots and interaction checks.

Validation: 115 tests, typecheck and production build pass. Lint: no errors and
two pre-existing warnings. The normal centre view also verified a supply-switch
click, selection change and audio with no browser runtime exceptions.
