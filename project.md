# 737 Cockpit — project tracker

Living document for the active development phase. **Update it after every prompt
that changes anything**: add a changelog entry (newest first) and adjust the
current-state, known-issues and next-steps sections. History before 2026-12-10 is
archived verbatim in [`docs/project-history.md`](docs/project-history.md).

---

## 1. Snapshot

| | |
|---|---|
| What | Browser 737NG flight deck: ground operations from cold and dark, no flight dynamics |
| Stack | Next.js 16.3 (Turbopack) · React 19 · React Three Fiber 9 · three 0.185 · @react-three/postprocessing 3 · zustand · Blender-built GLBs |
| Live | https://737-cockpit.vercel.app (Vercel project `sahilkks-projects/737-cockpit`) |
| Repo | `git@github.com:sahil-kk/737-cockpit.git`, branch `main` (local branch `master` tracks `origin/main`, `push.default upstream`) |
| Last deployed commit | `fc4efb3` (2026-12-11) |
| Tests | 404 unit · 40 sequence checks (3 skipped) · live browser audit incl. 29 physical-click checks — all passing |

## 2. Working rules

- **project.md is updated every prompt** (see top). Keep README startup steps and `docs/*.md` consistent in the same turn.
- **Ask before** committing, pushing or deploying unless the user has just said to.
- Never leave a dev server running; browser audits on port 9233 run one at a time.
- This Next.js has breaking changes: read `node_modules/next/dist/docs/` before Next-specific code (AGENTS.md).
- Physical sizes come from `assets/references/centre-console/737-homebuilder-measurements.pdf` (markuspilot sheet, ±10 mm, not Boeing data); overhead layout from `assets/references/overhead/full-overhead-target.png`.

### Run, verify, deploy

```bash
npm run dev                        # http://localhost:3000 → Play
npm run check                      # unit + sequences + typecheck + lint + build
npm run test:browser-sequences     # live audit; needs npm run dev on localhost:3000
OVERHEAD_SKIP_PREVIEW=1 blender --background --python scripts/blender/build_reference_overhead.py
blender --background --python scripts/blender/build_flight_controls.py
npx vercel@latest deploy --prod    # uni Wi-Fi (Fortinet) blocks vercel.com: use a VPN
```

Vercel's GitHub integration is **not** connected, so pushes do not auto-deploy. `vercel git connect` fails with "Failed to connect sahil-kk/737-cockpit": the Vercel GitHub app needs access to the repo, granted by the owner in GitHub → Settings → Applications → Vercel (or Vercel dashboard → Project → Settings → Git).

## 3. Current state

**Systems (simulated):** electrical (battery charge, ground power, APU gen per transfer bus, engine gens, TR1–3, DC cross-tie, load shed, meters), APU (60 s start, fuel burn, protective shutdown), engines (GRD start ~45 s to 60% N2), fuel (pumps, crossfeed, suction feed), bleed/packs/isolation, hydraulics, fire detection/extinguishing, oxygen, IRS (latitude-timed alignment, position via CDU INIT REF), doors/flight-deck lock, calls, CVR/FDR, split yoke trim, AP trim/CWS, radios (VHF COMM 1–3, NAV 1–2, ADF tuning and transfer), both audio panels, weather radar selections, cargo fire detection/extinguishing (dual loops, test, single bottle), EVAC command/horn shutoff, pedestal light dimmers, transponder, aileron/rudder trim, APU EGT gauge, instructor station (incl. cargo smoke and loop faults).

**Visual:** overhead labels checked against the target image; aft pedestal built as NG modules (VHF COMM 1–3, NAV 1–2, ADF, 2 ACPs, WXR, ATC, cargo fire, trim, door lock, lighting, EVAC); yokes/columns/pedals at true scale; throttle quadrant at true height, dark grey; red T-handle fire switches; cream sidewalls and ceiling with tiller, O2 mask boxes, window cranks, EFB mounts, eyeball vents and dome lights; IBL lighting; loading screen.

