# Project history archive (to 2026-12-10)

Moved verbatim from project.md on 2026-12-10 when project.md was restructured into a living dev-phase document. Older entries may describe superseded implementations; project.md is authoritative.


## START HERE — authoritative handoff, 2026-09-29

Read this section before the historical session log. Older entries describe intermediate
implementations and sometimes overstate fidelity; this handoff supersedes them.

### 2026-10-20 newest: APU and engine sound

Added local synthesized APU/starter/engine turbine audio driven by canonical APU
phase, N2, starter prerequisites and fuel/fire routing. Independent engines change
pitch/level with RPM, lose combustion sound at cutoff/fire/starvation and coast
with actual N2. APU has an audio-only spool tail; electrical/bleed shutdown remains
immediate in the simplified model. Bottom-right UI has gesture enable, mute and
volume (35% default). Hidden tabs mute; unmount releases all audio nodes/context.
Existing button/toggle recordings are unchanged. These are **not authentic 737
recordings**. See `docs/aircraft-audio.md` for assumptions and validation.

Eleven new regression tests bring the normal suite to **343**. The audio-enabled
browser sequence run measures real output RMS and oscillator frequency through a
test-only analyser: APU/engines, independent throttle pitch, mute/volume, battery
OFF with engine sound, and complete sound decay pass. `npm run test:browser-audio`
reproduces it. An Enable-button pointer-down/up race found in the first live run
was fixed, not hidden. No commits/pushes; earlier unfinished system/fidelity gaps
remain. Final `npm run check` passes (343 normal tests, 33 sequence assertions /
5 unfinished groups skipped, typecheck/lint/build). Audio-enabled browser audit:
**68 checks pass**, including **10 actual audio-output measurements**, zero runtime
exceptions. The temporary validation server was stopped afterward, preserving the
user's earlier request not to leave it running.

### 2026-10-20 newest: physical IRS, quadrant secondary controls, fire and oxygen

Continued the user's “complete it” request. Added physical OFF/ALIGN/NAV/ATT IRS
selectors, mode-correct NAV prerequisites, fixed-seat aft reach (±150° head yaw),
independent reverse handles/actuators with forward-throttle interlocks, linked
manual trim wheels, moving trim scale, physical cutouts and held PgUp/PgDn electric
trim. Added pull/turn fire handles, finite shared engine bottles and a separate
APU bottle, plus guarded/latched passenger oxygen release and crew-supply selection.

**332 normal tests pass; 33 sequence assertions pass / 5 advanced groups remain
skipped. 56 live browser checks pass.** Both fixed-seat IRS click audits and the
full 18-control pedestal audit pass. Typecheck/lint/build pass. Rebuilt quadrant
runtime GLB. New aft/fire panels use procedural runtime geometry. Detailed scope,
interaction controls, evidence, failed iterations fixed and limitations are in
`docs/aft-quadrant-emergency-sequences.md`—read before extending these systems.

This is **not complete**: new panel shapes and timings are provisional, IRS remains
accelerated, autopilot trim/split-yoke switches are missing, full fire detection /
oxygen supply / door / recorder / call systems are missing, and earlier advanced
electrical/fuel/MCP/FMC/seat/frame fidelity gaps remain. No certification claimed.
No commits or pushes. Existing staged Nix files remain untouched.

### 2026-10-20 continuation: missing systems, not just defect repair

User correctly challenged stopping with unfinished work. Continued implementing
engine-generator transfer, actual two-bus AC source tracking, cross-supply/isolation,
generator dropout/reconnect and model-level IDG latch. GEN 1/2 now have physical
spring-centred handles (click ON / Shift-click OFF, 31° full travel). Actual source
states drive meters, standby AUTO, per-side flight displays/CDUs, modeled AC loads
and electrical annunciators. Generator availability reconciles from engine state.

Also implemented centre/main fuel routing, suction feed, DC-powered retained
crossfeed valve, physical crossfeed selector/lamp, per-bus pump pressure, engine
consumption consistent with displayed PPH, depletion fallback and starvation.
Fuel/engine/electrical integration now advances together in small steps. Added MCP
selection arbitration, CMD B/CWS dropout and honest status labels without fake
SPD/THR guidance. Unmodeled amber warnings initialise unlit rather than invent faults.

**315 regression tests**, **29 sequence checks pass / 6 skipped** (unfinished
advanced groups). New live browser suite: **22 checks**, including real GEN switch
clicks/spring return, APU shutdown with battery OFF, single/last generator loss,
and crossfeed pointer commands/valve/lamp agreement. MCP 14-switch click audit
rerun after arbitration. Typecheck/lint/build pass at this checkpoint; no runtime
exceptions in successful browser runs. Rebuilt reference-overhead and fuel-pump
runtime GLBs. The overhead builder initially exceeded its foreground timeout
during preview rendering; a complete background rerun succeeded. Export-only
builds can use `OVERHEAD_SKIP_PREVIEW=1`.

Read `docs/engine-power-and-fuel-sequences.md` before extending these models: it
explicitly records simplified source/contact, pressure, flow and timing assumptions
and missing TR/load/fault logic, APU fuel, separate APU bus commands, physical IDG
guards/disconnect, full valve behavior and remaining aircraft-system/hardware gaps.
Passing tests are not completion of the entire cockpit. No commits/pushes made.

### 2026-10-20 latest: sequence repairs + recursive/live-browser verification

All seven original failed acceptance assertions pass. Normal suite **289 tests**;
sequence suite **27 pass, 0 fail, 7 groups skipped** because those systems/physical
controls remain missing. See `docs/cockpit-sequence-audit.md` for fixes and evidence.
Do not claim the entire cockpit is complete.

Repairs cover canonical audio/transponder outputs/readouts, AC-only FMC editing,
persistent APU fire restart inhibition, invalid-clock/input guards, idempotent
commands from stale UI snapshots, indexed flap state, threshold-safe system
substeps, powered FD/CMD/AT indications and independent 56% N2 starter cutout.
Existing lint warnings and duplicated legacy sound call removed.

New normal regressions explore 4,680 recursive transitions (4,096 depth-four leaf
orders), 8,000 seeded mixed commands and 100 APU cycles, plus targeted cases.
`npm run test:browser-sequences` checks 12 live sequences, actual lamp materials
and canvas text via store actions and explicit simulated time. Real-click reruns:
overhead/fuel 51 controls from BOTH pilot seats, pedestal/quadrant 18 (including
all transponder digits/mode and lamps), MCP 14, view switching and pilot inputs.
No browser runtime exceptions. Port 9233 browser runs must remain sequential.
`npm run check` runs the non-browser validation chain. No model assets regenerated or
commits made; existing staged Nix work untouched.

Outstanding: engine-generator/bus topology, fuel routing/consumption, full
ignition/start-abnormal logic, physical aft IRS controls, MCP guidance/arbitration,
reverser/trim-cutout hardware, fire-bottle/oxygen/door/recorder/call sequences.

### Latest: sequence audit — not all working

User requested verification of all sequences. Added a separate reproducible
acceptance audit: `npm run test:sequences` → **20 passed, 7 failed, 7 skipped**.
See `docs/cockpit-sequence-audit.md` for scope, reproduction details and limitations;
JSON evidence is `assets/blender/inspection/cockpit-sequence-audit.json`.
Failures: audio MIC/speaker output state, transponder output/readout state, CDU
UI/store power disagreement, APU restart despite pulled fire handle, and invalid
APU delta poisoning its timer. Skips identify unimplemented/non-cockpit-executable
sequence groups, not passes. Tests exercise actual control bindings and small-step
system clocks, not a new browser walkthrough. No application fixes made in this
audit. Existing 243 tests and typecheck pass; acceptance audit intentionally fails.

### 2026-10-09 latest: overhead forward relocation / real crew-seat access

User's FO screenshot showed overhead controls difficult to reach. Moved the
entire forward overhead **180mm toward the windshield**, retaining width/length,
height and tilt. Shared `src/cockpit/cockpit-installation.json` stores this explicit
user-requested override separately from the PDF's nominal dimensions. Installed
leading edge is now 230mm aft of the MIP instead of 410mm. Updated/rebuilt the
carrier and cradle rails with the same shift; aft overhead, seats and cameras
unchanged. Dimension report now records installation override and shifted endpoints.

