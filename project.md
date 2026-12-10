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
| Stack | Next.js 16.3 (Turbopack) · React 19 · React Three Fiber 9 · three 0.185 · zustand · Blender-built GLBs |
| Live | https://737-cockpit.vercel.app (Vercel project `sahilkks-projects/737-cockpit`) |
| Repo | `git@github.com:sahil-kk/737-cockpit.git`, branch `main` (local branch `master` tracks `origin/main`, `push.default upstream`) |
| Last deployed commit | `83bc892` (2026-12-10) |
| Tests | 399 unit · 40 sequence checks (3 skipped) · live browser audit incl. 29 physical-click checks — all passing |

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

### 2026-12-10 · Session 17

| # | Change | Why | Key files | Commit | Verified |
|---|---|---|---|---|---|
| 15 | **All remaining next steps.** (a) APU EGT needle driven by `aircraftApuEgt` (light-off at 12%, ~700 °C start peak, 420 °C idle, +35 °C per APU-gen bus, +140 °C bleed; slow visual cool-down; parks at 0 without DC). (b) Both APU GEN switches spring-loaded (`generatorCommand`; click ON, Shift-click OFF); GLB rebuilt with APU GEN 1 as `generatorCommand`, APU GEN 2 resting neutral. (c) Pedestal: shared radio table (`radios.ts`) for COMM 1–3, NAV 1–2, ADF (tuning, transfer, `radioSwap:<unit>`); ADF ANT/ADF + TONE; live F/O ACP (`foTransmit`, `foSpeaker`, call acks); WXR mode buttons, tilt, gain; cargo fire (DET SELECT A/NORM/B, held TEST, ARM, guarded DISCH, DETECTOR FAULT, bell/FIRE WARN, BELL CUTOUT); EVAC command + horn shutoff; lighting dimmers; `pedestal.ts` outputs. (d) Visual pass from #14: `CockpitFurnishings.tsx` (raycast-placed tiller, O2 boxes, cranks, EFBs, vents, dome lights), cream liner, dark quadrant, MIP paint ×0.8, fire T-handles. (e) Pre-existing lint error in `FlightControls.tsx` fixed (directive on wrong line). Vercel Git connect attempted: fails (needs owner's GitHub app grant) | User: "do all remaining works" | `apu.ts`, `ReferenceOverhead.tsx`, `referenceOverheadBindings.ts`, `build_reference_overhead.py`, `reference-overhead.glb`, `radios.ts`, `pedestal.ts`, `fireProtection.ts`, `overhead.ts`, `AircraftState.ts`, `aircraftStore.ts`, `controlBinding.ts`, `PedestalCabinPanels.tsx`, `InstructorStation.tsx`, `CockpitFurnishings.tsx`, `CockpitShell.tsx`, `ThrottleQuadrant.tsx`, `FirePanel.tsx`, `FrontPanel.tsx`, `Cockpit.tsx`, `browser-sequence-audit.mjs` | this commit | `npm run check` (399 unit, 40 seq), live audit 29 physical checks, browser screenshots, no console errors |
| 14 | Visual comparison against a real 737-800 NG sim tour (YouTube "737 Unpacked", ALPA Simulation, `YEacIKO42Hs`, frames 0:10, 1:05, 1:55, 2:45, 4:22, 7:35, 8:00). No code changed; gaps added to §6 | User asked to study cockpit videos for 3D layout | `project.md` | — | frames vs live centre/captain views |
| 13 | project.md restructured into this living format; old history moved to `docs/project-history.md`; docs/README startup steps corrected | User rule: update project.md every prompt | `project.md`, `docs/project-history.md`, `README.md`, `docs/systems-realism-pass.md` | this commit | docs review |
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
- Real 737 front DUs show no APU status — APU indications live on the overhead only.

## 6. Known issues & estimates

- APU EGT values are representative (not 131-9B data); EGT is not shown elsewhere.
- Seats and crew eye point (0.6 m from MIP) are estimates; forward overhead sits 180 mm closer than the sheet (earlier user access request).
- Pedestal radios tune only: no receiver signals, idents, ADF bearings or radar returns; all heads use the single modelled DC bus. COMM/NAV TEST buttons, ACP volume knobs and other mic selectors are not live. EVAC horn and cargo bell use existing fire bell only (no EVAC horn sound). Cargo bottle discharge puts smoke out at once (no metered discharge). Pedestal dimmers don't change lighting.
- Furnishings (tiller, mask boxes, cranks, EFB, vents, dome lights) are visual only, sized by eye. Tiller does not steer.
- Sounds are synthesized; no licensed 737 recordings.
- Air/ground sensing not modelled (always on ground).
- Video comparison (session 17, #14) gaps:
  - Addressed in #15 (tiller, dark quadrant, cream lining, vents, dome lights, T-handles, darker MIP). Still open: curved sidewall shape (shell is still flat panels), sliding window does not open.
  - No nosewheel tiller: real one is a round black handwheel on the captain side console (and F/O side on some NGs).
  - Throttle quadrant body is light grey/white; real is dark grey with large black stab-trim wheels carrying white stripes.
  - Side consoles/walls are flat grey boxes; real ones are a curved cream sidewall with an O2 mask box, a sliding No. 2 window with a crank handle and an EFB mount.
  - Ceiling around the overhead is bare; real has a cream lining with eyeball vents and dome/flood lights framing the overhead.
  - Panel and glareshield grey reads lighter and flatter than the real dark Boeing grey and black glareshield. The reference sim is dimly lit, so this is approximate.

## 7. Next steps

- [x] Drive the APU EGT needle from APU phase (#15).
- [x] Spring-loaded GEN / APU GEN switches (#15; GEN 1/2 already were).
- [ ] Connect Vercel's GitHub integration — **needs the owner**: grant the Vercel GitHub app access to `sahil-kk/737-cockpit`, then run `npx vercel@latest git connect`.
- [ ] Calibrated seat/eye-point references if the user can supply them.
- [x] Make remaining pedestal modules functional (#15).
- [x] Visual realism pass from the video comparison (#15); open: curved sidewall geometry.
- [x] Commit #15 (committed, not deployed).
- [ ] Deploy #15 (`npx vercel@latest deploy --prod`, VPN on uni Wi-Fi) — awaiting go-ahead.