**Cold-start procedure (verified in sim):** BAT ON → GRD PWR ON → IRS NAV → APU START (60 s) → both APU GEN ON (spring-loaded: click ON) → GRD PWR OFF → APU BLEED + ENG BLEEDS ON, packs OFF, isolation AUTO → ENG 2 GRD, start lever IDLE at ~20% N2 → ENG 1 same → GEN 1/2 ON → APU off.

## 4. Changelog (newest first)

### 2026-12-11 · Session 18

| # | Change | Why | Key files | Commit | Verified |
|---|---|---|---|---|---|
| 25 | **Main panel and pedestal fixes.** Green F/D **MA** lights beside both F/D switches (new outputs `fdMasterCaptain`/`fdMasterFo`; simplified: captain is master whenever its F/D is on). **N1 SET** (2/1/AUTO/BOTH) and **SPD REF** (AUTO/V1/VR/WT/VREF/80/SET) ring legends engraved. **FUEL FLOW** (USED/RATE/RESET toggle) and **MFD ENG/SYS/C/R** moved off the F/O lower panel onto a centre strip just under the MIP rail, above the lower DU (lower DU moved down 32 units, now 165 tall). ATC panel: **ATC 1/2** and **ALT SOURCE 1/2** sideways selectors (`xpdrAtc`, `xpdrAltSource`; stored only). Quadrant: **green takeoff band** beside the stab-trim scale, 2.5–8.5 units (representative) | User: "fix 1 and 2" (main panel list) | `build_front_panel.py`, `front-panel.glb`, `build_throttle_quadrant.py`, `throttle-quadrant.glb`, `overhead.ts`, `PedestalCabinPanels.tsx`, `mainPanelAdditions.test.ts` | `fc4efb3` | 404 unit, 40 seq, tsc, lint, build, Blender render crops, live quadrant view |
| 24 | **Graphics: time of day, panel lighting, wear, curved walls.** New **TIME** button (DAY/DUSK/NIGHT, saved in localStorage `timeOfDay`; presets in `timeOfDay.ts`): sun/moon direction, colour and strength, sky or plain night background, haze, ambient/hemisphere and the deck fill lights all follow it. After dark: engraved legends glow warm white (scaled by the PANEL knob), three glareshield flood spotlights aimed down at the MIP, terminal windows lit, flood masts glow and throw light pools on the apron (decals, not lights: unshadowed lights shone through the fuselage into the deck). **Surface wear** (`SurfaceWear.tsx`): shader patch with world-space noise (no UVs needed) for fabric grain on seats, worn rubber, non-slip floor, mottled paint and liner; 305 materials patched before shader warm-up. **Curved sidewalls:** the lower walls under the windows and the aft lower wall are now smooth grids bowing outward 55 mm (by eye); the side-console shelf follows the curve | User: "fix 1" (graphics list) | `timeOfDay.ts`, `CockpitGraphics.tsx`, `Cockpit.tsx`, `CockpitScene.tsx`, `AirportScenery.tsx`, `SurfaceWear.tsx`, `build_homebuilder_airframe.py`, `cockpit-shell.glb` | `fc4efb3` | tsc, lint, build, live day/dusk/night views, seat close-up |
| 23 | **Loading fixed.** Cause: a second Suspense boundary inside `Cockpit.tsx` let the "ready" signal fire before the panel models were in place, so the overlay lifted onto bare scenery and the cockpit popped in. Now one boundary; after mount the scene **pre-compiles every shader** (`gl.compileAsync`) and renders 4 frames before the overlay fades. New loading screen: dimmed, slowly drifting photo of the finished deck, PRE-FLIGHT checklist (download n/23 → assemble panels → prepare shaders → warm up displays), a bar that keeps creeping inside slow steps, rotating usage tips. Home page prefetches the 8 cockpit GLBs so PLAY finds them cached | User: loading bar finishes, then the cockpit forms around you | `CockpitScene.tsx`, `Cockpit.tsx`, `LoadingOverlay.tsx`, `globals.css`, `page.tsx`, `public/images/loading-cockpit.jpg` | `fc4efb3` | Cold load (headless, throttled 20 Mbps): overlay stays until fully built, no half-built frames; warm load ~2.5 s to ready in the preview |
| 22 | **GitHub repo presentation.** Repo description set to one line (finally: "✈️ A fully interactive Boeing 737 cockpit simulator that runs right in your browser. No install, just open and play."), homepage, 12 topics. README live-demo link, new hero screenshot, test badge 401 | User: "the repo looks empty from outside" | `README.md`, `docs/images/cockpit-centre.jpg` | `8559c07` | `gh repo view` |