Added `SMOKE_CREW_OVERHEAD_AUDIT=1`: aims using actual mouse movement inside the
normal yaw/pitch limits and clicks the visible grip geometry. **No relocated
inspection camera, frozen quaternion, enlarged FOV or altered pilot position**.
All 51 currently bound overhead/fuel detent controls (including APU sequence)
passed both directions/detents from BOTH captain and FO seats. This does not claim
that unbound reference-only hardware has become functional. Captain verification
caught a harness edge bug: mouse coordinates exactly at the right viewport edge
fell outside the canvas; now clamped one pixel inside. Both final audits pass.

Evidence: `assets/blender/inspection/crew-captain-switch-browser-audit.json`,
`crew-fo-switch-browser-audit.json`, `overhead-forward-{captain,fo}.png`.
243 tests/typecheck/build pass; lint two existing warnings, no errors. No runtime
exceptions in crew-seat audit runs. Unit/asset tests cover both the 180mm runtime
translation and the physical carrier alignment. Nothing committed or pushed.

Audit command (sequential; same Chrome debugging port):
`SMOKE_SEAT=CAPTAIN|FO SMOKE_FRONT_POWER=1 SMOKE_CREW_OVERHEAD_AUDIT=1 SMOKE_SCREENSHOT=... node scripts/browser-smoke.mjs`.

### 2026-10-08 latest: user seat screenshots / metre-based homebuilder frame

User supplied SIX seat screenshots in `assets/references/centre-console/Seat/`
(capital S; requested path was misspelled). These supersede the old IPECO seat
reference. New `reference_seat.py`: black continuous U cushion/back, shaped grey
base/side cheeks/linkages, curved headrest/bands, ribbed short armrests, brown
harnesses/buckles, recessed red rear pocket and black rear shroud. Six component
views + six user-reference comparison pairs under `inspection/seat-airframe/`.
Seat dimensions are uncalibrated/inferred; still NOT an exact replica. Mechanical
adjustments remain static. Further linkage/profile/material/strap refinement needed.

Replaced mixed-scale shell with canonical metre-based PDF-dimension constraints.
`src/cockpit/homebuilder-dimensions.json` records values, datum and conflict choices;
`build_homebuilder_airframe.py` exports current shell. `build_cockpit_shell.py` now
dispatches to it; old work preserved as `build_cockpit_shell_legacy.py` (do not run).
Datums: Blender +Y aft, Z floor=0, MIP Y=0; runtime -Z aft, +Y height.
2450mm rear width, 1325mm rear bulkhead, 560x1890mm door 630mm farther aft,
70mm raised rudder floor, PDF glass/post spans, overhead sizes/endpoint heights
and separate pedestal support bays. Actual window-post inner/outer faces match
page7 red/blue spans (red treated as clear spans, not centres). Roof/lower-floor
contours inferred; smooth liner and tapered floor, six NG panes.

Front instrument asset, CDU/quadrant/pedestal modules and cameras repositioned
into this metre frame. Legacy flight-control/instrument detail dimensions remain
approximate. `homebuilderPlacement.ts` is the explicit adapter; no implicit .42
airframe scale. Overhead becomes 670x675mm at 1285/1585mm endpoint heights;
derived slope26.388° rather than inconsistent approximate25°. Browser overhead
inspection now derives camera distance from actual world scale.

Detailed exact/inferred/incomplete dimension table and remaining goals:
`docs/seat-and-homebuilder-airframe-audit.md`. PDF has conflicts and only approximate
homebuilder data; do not claim full exactness or aircraft-production accuracy.
Glareshield footprint/slope/setback, exact liner/window contours, column/pedal
geometry, rear/circuit-breaker/trim hardware and generic console panels still need work.

241 tests/typecheck/build pass; lint two prior warnings. Actual browser click audits
after migration:51 overhead+14 MCP+13 pedestal=78 live controls, no runtime exceptions.
Later seat/liner shape refinements re-rendered; maintain evidence distinction.
Caught GLB export dropping rounded Blender modifiers; exporter now uses
`export_apply=True`, verified visibly in `seat-browser-final.png` and protected by
vertex-count tests. Six comparison pairs regenerated after final shape corrections.
New GLB vertex tests check actual floor, door, pane spans, inner/outer post faces;
overhead/front placement tested. Nothing committed/pushed.
Current renders: `blender --background --python scripts/blender/render_seat_airframe.py`;
comparisons: `node scripts/compare-seat-reference.mjs`. Airframe plan/cutaway and
live captures are under `assets/blender/inspection/seat-airframe/`.

### 2026-10-08 latest: centre console / seat component checkpoint

User requested original-737 centre-console placement/spec/size, one component at
a time with renders, plus real flight-seat references. Started with quadrant and
seat construction; remaining console panels are NOT finished. Detailed dimensions,
source confidence, evidence and next components: `docs/centre-console-component-audit.md`.

New `build_throttle_quadrant.py` / `ThrottleQuadrant.tsx` replace generic quadrant
and fuel-cutoff panels. Arched deck; paired ivory thrust grips/reverse paddles;
distinct speedbrake/flap handles; paired trim wheels; fuel start handles. Grip/
lever/trim-wheel nominal dimensions follow the Markuspilot homebuilder PDF, NOT
certified Boeing data. Housing, detailed profiles/travel and global placement are
estimated. Runtime scale .42 and existing console bay retained. Six state-bound
controls; flap animation correctly indexes printed 0/1/2/5/10/15/25/30/40 detents.
Reverse paddles and wheels remain static visual hardware pending functionality.

Shell seats now have tracks, open lifting frames, bolsters, lumbar pads, armrests,
headrests and harnesses; generated fabric grain. Online IPECO diagram/photo saved;
diagram is a 737-500 variant, exact NG seat spec/measurements unverified. Seat
mechanical adjustments remain static. No downloaded photograph used as texture.

Rendered quadrant perspective/plan and seat separately; actual browser component
and whole-pedestal captures inspected. Browser verified 13 pedestal controls,
including 42 samples each thrust lever, 18 flap samples and 6 speedbrake samples
(both directions), plus fuel idle/cutoff and existing fire-test hold/release.
234 tests/build/typecheck pass; lint two existing warnings; no runtime exceptions.
Evidence under `assets/blender/inspection/`; comparison generator
`node scripts/compare-console-checkpoint.mjs`. Blender component render command:
`blender --background --python scripts/blender/render_console_checkpoint.py`.
Smoke `SMOKE_COMPONENT_VIEW=seat|quadrant` captures component perspectives; pedestal
audit now includes `throttle-quadrant.glb` and excludes obsolete generic fuel handles.

Next: finish quadrant secondary controls/datum checks, then fire panel, 3-column
radio rack and individual radio/audio/transponder/trim panels. User expects a full
working cockpit; this remains an initial checkpoint, not an exact/completed console.

### 2026-10-07 latest: navigation toggles/reference correction

User rejected broad paddle navigation handles. Rebuilt VHF NAV / IRS / FMC as
round-socket, metal-stem, rounded-ivory lateral toggles. Each has ONE handle and
three positions: BOTH ON 1 / NORMAL / BOTH ON 2 (31° total), not a wide paddle or
three simultaneous overlaid reference handles. Corrected adjoining static CONTROL
PANEL handle geometry, split left/right detent legends, and fitted title/divider
rules so they do not cross lettering. Removed misplaced CREW OXY/PAX OXY handles
from the navigation area: absent from the persisted forward-overhead reference.

New controls `vhfNav`, `irsSource`, `fmcSource` start at NORMAL=1; indices 0/2 route
both pilots to source 1/2. Navigation selectors no longer toggle IRS alignment!
IRS alignment state remains in simulation but its aft-panel hardware is unmodeled;
oxygen controls likewise need their correct separate location. Added source routing
helper and routed front-panel IRS availability; no fabricated signals/solutions.

Rebuilt GLB/Blend. Actual browser audit verified 51 overhead/fuel controls including
all nine navigation detents and angles, no runtime exceptions. Regenerated 33
comparisons; inspected `overhead-segments/navigation.png` and
`navigation-toggle-{0,1,2}.png` under `assets/blender/inspection/`.
227 tests/typecheck/build pass; two pre-existing lint warnings. Six new navigation
tests replace six obsolete tests for the incorrectly placed hardware. Current total
audited live controls is 74 with unchanged front/pedestal reports; still not a full
working cockpit. Materials, exact hardware dimensions and some systems approximate.

