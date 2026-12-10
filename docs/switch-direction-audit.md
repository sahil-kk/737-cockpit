# Switch selection/direction audit — 2026-10-06

## Corrections

- Standard overhead/fuel toggle animation was reversed relative to OFF-above / ON-below legends. A Blender handle along -Y exports along glTF +Z: positive X rotation moves the tip down toward ON. Runtime and exported detents now agree, preserving 31° total travel.
- Explicit state-indexed detents now cover battery, heat, anti-ice, hydraulic pumps, bleed and fuel switches. Electrical/fuel selection bindings are shared and idempotent: requesting OFF twice cannot toggle the selection ON.
- BUS TRANSFER slides toward OFF (left) / AUTO (right), not an upside-down vertical ON/OFF toggle.
- **2026-10-07 correction:** standby power is a black-tipped toggle, not a slider. Its three state-indexed positions are BAT (left), OFF (centre), AUTO (right), with 31° total lateral rotation and a stationary pivot. BAT selects the installed battery feed independently of the battery switch; OFF disconnects standby power; AUTO follows available battery/ground/APU supply. Battery charge, depletion and inverter failures remain unmodeled. The standby display and STBY PWR OFF annunciator now follow this supply; clocks retain their separate DC supply.
- Flight-control rockers use centre OFF / lower ON. Their STBY RUD mode is still unimplemented.
- PACK OFF/AUTO/HIGH and isolation CLOSE/AUTO/OPEN are selectable. Isolation AUTO follows the simplified bleed/pack-off prerequisite instead of always acting OPEN.
- Exit-light and passenger-sign selectors reach all three positions. These are cockpit selections, not a newly modeled emergency/sign lighting system.
- Corrected taxi OFF/ON/AUTO travel and the position/strobe switch's centre OFF label. Retained its upper strobe+steady / lower steady mapping.
- N1, SPEED, CMD B and CWS A/B latching MCP buttons now have selection bindings and prerequisite-gated status indications. No aircraft guidance/movement or full mode arbitration is claimed.

## Evidence

Actual Chrome mouse clicks verified selection AND settled physical position for:

| Area | Controls |
| --- | ---: |
| Overhead/fuel, including APU OFF/ON/START/OFF | 50 |
| Front-panel latching MCP buttons | 14 |
| Pedestal switches, including fire-test press/release | 9 |
| **Total** | **73** |

After the 2026-10-07 navigation correction, the latest overhead/fuel report contains
**51** controls (74 combined with the unchanged front/pedestal reports). VHF NAV,
IRS and FMC now have round sockets, metal stems and one rounded ivory tip each,
rotating sideways through BOTH ON 1 / NORMAL / BOTH ON 2. The broad paddle handles
were incorrect: the reference overlays three switch positions, not three installed
handles. Also corrected the adjoining static CONTROL PANEL handle geometry.

Removed the misplaced CREW OXY/PAX OXY handles from the navigation area; neither is
in this forward-overhead reference. Its VHF/IRS selectors no longer incorrectly
operate IRS left/right alignment. Source routing is independent, with NORMAL
assigning source 1/2 to captain/FO, or either BOTH mode assigning the same source
to both. IRS availability indications follow the selected source; no VHF signals,
FMC guidance or navigation solutions are fabricated. The separate aft IRS alignment
and oxygen hardware still need representation elsewhere, rather than invented
positions on this section.

Comparison: `assets/blender/inspection/overhead-segments/navigation.png`.
Three actual VHF-toggle pose captures: `navigation-toggle-{0,1,2}.png` in the
inspection directory. Browser clicks verified all nine navigation detents;
six new navigation tests replace six obsolete asset-driven tests for misplaced
hardware, leaving the verified total at 227. Typography/materials remain approximate.

Reports are `assets/blender/inspection/switch-browser-audit.json`,
`front-switch-browser-audit.json` and `pedestal-switch-browser-audit.json`.
These record each tested selection, detent label (where applicable) and measured
runtime angle/offset. All three captures had no browser runtime exceptions.
The 33 overhead comparison images were regenerated after the final asset rebuild.

227 automated tests pass, including asset-driven ON/OFF/repeated-selection tests,
exported detent direction checks, multi-position forward/reverse cycling, front and
pedestal bindings, and equipment-output OFF checks. Typecheck and production build
pass. Lint retains two existing warnings.

## Reproduce

Use the running dev server, sequentially (Chrome uses the same debugging port):

```sh
SMOKE_SEAT=CENTRE SMOKE_FRONT_POWER=1 SMOKE_OVERHEAD_AUDIT=1 SMOKE_SWITCH_AUDIT=1 SMOKE_X=800 SMOKE_Y=100 SMOKE_SCREENSHOT=assets/blender/inspection/overhead-browser-audit-after.png node scripts/browser-smoke.mjs
SMOKE_SEAT=CENTRE SMOKE_FRONT_POWER=1 SMOKE_FRONT_SWITCH_AUDIT=1 SMOKE_X=800 SMOKE_Y=500 SMOKE_ZOOM_DELTA=-300 SMOKE_SCREENSHOT=assets/blender/inspection/front-switch-audit.png node scripts/browser-smoke.mjs
SMOKE_SEAT=CENTRE SMOKE_FRONT_POWER=1 SMOKE_PEDESTAL_SWITCH_AUDIT=1 SMOKE_SCREENSHOT=assets/blender/inspection/pedestal-switch-audit.png node scripts/browser-smoke.mjs
```

Fuel and overhead Blender assets were rebuilt. `OVERHEAD_SKIP_PREVIEW=1` now allows
asset export without the optional Cycles preview. Earlier attempts timed out before
export; the final rebuild completed successfully. On macOS `caffeinate -i` can keep
long verification commands from being interrupted by idle sleep.

## Not a claim that all represented hardware is functional

Individual standby BAT/OFF/AUTO browser captures are
`assets/blender/inspection/standby-power-bat.png`, `standby-power-off.png` and
`standby-power-auto.png`. The latest overhead audit verifies all three selections,
lateral angles, and black-glass/amber-legend OFF-warning behavior.

Reference-only hardware still lacks bindings, including extra window/probe heaters,
recirculation fans, electrical meter source selectors, disconnects, wipers, alternate
flaps, recorder/call hardware and additional generator switches. C/O, SPD INTV and
ALT INTV remain unimplemented actions. Flight-control STBY RUD mode is not modeled.
Several systems remain simplified; a selected switch is not proof
of available pressure, power or actual aircraft movement. This audit fixes direction
and selection for the live controls; the full cockpit simulator is not finished.
# 2026-10-09 crew-seat reachability check

The forward overhead now has a user-requested **180mm forward translation**, with
unchanged dimensions, height and tilt; support geometry rebuilt in sync. The
separate installation override preserves the PDF's nominal measurement values.

New smoke mode `SMOKE_CREW_OVERHEAD_AUDIT=1` operates all 51 bound overhead/fuel
detent controls through the real fixed captain/FO cameras. It searches only normal
look angles and uses actual mouse movement and Alt-clicks on grip mesh centres;
it never moves the camera, freezes mouse-look or increases FOV. Both seats passed
all positions including APU OFF/ON/START/OFF, without runtime exceptions.

Reports: `assets/blender/inspection/crew-captain-switch-browser-audit.json` and
`crew-fo-switch-browser-audit.json`. Screenshots: `overhead-forward-captain.png`
and `overhead-forward-fo.png` in the inspection directory. These verify currently
bound controls, not functionality of reference-only hardware. 243 tests pass.