### 2026-12-10 · Session 17

| # | Change | Why | Key files | Commit | Verified |
|---|---|---|---|---|---|
| 21 | **Throttle quadrant matched to the ATA 737-800 photo** (`assets/references/centre-console/737-800-ata.jpg`, after the user flagged it): body back to Boeing blue-grey (the #15 near-black came from a dim video frame); thrust knobs light grey, longer spools nearly meeting in the middle, black 1/2 numerals; reverse levers now small grey handles just forward of the knobs; smaller TO/GA switches; flap/speed-brake handles light grey; start levers grey with black knobs in dark slots; STAB TRIM cutout panel moved to the aft right (MAIN ELECT / AUTO PILOT, red guards); speed-brake/flap slots shortened. All deck legends (SPEED BRAKE detents, FLAP 1–40, stab trim units, IDLE/CUTOFF, ENG START LEVERS, STAB TRIM, HORN CUTOUT) are now bold canvas decals lying on the curved deck instead of thin 3D text that sank into it | User screenshot: "looks so off… labels not clear, throttle is diff, check colors" | `build_throttle_quadrant.py`, `throttle-quadrant.glb`, `ThrottleQuadrant.tsx` | `7c3ab70` | 401 unit, 40 seq, tsc, lint, live centre view vs photo |
| 20 | **Airport gate scenery** (`AirportScenery.tsx`, all procedural and generic): terminal 30 m ahead with glazed departure level (canvas curtain-wall texture), concrete ramp level with doors, roof overhang, GATE 12 board and stand docking display; apron-drive jet bridge from a rotunda to the L1 door (ribbed tunnel, glazed strip, drive bogie, cab); three generic narrowbodies (no liveries, plain coloured tails) at the adjacent gates; GPU, pushback tug, baggage tractor + carts, cones; four flood-light masts; distant control tower. Lead-in line now ends at a stop bar; red stand-boundary lines; service road along the terminal. Scenery excluded from shadow casting | User: "add airport scenery" | `AirportScenery.tsx`, `CockpitGraphics.tsx` | `6f786ea` | 401 unit, 40 seq, tsc, lint, `npm run build`, captain/FO views; fps not reliably measured (preview pane kept going hidden) |
| 19 | **Graphics realism pass.** New `CockpitGraphics.tsx`: low morning sun from the captain side (+x, ~30°) with soft shadow maps — roof shades the deck, sun patches and window-frame shadows through the panes (shadow map refreshed every 20 frames; glass, screens and <1 cm parts don't cast); outside world = atmospheric sky, 300 m concrete apron (procedural slab texture), yellow taxi centreline under the nose, apron edge lines, grass to the horizon, distance haze; floor 2.6 m above ground (estimate). Post-processing (`@react-three/postprocessing` + `postprocessing` added): N8AO ambient occlusion, bloom on lamps/display text, ACES tone mapping. Flat ambient lowered (0.4→0.28). Windshield glass tinted with reflections. Yoke checklist cards printed (generic text). **GRAPHICS HIGH/LOW** toggle in the view bar (saved in localStorage). Camera far plane 100→3000 m | User: "make this more like a real one, graphics and colours" | `CockpitGraphics.tsx`, `CockpitScene.tsx`, `Cockpit.tsx`, `CockpitShell.tsx`, `FlightControls.tsx`, `package.json` | `6f786ea` | 401 unit, 40 seq, tsc, lint, `npm run build`, live views; fps in the embedded preview: LOW 48, HIGH ~24–29 |
| 18 | **Control audit part 2 (overhead, aft pedestal, quadrant).** Overhead vs `full-overhead-target.png` (render regenerated; it was stale from Oct): layout/legends match; fixed window-heat PWR TEST (now a spring-loaded toggle that tilts while held, was a push button), POSITION switch OFF legend moved to the right, round guard rings on CAB/UTIL and IFE/PASS SEAT. Pedestal: transponder selector now the NG ATC/TCAS six positions TEST/STBY/ALT RPTG OFF/XPNDR/TA ONLY/TA/RA (default STBY; replies from ALT RPTG OFF up, `transponderReplying`). Quadrant: TO/GA switches and A/T disengage switches (live: releases A/T ARM) on the thrust levers; STAB TRIM CUTOUT labelled MAIN ELECT / AUTO PILOT with red guards; speed-brake DOWN/ARMED/FLIGHT DETENT/UP legends, ARMED just aft of DOWN; HORN CUTOUT button. **Bug fixed:** flap and speed-brake levers travelled backwards (flaps extended forward, speed brake DOWN shown aft) | User: "continue audit" | `build_reference_overhead.py`, `reference-overhead.glb`, `referenceOverheadBindings.ts`, `ReferenceOverhead.tsx`, `transponder.ts`, `AircraftState.ts`, `overhead.ts`, `aircraftStore.ts`, `controlBinding.ts`, `PedestalCabinPanels.tsx`, `build_throttle_quadrant.py`, `throttle-quadrant.glb`, `ThrottleQuadrant.tsx`, tests | `6f786ea` | 401 unit, 40 seq, tsc, lint, overhead render crops, live quadrant lever test |
| 17 | **#16 gaps fixed + front-panel controls audit.** (a) Aft overhead now continues straight on from the forward overhead's aft edge (shell tray + IRS/oxygen panels, `AFT_OVERHEAD_POSITION_*`); metal cradle-rail "legs" replaced by cream housing cheeks and an aft cap; dome lights moved outboard (x ±0.48). (b) Side-console ledge that poked through the sloping sidewall replaced by a shelf that follows the wall, cream fascia to the floor, end panels, chart-holder pocket; tiller raised to clear it. (c) Pedestal and fire-panel faceplates darkened ×0.8 to match the MIP. (d) MCP to the NG FCOM layout: removed non-real APU FIRE button; added VOR LOC, APP, V/S buttons (new modes `vorLoc`/`app` lateral, `vs` pitch) and the BANK LIMIT ring (`bankLimit` 10–30°); VNAV/LVL CHG moved into the speed section; F/D and A/T ARM are now lever toggles (A/T ARM light); V/S is a ribbed thumbwheel; V/S window blank until V/S engaged; A/P ENGAGE title. (e) EFIS: FPV, MTRS, RST/STD/CTR/TFC centre buttons, RADIO/BARO, IN/HPA, APP/VOR/MAP/PLN and range legends, VOR/ADF toggles. (f) F/O six-pack captions ANTI-ICE/HYD/DOORS/ENG/OVERHEAD/AIR COND (were copies of the captain's); captain OVHT → OVHT/DET; DU selectors labelled OUTBD PFD/NORM/ENG PRI/PFD/MFD and ENG PRI/NORM/ND | User: "fix them" + "make sure all the knobs and buttons are exactly as in real one" | `build_homebuilder_airframe.py`, `cockpit-shell.glb`, `build_front_panel.py`, `front-panel.glb`, `FrontPanel.tsx`, `referenceOverheadPlacement.ts`, `AftOverhead.tsx`, `AftOxygen.tsx`, `CockpitFurnishings.tsx`, `PedestalCabinPanels.tsx`, `FirePanel.tsx`, `overhead.ts`, `controlBinding.ts`, `drawFrontDisplay.ts`, tests | `6f786ea` | 399 unit, 40 seq, tsc, lint, Blender render + live views |
| 16 | Review of #15's visual pass against the #14 video frames, in centre and captain views. Confirmed: cream liner, darker MIP, black glareshield, dark quadrant with striped trim wheels, sidewall tiller, O2 box, crank, red T-handle fire handles. New gaps logged in §6: detached aft overhead, floating sidewall wedges, light pedestal faceplates. Stale gap bullets removed | User: "wait, then review" | `project.md` | `6f786ea` | 399 unit, live views, no console errors |
| 15 | **All remaining next steps.** (a) APU EGT needle driven by `aircraftApuEgt` (light-off at 12%, ~700 °C start peak, 420 °C idle, +35 °C per APU-gen bus, +140 °C bleed; slow visual cool-down; parks at 0 without DC). (b) Both APU GEN switches spring-loaded (`generatorCommand`; click ON, Shift-click OFF); GLB rebuilt with APU GEN 1 as `generatorCommand`, APU GEN 2 resting neutral. (c) Pedestal: shared radio table (`radios.ts`) for COMM 1–3, NAV 1–2, ADF (tuning, transfer, `radioSwap:<unit>`); ADF ANT/ADF + TONE; live F/O ACP (`foTransmit`, `foSpeaker`, call acks); WXR mode buttons, tilt, gain; cargo fire (DET SELECT A/NORM/B, held TEST, ARM, guarded DISCH, DETECTOR FAULT, bell/FIRE WARN, BELL CUTOUT); EVAC command + horn shutoff; lighting dimmers; `pedestal.ts` outputs. (d) Visual pass from #14: `CockpitFurnishings.tsx` (raycast-placed tiller, O2 boxes, cranks, EFBs, vents, dome lights), cream liner, dark quadrant, MIP paint ×0.8, fire T-handles. (e) Pre-existing lint error in `FlightControls.tsx` fixed (directive on wrong line). Vercel Git connect attempted: fails (needs owner's GitHub app grant) | User: "do all remaining works" | `apu.ts`, `ReferenceOverhead.tsx`, `referenceOverheadBindings.ts`, `build_reference_overhead.py`, `reference-overhead.glb`, `radios.ts`, `pedestal.ts`, `fireProtection.ts`, `overhead.ts`, `AircraftState.ts`, `aircraftStore.ts`, `controlBinding.ts`, `PedestalCabinPanels.tsx`, `InstructorStation.tsx`, `CockpitFurnishings.tsx`, `CockpitShell.tsx`, `ThrottleQuadrant.tsx`, `FirePanel.tsx`, `FrontPanel.tsx`, `Cockpit.tsx`, `browser-sequence-audit.mjs` | `16d3414` | `npm run check` (399 unit, 40 seq), live audit 29 physical checks, browser screenshots, no console errors |
| 14 | Visual comparison against a real 737-800 NG sim tour (YouTube "737 Unpacked", ALPA Simulation, `YEacIKO42Hs`, frames 0:10, 1:05, 1:55, 2:45, 4:22, 7:35, 8:00). No code changed; gaps added to §6 | User asked to study cockpit videos for 3D layout | `project.md` | — | frames vs live centre/captain views |
| 13 | project.md restructured into this living format; old history moved to `docs/project-history.md`; docs/README startup steps corrected | User rule: update project.md every prompt | `project.md`, `docs/project-history.md`, `README.md`, `docs/systems-realism-pass.md` | `55afba9` | docs review |
| 12 | Both APU GEN switches work, one per transfer bus (`apuGenerator2On`, `setApuGenerator(bus,on)`); `toggleApuGenerator` kept as "both". Removed non-real "APU <phase>" line from lower DU | Second switch was decorative; first powered both buses | `electrical.ts`, `apu.ts`, `aircraftStore.ts`, `controlBinding.ts`, `referenceOverheadBindings.ts`, `drawFrontDisplay.ts` | `83bc892` | 373 unit (+1 per-bus test), 40 seq, live click check |
| 11 | IGN L / IGN R legends moved clear of the ignition grip | Hidden behind handle | `build_reference_overhead.py` | `b24cd22` | render check |
| 10 | Engine start knobs: detent angles reversed/misaligned → now GRD 62° L, AUTO up, CONT 62° R, FLT 92° R; BOTH legend visible | GRD pointed at CONT | `build_reference_overhead.py` | `bef8dea` | per-detent renders |
| 9 | CDU screen texture `flipY=false` (was upside down); INIT REF enters a typed lat/lon (e.g. `N4727W12218`) as IRS position | Screen inverted; no UI path to `POS` | `CentreCdu.tsx` | `bef8dea` | render check, tests |
| 8 | Flight controls rebuilt full-size in cockpit coords (yoke 345/260×195 mm, axis 810 mm, column 80 mm, pedals 150×230 at 205 mm, clipboards, trim switches/AP button on outboard horn); adapters removed; quadrant +62 mm (trim axle 437 mm); `CockpitEnvironment` IBL | Measured scene vs sheet: wheel 482×279, pedals buried in floor | `build_flight_controls.py`, `FlightControls.tsx`, `homebuilderPlacement.ts`, `ThrottleQuadrant.tsx`, `CockpitEnvironment.tsx`, `Cockpit.tsx` | `87390da` | scene measurements, live yoke-trim audit |
| 7 | Aft pedestal rebuilt as NG modules with canvas faceplates + 3D knobs; parking brake moved to quadrant; full-width fire panel | "Never seen a 737 like this" | `PedestalCabinPanels.tsx`, `FirePanel.tsx`, `SystemPanels.tsx`, `homebuilderPlacement.ts` | `5c865bc` | live audit + COMM knob, parking brake checks |
| 6 | Loading overlay; ~15 overhead legend overlaps fixed; GRD POWER AVAILABLE light; pedestal housing added | Site looked frozen on load; overlaps vs reference | `LoadingOverlay.tsx`, `CockpitScene.tsx`, `build_reference_overhead.py` | `ab0b07f` | renders, live audit |
| 5 | Vercel build OOM fixed: Tailwind `source("..")`, `.vercelignore` (assets/, docs/) | Tailwind scanned 230 MB of assets | `globals.css`, `.vercelignore` | `7b737a2` | production deploy |
| 4 | Hosted: GitHub repo renamed `737-cockpit`, Vercel project linked/deployed | User request | — | — | site loads |
| 3 | README rewritten as a concise front page; old README → `docs/operating-guide.md` | User request | `README.md` | `caaec30` | — |
| 2 | Initial commit (whole project + systems realism pass; see `docs/systems-realism-pass.md`) | First commit | all | `7ee52e4` | `npm run check` |
| 1 | Browser audit switched to `localhost` (Next 16 blocks dev assets from 127.0.0.1) | Audit couldn't mount | `scripts/browser-sequence-audit.mjs` | `7ee52e4` | audit passes |

## 5. Decisions & conventions

- Runtime frame: +x captain side, +y up, **+z forward** (MIP face ≈ z 0); camera base yaw is rotated 180°. Blender authoring for flight controls: X captain, Y aft, Z up.
- Flight controls are authored at scale 1 — never reintroduce non-uniform adapters.
- APU GEN: two spring-loaded switches, one per transfer bus (store keeps the connected state; the switch returns to neutral). Scripts/tests may use `toggleApuGenerator()` for both.
- Pedestal radios: frequencies live in `overhead.controls` (COMM kHz, NAV 10 kHz units, ADF 0.1 kHz units); add new heads to `RADIOS` in `radios.ts`.
- Small pedestal switches get an invisible `Hit` box as the click target; the drawn lever is too thin to click reliably.
- Scenery that must sit on the shell is placed by raycast (`CockpitFurnishings.tsx`), not by hard-coded coordinates.
- Engine start legends follow the supplied reference (GRD/AUTO/CONT/FLT; many NGs read OFF instead of AUTO).
- Pedestal module order follows the standard NG set; airlines vary it.
- Toggle travel stays 31° total (±15.5°): user decision, re-confirmed 2026-12-10 over the target photo's steeper throw.
- Real 737 front DUs show no APU status — APU indications live on the overhead only.

## 6. Known issues & estimates

- APU EGT values are representative (not 131-9B data); EGT is not shown elsewhere.
- Seats and crew eye point (0.6 m from MIP) are estimates; forward overhead sits 180 mm closer than the sheet (earlier user access request).
- Pedestal radios tune only: no receiver signals, idents, ADF bearings or radar returns; all heads use the single modelled DC bus. COMM/NAV TEST buttons, ACP volume knobs and other mic selectors are not live. EVAC horn and cargo bell use existing fire bell only (no EVAC horn sound). Cargo bottle discharge puts smoke out at once (no metered discharge). Pedestal dimmers don't change lighting.
- Furnishings (tiller, mask boxes, cranks, EFB, vents, dome lights) are visual only, sized by eye. Tiller does not steer.
- Sounds are synthesized; no licensed 737 recordings.
- Graphics HIGH costs ~40–50% frame rate in the embedded preview (not measured on a desktop browser). Time of day is three presets (#24), not a continuous clock; night lighting values are by eye. Airport scenery is simple procedural geometry (#20): no runway traffic, people or animated vehicles. Surface wear is procedural noise, not photo textures. In a hidden/background tab the loading screen pauses (rendering is paused by the browser) and continues when the tab is shown. Seats, yokes and panels still use flat procedural materials (no photo textures or wear).
- Air/ground sensing not modelled (always on ground).
- Video comparison (session 17, #14) gaps:
  - Addressed in #15 (tiller, dark quadrant, cream lining, vents, dome lights, T-handles, darker MIP). Curved lower sidewalls done in #24 (bow is by eye). Still open: sliding window does not open.
  - #16 gaps (detached aft overhead, sidewall wedges, light pedestal) fixed in #17.
- Control audit done for MIP/MCP/EFIS (#17) and overhead/pedestal/quadrant (#18). Toggle levers look stubbier than in `full-overhead-target.png`: the target implies roughly ±28° lever tilt, but the user re-confirmed 31° total travel (±15.5°) on 2026-12-10 — do not change it. Transponder legends unverified on screen (too small at test zoom; covered by tests). ATC 1/2 and ALT SOURCE are stored selections only and the green trim band limits are representative (#25); TO/GA visual only, ACP keeps optional SAT 1/2 buttons. Open MIP points (#25 fixed MA lights, N1 SET/SPD REF legends and the FUEL FLOW/MFD placement; the MA master logic is simplified and the centre-strip layout is by eye): EFIS FPV/MTRS/centre buttons and VOR/ADF toggles are visual only; VOR LOC/APP/V/S arm/engage only (no guidance).

## 7. Next steps

- [x] Drive the APU EGT needle from APU phase (#15).
- [x] Spring-loaded GEN / APU GEN switches (#15; GEN 1/2 already were).
- [ ] Connect Vercel's GitHub integration — **needs the owner**: grant the Vercel GitHub app access to `sahil-kk/737-cockpit`, then run `npx vercel@latest git connect`.
- [ ] Calibrated seat/eye-point references if the user can supply them.
- [x] Time of day, night panel lighting, surface wear (#24).
- [ ] Measure HIGH/LOW fps on a desktop browser (the preview pane kept going hidden; not measured yet).
- [x] Deploy #23–#25 (`fc4efb3`, 2026-12-11): Ready and aliased; live cold load (headless, 20 Mbps) shows the loading screen until the deck is fully built.
- [x] Make remaining pedestal modules functional (#15).
- [x] Visual realism pass from the video comparison (#15); curved sidewalls done in #24.
- [x] Control audit part 2: overhead, aft pedestal, quadrant (#18).
- [x] Toggle lever throw: user confirmed keep 31° total (2026-12-10), despite the target photo implying ~55°.
- [x] Commit #15 (committed, not deployed).
- [x] Deploy #21 (`7c3ab70`, 2026-12-11): clean deploy, verified live.
- [x] Deploy #15–#20 (`6f786ea`, 2026-12-10). The CLI reported `fetch failed` while waiting, but the deployment finished Ready and is aliased to production; check with `npx vercel@latest inspect <url>` before redeploying.