### 2026-10-07 latest: standby power black three-position toggle

User corrected the standby selector: black toggle like BATTERY, not a slider.
Rebuilt the rectangular recessed well/hinge, metal socket/stem/collar and black
tip. Runtime rotates about local Y, keeping the pivot stationary: BAT left / OFF
centre / AUTO right, 31° total. Added explicit `standbyPowerMode` and store setter;
the compatibility `standbyPowerOn` boolean means mode is not OFF, not power available.
BAT selects the idealized installed battery independently of BATTERY switch;
OFF disconnects standby supply; AUTO follows available battery/ground/APU power.
Battery depletion/inverter failures remain unmodeled. Standby display follows this
supply; clocks keep DC supply. Bound STBY PWR OFF warning to actual standby supply,
and fixed amber-style detection so its glass stays black when its legend lights.

227 tests pass, typecheck/build pass, two existing lint warnings. Actual browser
audit rechecked 50 overhead/fuel controls, including all three standby selections,
lateral angles and amber OFF-warning/black-face behavior; no runtime exceptions.
Three enlarged runtime captures: `assets/blender/inspection/standby-power-{bat,off,auto}.png`.
Regenerated overhead GLB/Blend and browser comparisons. See switch audit doc.

### 2026-10-06 latest: reversed switches and selection audit

Fixed the common ON/OFF direction error: +X tilts the exported +Z handle DOWN
toward ON, not up toward OFF. Added explicit authoring detents, idempotent shared
electrical/fuel bindings, horizontal OFF/AUTO bus/standby motion, centre-OFF flight
control rockers, selectable pack/isolation/sign/exit modes and corrected taxi/
position-strobe travel/labels. N1/SPEED/CMD B/CWS A/B now have latching selections
and prerequisite-gated status outputs; flight guidance remains out of scope.

Actual browser clicks verified 73 controls: 50 overhead/fuel (including APU),
14 MCP latching buttons and 9 pedestal controls (including momentary fire test).
Each audit checks selection and settled angle/offset, not just state changes.
Reports/screenshots: `assets/blender/inspection/*switch-browser-audit.json`,
`overhead-browser-audit-after.png`, `front-switch-audit.png`, `pedestal-switch-audit.png`.
33 original/browser overhead comparisons regenerated. 222 tests pass; typecheck/
build pass; two existing lint warnings. Successful GLB rebuild used
`OVERHEAD_SKIP_PREVIEW=1` after earlier authoring attempts timed out.
See `docs/switch-direction-audit.md` for commands and honest remaining gaps.
Reference-only hardware, standby BAT/flight-control STBY RUD, and C/O/SPD INTV/
ALT INTV are still unimplemented; this is NOT yet a complete working cockpit.

### 2026-10-06 latest: black-face amber warnings and real grey front paint

User showed the door warnings should have bright amber lettering/outlines on BLACK
glass, not the current brown glowing field, then rejected the near-black MIP colour.
Added shared Blender annunciator style and runtime `annunciatorAppearance.ts`:
black non-emissive amber faces, independent saturated legends/thin outlines,
mesh-baked condensed bold glyphs and fitted margins. Corrected EQUIP/adjacent-lens
overlap. Bound text/outlines of existing modeled warnings to the same state as the
lens; unmodeled door warnings remain reference artwork, not fabricated door states.
Revised front paint to medium neutral grey, matte/nonmetallic, separate charcoal
bezels/black glareshield and warmer ivory controls. Added modest neutral bounced
daylight for crew-facing surfaces and rebaked the front-panel paint texture.

Regenerated fuel/overhead/front GLBs and browser comparisons. Inspected door-warning
and front-panel before/after captures. Actual hydraulic engine-pump click verified
black glass (zero emission), lit amber legend/outline, selection and sound. Actual
MCP left course click still selects 1 with powered displays and no browser exceptions.
119 tests/typecheck/production build pass; two existing lint warnings remain.
Evidence: `overhead-segments/door-annunciators.png`, `amber-legend-powered-check.png`,
`front-panel-colour-comparison.png` under `assets/blender/inspection/`.
See `docs/panel-colour-and-annunciator-correction.md` for exact scope/limitations.
The optional Cycles preview timed out after GLB export; it was then completed at
4 samples/70% resolution via new environment knobs. Full browser captures are 2000px.

### 2026-10-05 latest: rebuild cockpit enclosure from real NG references

User rejected the generic aircraft frame shown around the windscreen and side
windows. Inspected real 737-700 forward-window/roof photos from my737NG and the
existing ATA 737-800 interior photo; persisted the new visual references with
source/copyright notes in `assets/references/airframe/`. Replaced the incorrect
three-pane front windshield and detached side rectangles with two No.1 front
windshields, paired No.2 sliding and No.3 fixed side apertures (six total).
Each side shares actual corner coordinates between adjacent apertures. Added
layered structural surrounds/reveals/gaskets, perimeter screws, centre/corner
pillars, sliding tracks/grab rails, instrument cheeks, joined side sills, curved
roof/shoulder liners and roof cradle rails. Closed a sky-visible cap/sidewall seam
found in the centre browser view, and extended the rear partition to the roof.
Added roof speaker grilles, escape-rope hatch/stencil, inspection-cover/shroud,
spare-bulbs door, service-panel seams and map pockets as scenery, not new simulated
controls. Browser roof inspection caught buried hatch/speaker meshes; corrected
their mounts so these details are actually visible below the liner.

Checked captain forward/side, FO side, centre, and a disposable aft-roof inspection
in actual Chrome. Six-window metadata was verified at runtime; a real MCP left
course click still selects 1 degree and plays audio without browser exceptions.
Updated asset tests check six windows, shared junctions and enclosure component
ownership. 116 tests, typecheck and production build pass; two existing lint
warnings remain. `scripts/compare-cockpit-shell.mjs` creates before/after and
real-reference/browser comparison sheets in `assets/blender/inspection/`.
Latest evidence: `shell-before-after.png`, `shell-reference-comparison.png`,
`shell-after-centre.png`, `shell-after-first-officer-side.png`, `shell-roof-detail.png`.
This corrects topology and gives a connected, photo-guided enclosure, NOT exact
engineering dimensions. Remaining hull/seat details, precise curved trim profiles,
window-opening mechanisms and material fidelity still need refinement. No external
airframe or flight-dynamics simulation was added.

### 2026-10-05 latest correction: toggle travel is 31 degrees TOTAL

User clarified that ON-to-OFF travel is 31 degrees total, NOT +/-31 degrees.
All standard toggle endpoints now use +/-15.5 degrees about neutral. Shared
`toggleMotion.ts` drives runtime endpoints; `TOGGLE_DETENT_ANGLE` in the Blender
geometry helper drives authored controls and strip detents. Updated reference,
fuel and other standard toggle animations, leaving rotary/slider/push travel alone.
Rebuilt both GLBs and regenerated the 33 browser comparisons. Browser runway-toggle
test measured 31.000 degrees between endpoints, verified selection/audio and no
exceptions; capture `assets/blender/inspection/lower-strip-31-degree-travel.png`.
116 tests and typecheck pass. Earlier 60-degree geometry notes are superseded.

### 2026-10-05 latest: whole-overhead browser comparison audit

User explicitly requested EVERY small overhead segment be compared to the original
using browser screenshots. Added a disposable Chrome inspection-camera mode to
`scripts/browser-smoke.mjs` and `scripts/compare-overhead-browser.mjs`. Captured the
real app at 2000x2000, measured panel bounds from the rendered scene, and generated
33 named original/browser comparisons plus a contact sheet. Inspected the contact
sheet and enlarged electrical, flight-control, pneumatic and cabin-pressure regions.
This is browser WebGL output, NOT a Blender render passed off as runtime output.
Desktop browser integration remains disconnected; local headless Chrome/CDP works.

Rebuilt the electrical meter frame/labels, warning cluster, round MAINT, source
markings/dividers and recessed battery hardware. Seven-segment readouts now show
idealized source voltage/frequency (24/28 V DC, 115 V AC, 400 Hz); unmodeled current
readings are blank. Electrical source selectors themselves still remain inert.
Revised flight-control/alternate-flap layout, rounded navigation grips and selector
profiles, wipers/APU advisory row, heat/probe markings, anti-ice layout, pale hydraulic
tray, pneumatic routing/pack cautions, temperature and pressurization layouts, cabin
gauge scales/needles/recess and horn plate. Removed four overlapping fictitious fuel
valve lenses. Shared toggle mounting rings are smaller/darker and visible travel is
60 degrees rather than a stubby 22-degree grip. One actual lever per switch remains;
reference images show overlaid travel positions. Front-side overhead light fill
replaces back-side lights that caused white bevel rims and dark faces.

Verification: 115 tests pass, typecheck and production build pass, lint has the same
two existing warnings. Real centre-POV supply-switch click changes selection, plays
audio, and throws no browser exceptions. Latest comparison evidence:
`assets/blender/inspection/overhead-segments/all-segments.png` (33 individually named
files beside it), `overhead-browser-audit-after.png`, `overhead-centre-after-audit.png`.
See `docs/overhead-browser-audit.md` for commands and honest remaining mismatches.
The whole overhead is NOT exact or complete: many reference-only controls are inert,
oxygen controls are still nonreference prototype additions in the navigation bay,
several detents/placards/guard profiles and gauge artwork remain approximate.

### 2026-10-05 progress: consistent toggles and overhead reference placement

The user rejected the dedicated lower-strip toggle shape and misplaced overhead
hardware. Lower-strip switches now use the SAME `toggle_geometry.build_toggle` at
scale `.74` as the rest of the overhead; removed the block-shaped grips and slots
(ignition remains a distinct horizontal slider). Compared against the saved full
overhead image and re-laid out standby power, ground power/bus routing, generator
rows, equipment cooling, exit lights/signs/calls, wipers, hydraulic pump row, door
annunciators, recorder and cabin gauges. Moved window/probe heat and navigation
hardware toward the reference and removed the duplicate static VHF navigation
handle. Added position assertions for important live controls and shared-toggle
asset assertions. Existing oxygen controls remain available in unused navigation
space, but are prototype additions rather than photo-transcribed reference hardware.
Hydraulic LOW PRESSURE lenses now follow individual pump prerequisites; the cooling,
exit and sign controls store selections and animate, without a complete system backend.
Regenerated Blender/GLB/preview and the target comparison, inspected actual centre
browser views, and verified a runway switch and relocated supply switch changed
state with sound and no browser exceptions. 113 tests, typecheck and production build
pass; lint has two existing warnings. Remaining limitations include exact placard
transcription, real electrical/exit selector detents, functional reference-only
hardware, painted finish and several schematic/system simplifications. Do not
describe the full overhead as an exact or finished replica.
Captures: `assets/blender/inspection/lower-strip-unified-toggles.png` and
`assets/blender/inspection/overhead-reference-layout-cooling.png`.

### 2026-10-04 progress: reference-matched lower strip rebuild

User supplied a close-up of the original lower light/start strip and asked to match
that layout, not merely remove clutter. Re-authored the strip with a long ribbed
landing-light housing, two runway-turnoff switches, taxi and three-position APU
control, two ivory paddle starter selectors, central L/BOTH/R ignition slider,
and the five right-hand logo/position/anti-collision/wing/wheel switches. Dedicated
slot-mounted rounded handles replace the short round toggles for this strip only;
each switch has one physical handle, not the repeated illustrated positions.
The position switch combines navigation/strobe selections. Starter detents now
store AUTO/GRD/CONT/FLT (0/1/2/3), with only GRD cranking the starter. APU ON alone
does not start it: START begins startup, then the handle indicates ON when running.
Runway sides are independent selections (aggregate runway lamp output). Ignition
selection and taxi DIM are cockpit settings, not a detailed igniter/brightness model.
Rebuilt Blender/GLB/preview, opened a cropped lower-strip preview and actual centre
Chrome screenshot, and verified a runway-switch click changed state with audio and
no browser exceptions. 113 tests and typecheck pass; build passed earlier in this
iteration; lint has two existing warnings. Original reference style/layout is closer,
but exact typography, materials and hidden landing-switch behavior remain approximate.
Key artifacts: `assets/blender/inspection/lower-strip-reference-rebuild.png` and
`assets/blender/inspection/lower-strip-centre-reference.png`. Reload `/play` for new GLB.

### 2026-10-04 progress: overhead de-cluttering after user screenshot

User pointed out that the overhead was visually cluttered. The generator had a
second decorative bank of 14 bottom light switches on top of the live strip, static
engine-start knobs and duplicate detent/OFF/ON legends. Removed those, keeping the
live light, APU and starter controls. Also removed decorative copies of live flight-
control, window-heat, hydraulic, bleed, pack, pressurization, outflow and electrical
hardware, plus labels/gauges that overprinted their working counterparts. Retained
distinct reference-only hardware where it does not overlap a modeled control.
Regenerated source/GLB/preview, compared it with the saved overhead target, and opened
actual centre-seat Chrome captures including a zoomed lower-strip view. A live battery
click still worked with audio and no browser exceptions. 109 tests and typecheck pass;
lint reports only two pre-existing warnings. This is a de-cluttering pass, **not** a
claim that every remaining switch or placard exactly matches the photo; continued
reference fidelity and functionality audits remain open. Reload `/play` to fetch the
new GLB if a browser has cached the previous model.

### 2026-10-04 progress: centre development viewpoint

Added a third **CENTRE (DEV)** view at `[0, 1.16, 0.35]`, centrally above the throttle
pedestal and aimed forward at the front panel. It is a testing camera, not a third
crew seat. Added an in-cockpit captain/centre/FO switcher that preserves system state;
switching resets look direction to forward. Inspected an actual centre-view browser
screenshot and used local Chrome to verify switching FO → centre changes camera
position without runtime exceptions. 109 tests and typecheck pass; lint retains two
pre-existing warnings. Mouse-look, Alt-to-operate and wheel zoom still apply.

### Final scope clarification — 2026-10-03

The user clarified that the ground-operations prototype is **not** the finish line: the
project remains open until it is a visually faithful, fully interactive 737 cockpit simulator.
**This is a cockpit simulator, not a flight simulator. No flight dynamics, aircraft movement,
flyable route, or flight-to-landing scenario is required.** Every represented cockpit control
should respond to user input, animate appropriately, and produce consistent system and
display feedback where applicable. Unmodeled flight measurements must remain honestly
unavailable; do not fabricate airspeed, attitude, altitude, or position.
Do not equate passing tests, a good render, or completion of the current milestone with
completion of the project. "Perfect" requires explicit reference/variant and functional
acceptance criteria, plus demonstrated operation, not an unverified claim.

Remaining goal areas (this extends beyond the older, short-term Active Tasks):

- [ ] Establish the exact 737 variant, authoritative visual/system references, cockpit scope,
      and observable acceptance criteria; persist the missing front-panel target image.
- [ ] Match front panel, overhead, pedestal, CDUs, shell, yokes, pedals, materials, labels,
      lighting, proportions, and seated sightlines to those references; fix overlapping
      overhead decorative hardware and audit all visible controls.
- [ ] Audit every visible cockpit control and indication. Make operational hardware clickable
      or keyboard-operable, animate it, and show the resulting selection/status; include
      yokes, pedals, toe brakes, gear/autobrake selectors, CDUs and currently decorative
      switches. Clearly identify any equipment intentionally outside cockpit scope.
- [ ] Complete coherent cockpit system responses: power/standby buses, engine/APU start,
      fuel, hydraulics, bleed/air conditioning, pressurization, lights, warnings, radios,
      and related display/annunciator dependencies. Model only what cockpit operation needs;
      no aerodynamic or aircraft-motion backend is necessary.
- [ ] Make PFD/ND/standby/CDU and system displays react correctly to power, selectors,
      modes, available simulated inputs and failure states. Keep flight-derived values
      unavailable without a flight model; no invented readings to fill blank displays.
- [ ] Validate cold-and-dark power-up, engine start, panel operation, shutdown, power loss,
      faults, and control/indication agreement with automated tests and hands-on checks
      from both seats; compare visual fidelity with persisted references.

Current implementation remains a partial cockpit prototype; no flight dynamics or
end-to-end flight capability is needed for the stated goal.

### 2026-10-03 progress: pilot control input foundation

Added normalized pitch/roll/rudder and independent toe-brake inputs to shared state,
keyboard controls (W/S, A/D, Q/E, Z/X), and animation of both Blender-authored wheels
and pedal assemblies from that state. Opposing keys cancel; key release, window blur,
and loss of visibility return inputs to neutral. These are cockpit control positions,
not aerodynamic or braking simulation; that distinction is intentional. Unit tests cover
mapping, neutralization and clamping. 104 tests and typecheck/build pass; lint has
existing warnings. Local Chrome smoke checked that a wheel and toe-brake pivot move
and return to neutral on keyboard release with no browser exceptions; a screenshot
was opened, but pedal close-up/proportion review remains.

### 2026-10-03 progress: front-panel gear and autobrake selectors

The front-panel gear handle now cycles DOWN/OFF/UP with Shift-click reverse, moves
between modeled detents, and updates shared selection state. The formerly decorative
autobrake knob now cycles RTO/OFF/1/2/3/MAX and rotates with selection. The powered
lower systems display labels both as **SEL**, not measured gear position or braking
performance. Gear-status lamps remain dark because no gear-position source exists.
Regenerated the Blender source/GLB/preview and inspected the preview and powered Chrome
captures of both selector clicks; the clicks started audio, updated the canvas text,
and produced no runtime exceptions. 106 tests passed, typecheck/build passed; lint
has two pre-existing warnings. No aircraft motion or flight model added.

### 2026-10-03 progress: MCP course and standby baro

Bound both previously inert MCP course knobs to independent 0–359 selections and
numeric windows, separated standby BARO from captain/F/O EFIS baro, and removed the
duplicate inert V/S knob; the already-bound dedicated V/S wheel remains operable.
The standby display reflects its own baro while DC powered; MCP windows remain AC-gated.
Regenerated the front Blender/GLB/preview, inspected the render and powered Chrome
screenshots, and smoke-tested course, standby baro and V/S clicks with audio, updated
canvas text, and no browser exceptions. 107 tests pass; typecheck/build pass; lint
has two existing warnings. Further front-panel controls and overhead duplicates remain.

### 2026-10-03 progress: first-officer flight director and MCP overlap fix

Bound the FO F/D button independently from the captain switch. Each PFD now gates its
own FD and selected lateral/vertical mode annunciations; the shared MCP mode prerequisites
accept either powered flight director. This is cockpit mode feedback, not navigation or
flight guidance. Separated C/O, SPD INTV and ALT INTV button housings from the latching
buttons previously modeled at identical coordinates; added GLB spacing assertions.
Regenerated the front Blender/GLB/preview and inspected the preview and powered FO
Chrome screenshot; FO F/D click lit its PFD, played audio, and had no browser exception.
108 tests, typecheck and build pass; lint has two pre-existing warnings. The three
momentary buttons still need meaningful action; moving them does not make them functional.

### User's goal and latest direction

- Build a visually convincing, reference-matched Boeing 737NG cockpit with Blender-authored
  geometry rendered in the browser. The user repeatedly asks to continue refining until done.
- **Current priority: the FRONT / MAIN INSTRUMENT PANEL.** The user rejected the old sparse
  rectangular slab and supplied a second image showing the desired complete 737NG front elevation.
  They asked for online research into the real panel's details and a faithful rebuild.
- Their explicit additional requirement: **all front-panel data must agree with the overhead
  buttons/toggles and actual simulated state**. Do not fake readings to match a powered photograph.
- The last user request in this session was to prepare this handoff before closing the session.
  No new feature request is pending beyond continued reference fidelity / state accuracy.
- Do not claim "perfect", "finished replica", or visual correctness merely because tests pass.
  Open and actually inspect rendered image files after generating them.

### Current state and how to run

- Workspace: `/Users/skk/Desktop/Xen-SKK/Projects/737` (macOS). Stack: Next.js 16.3.0,
  React 19, R3F/Three.js, Zustand, TypeScript, Vitest, Blender Python asset generators.
- **The server is not currently reachable:** final handoff check of `http://localhost:3000/play`
  failed to connect. Start `npm run dev -- --hostname 0.0.0.0` as a background process, then
  verify `/play` responds. Do not assume a previous session's server survives.
- URL: `http://localhost:3000/play`; select CAPTAIN or FIRST OFFICER.
  Mouse movement looks around; Alt holds the view to operate controls; wheel zooms;
  Shift+Alt click decreases a rotary selection.
- Normal startup is cold and dark. Main displays/MCP/CDUs need **AC**, not just battery power:
  use ground power, or battery → start APU → wait for running → select APU generator.
- Follow root `AGENTS.md`: read the relevant local Next.js guide in `node_modules/next/dist/docs/`
  before code changes. This session read `01-app/03-api-reference/01-directives/use-client.md`.
- Changes are uncommitted. `git status --short` shows most project files/directories untracked,
  plus added `flake.lock` / `flake.nix`. Preserve existing work; do not reset/clean the tree.
  No commits were created in this session. Do not delete Blender backups indiscriminately.

### References and their availability

- **Overhead target is persisted:** `assets/references/overhead/full-overhead-target.png`.
  Ignore its watermark and illustrated duplicate ON/OFF lever positions: one physical lever per control.
- **Front target was a chat attachment, not saved as a workspace file.** No front-reference folder
  exists under `assets/references/` at handoff. The new session may need the user to save/re-attach
  that image for exact pixel comparisons. Do not confuse our generated preview with the target.
- Description of the supplied front target: nearly symmetrical, wide dark-grey 737NG MIP;
  black swept glareshield; MCP between two EFIS panels on top; fire/master caution clusters outboard;
  five large upper displays (captain PFD/ND, centre engine DU, FO ND/PFD); standby column between
  captain ND and engine DU; narrow gear column to engine DU's right; clocks at both outer edges;
  lower centre DU flanked by two CDUs; knee-level lighting/outlet panels. Captain PFD in the image
  has a blue/brown horizon, but this simulator has no attitude source to reproduce it honestly.
- Tried web search, `https://www.b737.org.uk/flightinsts.htm` (webfetch and curl), and SKYbrary.
  Searches returned no results / requests timed out or returned no content. **Online sources were
  not successfully consulted**, so do not claim externally verified aircraft accuracy.
- Desktop browser tool was disconnected. Local Chrome via `scripts/browser-smoke.mjs` works.

### Front-panel rebuild implemented this session

1. Completely replaced `scripts/blender/build_front_panel.py`. It now authors the contoured MIP,
   rear shroud and padded black glareshield, full MCP/EFIS row, caution clusters, five upper DUs,
   lower DU, standby/clock/gear columns, selector panels, fasteners, knee panels and air outlets.
   Uses explicit 2000-wide drawing coordinates, scale `.00046`, crew-facing Blender Y plane
   `FACE=-.902`, `x=(1000-u)*S`, `z=1.32-v*S`.
2. Regenerated `assets/blender/front-panel.blend`, `public/models/front-panel.glb` and
   `assets/blender/front-panel-preview.png`. Added deterministic painted-panel texture through
   `scripts/blender/paint_texture.py`, packed in the Blender file and embedded in the GLB.
3. Removed old PFD/ND placeholder geometry and straight obstructing glareshield from
   `scripts/blender/build_cockpit_shell.py`; regenerated shell `.blend` and `.glb`.
4. `src/cockpit/panels/SystemPanels.tsx` now excludes `mcp`, `efis-captain`, `efis-fo`,
   `engine-display`, `fuel-display`, `air-display` as well as already-replaced overhead panels.
   These older modules previously rendered on top of the front panel. **Do not remount them.**
5. Rewrote `src/cockpit/panels/FrontPanel.tsx`: one cloned scene, discovered display surfaces,
   independent canvas textures, shared state, actual `controlBinding` increments/clamps, supported
   rotary animations and status lamps. Unimplemented hardware has no false functional bindings.
6. Added `frontPanelData.ts` and `drawFrontDisplay.ts` next to `FrontPanel.tsx`.
   They replace the three old hard-coded textual status screens with instrument-style graphics.
7. Moved CDUs via `src/cockpit/panels/centre-console-layout.json`:
   captain `[.101,.995,.865]`, FO `[-.130,.995,.865]`, rotations `[64,180,0]`, scale `.42`.
   `CentreCdu.tsx` uses AC gating and `texture.flipY=true` to fix its inverted text.
8. Screen normals/UVs were verified through actual powered screenshots: Blender screen faces
   use reversed winding `(3,2,1,0)` toward +Y, Blender top V=1 (exporter flips V), and front
   CanvasTextures use `flipY=false`. Do not change these casually: initial versions were invisible
   or vertically inverted. CDU is a separate authored asset and intentionally uses `flipY=true`.
9. Latest final edit moved standby placard text slightly forward so it is visible above its plate;
   regenerated the front asset/preview successfully. Powered screenshots precede **only** that
   final tiny text-depth fix. FO screenshot also predates the last grain/spacing/yaw-damper refinements.

### Front-panel data contract — preserve this

- `frontPanelData(state)` consumes the SAME `overheadOutputs(state)` and `pumpHasPressure(...)`
  used by the overhead. Pressure, power, air and engagement prerequisites must not be re-invented
  independently in the drawing code.
- Main DUs/MCP/CDUs: derived AC power. Standby instrument/UTC clocks: derived DC power.
  Black screens when unpowered are intentional. Current electrical model is simplified: standby
  and bus-transfer switches do not yet implement complete real bus routing.
- N2 is the independently simulated two-engine spool state. Added shared `engineIndications`
  in `src/simulation/systems/instruments.ts` for **both** engines; `updateEngineDisplay` and the
  front panel now use it. Existing simplified N1/EGT/FF formulas are gated by engine running,
  fuel cutoff, tank contents and fire isolation. These are model outputs, not certified performance.
  FF is labelled PPH; tank quantities are kg. Removed unconditional displayed oil/vibration constants.
- Hydraulics: actual derived A/B pump prerequisites, currently 0/3000 PSI in this model.
  Air: APU/engine bleed, isolation, pack/trim prerequisites; cabin temperature/altitude from state.
  Pump pressure requires selection + AC + a nonempty tank; tank totals derive from state.
- MCP numbers show selections; mode lights show **derived active** states. Alt-click operates
  supported controls; Shift reverses increments. Speed test verified 250 → 255 on-screen.
- The small upper instrument is now **YAW DAMPER**, not brake pressure: it shows derived Y/D
  ON/OFF. Flap centre reads **SELECTED** detent, not a measured surface position. Clocks use UTC.
- There is **NO flight dynamics/navigation solution**. PFD/ND attitude, airspeed, altitude, heading,
  and map show flags/dashes even after IRS alignment. Do not invent a horizon, current heading,
  or route to make the screenshot look fuller. Baro/range/selected speed/altitude are real selections.
- Lower DU is a prototype systems-summary page, not the exact Boeing lower-DU layout.
  Analog clock/flap/yaw instrument faces are approximations with digital centres. RMI is INOP.
  Landing gear and autobrake now store selections; source selectors and several
  reference-only buttons remain decorative.

### Overhead and other prior requirements — still relevant

- `ReferenceOverhead.tsx` owns the unified overhead and separate six-pump fuel insert.
  Generator: `scripts/blender/build_reference_overhead.py`; fuel generator:
  `scripts/blender/build_fuel_pump_reference.py`; shared rounded levers: `toggle_geometry.py`.
- Keep the existing rounded sockets/stems/ivory tips and one physical lever per control.
  Avoid the previous strategy of repeatedly adding guessed hardware without reading the render.
- **Historical overhead regression:** overlapping static copies of live controls existed
  in the 2026-09-29 version. The 2026-10-04 de-cluttering pass removed those duplicates,
  oversized hydraulic gauges and the extra bottom-light bank. Remaining reference-only
  hardware and warning legends still need careful per-component fidelity/function audits.
  Tests now assert absence of major duplicate groups, but cannot prove full visual accuracy.
- `STATIC_TOGGLE_WINDOW_HEAT_2/3` remain reference-only side-window switches;
  the former `STATIC_TOGGLE_LIGHT_12` no longer exists after the de-cluttering pass.
- Overhead placement: `[0,1.55,.55]`, tilt `116.565°`, depth scale `.72`, authored `.40 × .398`.
  Fuel insert placement in the overhead is `[-.156,-.090,.020]`, X scale `.95`.
  Generate fuel first, then overhead; preview imports fuel only after overhead export.
- Keep windshield glazing visible between overhead and main panel. Camera eyes remain
  captain `[.18,1.32,.55]` and FO `[-.18,1.32,.55]` in `CockpitCamera.tsx`.
- Both yokes were moved forward `.02` source units; pedals were deliberately left in place.
  Yokes/rudder/toe brakes now follow cockpit input state; no aircraft motion is modeled.
  Keep original static backdrop on disk but unmounted.

### Verification and reproducible commands

- Full suite: **67 tests passed, 15 files** during this session. After the later front refinements,
  targeted `assets.test.ts` + `frontPanelData.test.ts`: **14 passed**. The final placard-depth-only
  regeneration happened after those tests; no simulation/runtime code changed after final build.
- `npm run build` passed (Next.js compilation + TypeScript). Last lint: **0 errors, 2 existing
  warnings** (`OverheadPanel.tsx` unused `pos`, `instruments.ts` type-only `AT_MODES`).
- Actual Chrome powered captain and FO checks: no runtime exceptions. Named MCP speed click
  started control audio and rendered `255`. Several screenshots were opened and visually inspected.
- New six-case `src/cockpit/panels/frontPanelData.test.ts` covers AC/DC transitions and blackout,
  APU fire power loss, hydraulic prerequisites, bleed/isolation/packs, empty fuel pump pressure,
  asymmetric engine start/throttle/cutoff/fire, IRS-without-flight-data and rendered state changes.

```sh
# Start server separately in background, then use the following as needed.
npm run dev -- --hostname 0.0.0.0
blender --background --python scripts/blender/build_front_panel.py
blender --background --python scripts/blender/build_cockpit_shell.py
npm test
npm run build
npm run lint

# Run Chrome smoke commands SEQUENTIALLY: all use debugging port 9233.
SMOKE_FRONT_POWER=1 SMOKE_X=1010 SMOKE_Y=720 SMOKE_SCREENSHOT=assets/blender/inspection/front-captain-powered.png node scripts/browser-smoke.mjs
SMOKE_FRONT_POWER=1 SMOKE_SEAT=FO SMOKE_X=590 SMOKE_Y=720 SMOKE_SCREENSHOT=assets/blender/inspection/front-fo-powered.png node scripts/browser-smoke.mjs
SMOKE_FRONT_POWER=1 SMOKE_CONTROL_ID=selectedSpeed SMOKE_X=1010 SMOKE_Y=720 SMOKE_EXPECT_TEXT=255 SMOKE_SCREENSHOT=assets/blender/inspection/front-speed-interaction.png node scripts/browser-smoke.mjs

# Overhead assets/comparison, only when working on that area:
blender --background --python scripts/blender/build_fuel_pump_reference.py
blender --background --python scripts/blender/build_reference_overhead.py
sh scripts/compare-overhead.sh
```

`SMOKE_FRONT_POWER=1` injects a DevTools hook only into the isolated smoke browser, finds the
real Zustand snapshot in React roots, turns on ground power/hydraulic A electric pump/left-forward
fuel pump. `SMOKE_CONTROL_ID` projects a named live control into screen space before clicking.
There are no production demo-state/testing globals. Smoke uses local Chrome, not desktop browser tools.

Useful artifacts: `assets/blender/front-panel-preview.png` (straight-on geometry, dark screens),
`assets/blender/inspection/front-captain-powered.png`, `front-fo-powered.png`,
`front-speed-interaction.png`, and historical `front-captain.png` (earlier revision).
Latest captain screenshot includes the successful speed click, so MCP IAS reads **255**.
Detailed implementation notes: `docs/front-panel-rebuild.md`.

### Recommended next-session sequence

1. Read this handoff, `docs/front-panel-rebuild.md`, relevant `AGENTS.md` / Next.js docs.
2. Start local site; inspect latest front images and the runtime in both seats. If exact matching
   is the task, obtain/persist the user's front target and successfully research the intended variant.
3. Compare crops and fix specific demonstrated differences: instrument face shapes, selector
   arcs/legends, gear/standby details, textures, and any remaining overlaps. No guessed bulk additions.
4. Preserve single ownership and shared data dependencies. Test overhead changes against front
   readings, including off/unpowered/fault states; clearly distinguish selected from active/measured.
5. If returning to the overhead, audit the decorative duplicates described above before adding detail.
6. Regenerate only affected assets, open actual outputs, run relevant checks, update this handoff.

## Overview
This file tracks progress across multiple sessions for the **737 Cockpit Simulator** project at `/Users/skk/Desktop/Xen-SKK/Projects/737`.

## Project Context
**737 Cockpit Simulator** - A browser-based cockpit systems prototype built with:
- Next.js 16.3.0 (App Router)
- React 19.2.8
- React Three Fiber 9.7.0 / Three.js 0.185.1
- Zustand 5.0.14 for state management
- TypeScript, Vitest, ESLint, Tailwind CSS 4

### Current Milestone
Blender-authored cockpit enclosure, unified overhead with separate fuel insert, rebuilt main instrument panel and CDUs, plus catalog-driven pedestal controls. The older catalog has historical replacement modules; not all are mounted because unified assets now own those areas.

| Area | Implemented Modules |
|------|---------------------|
| **Overhead** | Electrical, fuel pumps, hydraulics, bleed air, air conditioning, pressurization, anti-ice, window/probe heat, flight controls, exterior/panel lighting, engine start, oxygen, IRS |
| **Main Panel** | Rebuilt MCP/EFIS, five upper DUs and lower DU, overhead-driven engine/systems indications; PFD/ND unavailable-data graphics until flight simulation exists |
| **Pedestal** | Throttle/flap/speed-brake quadrant, engine fuel cutoff, fire isolation/test, COM/NAV tuning and frequency transfer, audio selections, transponder, trim/parking brake |
| **CDU** | Keyboard scratchpad, validated origin/destination/cruise-altitude entry, route storage |

**Current milestone scope, not final project scope**: Simplified ground-operations prototype. No flight dynamics, navigation database, FMC legs/VNAV/LNAV, radio audio, weather radar, or live PFD/ND flight instruments.

### Key Files & Structure
- **State**: `src/store/aircraftStore.ts` (Zustand store)
- **Simulation**: `src/simulation/systems/` - electrical, engines, fuel, flightControls, overhead, lighting, instruments, APU, FMC
- **Panels**: `src/cockpit/panels/` - OverheadElectricalPanel, OverheadFuelPanel, FrontPanel, CentreCdu, SystemPanels
- **3D Scene**: `src/cockpit/CockpitScene.tsx`, `src/cockpit/CockpitModel.tsx`
- **Camera**: `src/camera/CockpitCamera.tsx`
- **Blender Assets**: `assets/blender/*.blend` → `public/models/*.glb`
- **Panel Catalog**: `src/cockpit/panels/overhead-panels.json`

## Session Log

### Session 1 - Initial Setup
- **Date**: 2026-09-28
- **Goal**: Create project.md for cross-session memory
- **Status**: Completed
- **Notes**: Project tracker initialized. Discovered existing 737 Cockpit Simulator codebase with Next.js + R3F + Blender pipeline.

### Session 2 - Startup power-loss handling
- **Date**: 2026-09-28
- **Status**: Completed
- **Notes**: APU startup now aborts if the electrical bus loses power; ground power can sustain an already-starting APU after battery disconnection. Added regression coverage. All 54 tests, typecheck, and production build pass; lint still reports five pre-existing warnings.

### Session 3 - Blender-authored flight controls
- **Date**: 2026-09-28
- **Status**: Implemented; detailed visual review pending
- **Notes**: Removed the inherited cockpit backdrop from the rendered scene, retaining its source files. Added reproducible Blender-generated captain/F/O yokes and dual rudder pedals with toe brakes, named pivots, source references, and asset tests. Browser smoke captures show the new yoke and no runtime exceptions; pedal close-up and proportions still need review. These controls are visual-only; removal of the old backdrop also removes windows, floor and framing. 55 tests, typecheck, and build pass; five existing lint warnings remain.

### Session 4 - Authored cockpit shell
- **Date**: 2026-09-28
- **Status**: Implemented; visual-detail iteration remains
- **Notes**: Replaced the missing static backdrop with a reproducible Blender-authored enclosure: windows and frames, ceiling, floor, front carrier, pedestal surround, seats, sidewalls, rear partition, and four unpowered PFD/ND bezels. Browser front/overhead/down smoke captures show the shell around the modules without runtime exceptions. Added asset contract test and build instructions. No live exterior scenery or flight display data.

### Session 5 - Reference-guided overhead
- **Date**: 2026-09-28
- **Status**: Implemented; proportion/detail iteration remains
- **Notes**: Replaced scattered overhead plates with a single Blender-generated panel modeled after the supplied overhead photograph. Retained existing electrical, fuel, IRS, lighting, heat, bleed, hydraulic, pressurization and start bindings. No unmodeled switches presented as functional. 57 tests pass, browser overhead click plays sound, no browser runtime exceptions.

### Session 6 - Remove centre-panel blocker
- **Date**: 2026-09-28
- **Status**: Completed
- **Notes**: Identified `Front main panel` in the authored front GLB as the raised rectangle obscuring the centre stack. Removed it from the Blender generator and regenerated the asset. Positioned the three screen roots at instrument height, made their housings shallow and crew-facing, and stopped cloning the entire front scene once per display. Browser smoke shows the centre stack unobstructed. 58 tests and production build pass; lint has two pre-existing warnings.

### Session 7 - Overhead visual fidelity pass
- **Date**: 2026-09-28
- **Status**: Implemented; not an exact aircraft replica
- **Notes**: Revised the unified overhead palette, section proportions, rocker/toggle/rotary hardware, red disconnect guards, amber/blue advisory lenses, dark meter/gauges and screws toward the supplied reference. Added a reproducible orthographic preview. Supported controls stay bound; newly added reference-only details are not clickable. Asset contract tests cover decorative/noninteractive parts. Further photo-matched typography and exact switch inventory still require separate system modeling.

### Session 8 - Overhead lever and yoke placement pass
- **Date**: 2026-09-28
- **Status**: Completed for requested iteration
- **Notes**: Replaced button-like overhead toggle tips with projecting ivory levers and added generator/side-window rocker detail without fake control bindings. Shifted captain and F/O yoke columns/wheels 0.02 source-model units forward while keeping pedals fixed. Updated asset contract assertions and visually checked the seated overhead and yoke views.

### Session 9 - Photo-guided fuel pump insert
- **Date**: 2026-09-28
- **Status**: Implemented; detailed reference comparison remains iterative
- **Notes**: Created a separate Blender fuel-panel GLB and orthographic preview matching the supplied top gauge/valve lamps, centre crossfeed routing and two pumps, lower four wing pumps and amber low-pressure lenses. One lever per pump, with all six controls and low-pressure indicators connected to existing fuel state. Crossfeed and temperature are visual-only. Recessed the old fuel zone of the unified overhead to avoid duplicate controls and mounted the insert flush in the scene.

### Session 10 - Full overhead reference pass
- **Date**: 2026-09-28
- **Status**: Implemented visual pass; not a literal aircraft/system replica
- **Notes**: Re-laid out the complete overhead to match the supplied full-panel image's near-square footprint and column hierarchy. Added window-heat indicator rows, flight-control/engine cautions, electrical metering, generator and wiper hardware, pressurization readouts, voice-recorder and gauges, denser legends and subtle wear. Composited the separate fuel insert into the Blender preview only; runtime has no duplicate fuel switches. Existing bindings remain authoritative. Reference-only equipment is inert, with green electrical digits gated by AC power.

### Session 11 - Windshield clearance and switch profile
- **Date**: 2026-09-28
- **Status**: Implemented, further source-photo matching needs a persistent copy of the attachment
- **Notes**: Raised and moved the overhead aft with a shallower front-to-back footprint, moved its ceiling carrier clear of the control face, and validated the windshield gap from both seats. Used the existing Blender lathed toggle model for all overhead and fuel pump levers instead of box stems and square handles; adjusted the pivot angle and kept live state changes. Clipped the bottom light strip's corners. Saved assembled and seated inspection renders and a comparison checkpoint in `docs/overhead-image-comparison.md`. The original user image is attached to the conversation but is not present as a repo file.

### Session 12 - Persisted overhead target and adult eye height
- **Date**: 2026-09-28
- **Status**: Iterative comparison in progress, not pixel-identical
- **Notes**: User saved the complete reference at `assets/references/overhead/full-overhead-target.png`. Raised both seat camera positions from 1.22 to 1.32, checked straight-ahead and overhead views, and iterated the generated panel against a side-by-side image at `assets/blender/inspection/overhead-target-vs-render.png`. Added photo-guided alternate-flaps, circuit breaker, heat/ice/hydraulic cautions, air-conditioning selector scales, recorder lights, electrical bus traces and lower light/start hardware; brightened pale inserts and used dark print on them. Existing live bindings remain intact; new reference-only parts are noninteractive. Further detail/material matching remains.

### Session 13 - Electrical, pressurization and painted-finish pass
- **Date**: 2026-09-29
- **Status**: Visual comparison advanced; fine reference transcription remains
- **Notes**: Widened the full authored face to near-square proportions and refitted the fuel insert/carrier. Reworked the electrical source selectors as ivory paddles on a raised routing plate, added circled gauge scales and voice/call detail, and rebuilt the pressurization row with a supported MANUAL annunciator, readout surrounds, top/bottom selectors, cutout slab and altitude chart. Generated six deterministic painted textures embedded in the source and runtime GLBs without baking the reference photo or duplicate switch states. Tuned the runtime surface brightness from both seats. `scripts/compare-overhead.sh` regenerates the persisted side-by-side checkpoint.

### Sessions 14–15 - Overhead additions and front-panel rebuild
- **Date**: 2026-09-29
- **Status**: Front rebuild implemented and verified; exact reference fidelity remains incomplete.
- **Notes**: Earlier overhead iterations added overlapping decorative hardware; see the authoritative handoff rather than treating the old "detail pass" as complete. User shifted focus to the front panel with a supplied target and required overhead-consistent data. Rebuilt front geometry/runtime, removed duplicate modules, repositioned CDUs, added shared two-engine indication logic and six integration tests. 67 tests and production build passed; actual powered captain/F/O and MCP interaction checks succeeded. User requested durable handoff before closing the session.

---

### Session 16 - Systems realism pass (2026-12-10)
- **Goal**: Finish the "not done yet" list: autopilot trim and split-yoke switches, fire detection, oxygen supply, doors/recorders/calls, TR and load logic, APU fuel use, IDG guards, real timings and IRS alignment, clickable reference hardware.
- **Status**: Done and verified (372 unit tests, 40 sequence checks + 3 skipped, typecheck, lint, build, live browser audit including new physical clicks). Nothing committed.
- **Notes**: Details in `docs/systems-realism-pass.md`. New instructor station overlay (`src/components/game/InstructorStation.tsx`). Browser audit now uses `localhost` (Next 16 blocks dev assets from `127.0.0.1`). Still needs outside data: real 737 recordings and calibrated panel/seat/yoke dimensions; meter amps and oxygen flow are estimates.

## Active Tasks
### Front-panel rebuild — 2026-09-29
- Rebuilt the main instrument geometry against the user's front-elevation image: contoured glareshield, full-width MCP/EFIS, five upper DUs, lower DU, standby/gear columns and knee panels.
- Removed duplicate runtime front modules and shell placeholder screens; repositioned both CDUs beside the lower DU.
- Added shared overhead-driven display data and independent engine indications; flight data without a simulation source uses unavailable flags.
- Verified powered captain/F/O views and MCP speed interaction. See `docs/front-panel-rebuild.md` for reproducible inspection and explicit remaining fidelity limits.

| Task | Status | Priority | Notes |
|------|--------|----------|-------|
| Create project.md | ✅ Done | High | Initial setup for session tracking |
| Fix overhead panel duplication | ✅ Done | High | Removed duplicate OverheadPanel component |
| Match front-panel reference and preserve overhead-driven data | In progress | High | Main rebuild complete; remaining fidelity limits and next actions are documented at the top |
| Audit overhead decorative duplicates | In progress | High | Removed major overlapping groups; continue reference/detail review of remaining hardware |
| APU start power-loss handling | ✅ Done | Medium | Abort startup when bus power drops |

## Completed Tasks
| Task | Completed Date | Session |
|------|----------------|---------|
| Create project.md | 2026-09-28 | 1 |
| Remove duplicate OverheadPanel | 2026-09-28 | 1 |
| Abort APU startup on electrical power loss | 2026-09-28 | 2 |
| Remove old backdrop and generate dual yokes/pedals | 2026-09-28 | 3 |
| Author replacement cockpit enclosure | 2026-09-28 | 4 |
| Rebuild overhead as one reference-guided panel | 2026-09-28 | 5 |
| Remove raised front-panel blocker and duplicate display scenes | 2026-09-28 | 6 |
| Improve overhead levers and shift both yokes forward | 2026-09-28 | 8 |
| Build photo-guided six-pump fuel insert | 2026-09-28 | 9 |
| Re-layout full overhead from supplied photo | 2026-09-28 | 10 |
| Clear windshield opening and reuse Blender toggle profile | 2026-09-28 | 11 |
| Persist reference, raise seat eyes and refine overhead against it | 2026-09-28 | 12 |
| Refit near-square overhead, electrical/pressurization detail and procedural finish | 2026-09-29 | 13 |
| Comprehensive overhead detail pass against stored reference | 2026-09-29 | 14 |
| Rebuild front geometry, eliminate duplicate front modules, bind shared readouts and verify MCP interaction | 2026-09-29 | 15 |

## Key Decisions & Context
- Using project.md as the central memory store for all sessions
- Each session should update this file with progress, decisions, and next steps
- Project uses Blender-authored GLB assets with named `CTRL_*` objects for control binding
- Current simulation is ground-operations only (cold-and-dark startup sequence); the final goal is a fully working cockpit simulator.
- No git commits yet - initial state

### Fixed Issues (Session 1)
- **Duplicate OverheadPanel**: Both `OverheadPanel` (generic `overhead-panel.glb`) and `SystemPanels` (individual panels from `overhead-systems.glb`) were rendering simultaneously, causing visual duplication. Removed `OverheadPanel` from `Cockpit.tsx` since `SystemPanels` already renders all 29 panels from `overhead-panels.json`.
- **Dark overhead panel lighting**: Increased ambient light (0.3→0.6), hemisphere light (0.3→0.5), directional light (1.1→1.5), and added 3 point lights specifically for the overhead panel area.
- **Missing panel labels**: Added emissive materials to `LBL_` and `ANN_` meshes in SystemPanels, OverheadElectricalPanel, and OverheadFuelPanel so labels are visible like backlit cockpit panels.
- **Panel titles**: Added canvas-based title labels to each SystemPanel (e.g., "HYDRAULIC PUMPS", "BLEED AIR", etc.).

## Next Steps
- [ ] Continue front-panel reference fidelity work using the authoritative handoff above
- [ ] Persist front reference attachment and obtain accessible online variant references
- [ ] Audit/fix overlapping decorative overhead hardware against its saved target
- [ ] Review pedal placement and yoke proportions in both crew seats (initial browser smoke succeeded)
- [ ] Refine shell materials, shading and proportions against 737-NG photo references
- [ ] Review unified overhead labels and control spacing at seated and close-up zoom against the supplied image
- [x] Bind wheel, rudder and toe-brake pivots to pilot input state (keyboard and animation)
- [ ] Inspect pedal movement/proportions close-up from both seats; audit the rest of the cockpit for inert hardware
- [ ] Identify bugs, missing features, or improvements needed
- [x] Implement the documented standby/bus-transfer electrical behavior (TR, cross-tie, load shed; session 16)
- [ ] Obtain licensed 737 sound recordings and calibrated pedestal/yoke/seat references (needed to replace synthesized sounds and estimated placements)
- [ ] Address the two existing lint warnings (see current handoff; older logs had five)
- [ ] Set up git history / initial commit (with user approval)

## Session Handoff Template
When ending a session, update:
1. **Session Log** - Add entry with date, goal, status, notes
2. **Active Tasks** - Update status, add new tasks
3. **Completed Tasks** - Move finished tasks here
4. **Key Decisions** - Record important choices
5. **Next Steps** - Clear action items for next session

---

*Last updated: 2026-12-10*
