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
| Tests | 373 unit · 40 sequence checks (3 skipped) · live browser audit incl. 14 physical-click checks — all passing |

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

Vercel's GitHub integration is **not** connected (link failed), so pushes do not auto-deploy.

## 3. Current state

**Systems (simulated):** electrical (battery charge, ground power, APU gen per transfer bus, engine gens, TR1–3, DC cross-tie, load shed, meters), APU (60 s start, fuel burn, protective shutdown), engines (GRD start ~45 s to 60% N2), fuel (pumps, crossfeed, suction feed), bleed/packs/isolation, hydraulics, fire detection/extinguishing, oxygen, IRS (latitude-timed alignment, position via CDU INIT REF), doors/flight-deck lock, calls, CVR/FDR, split yoke trim, AP trim/CWS, radios, transponder, aileron/rudder trim, instructor station.

**Visual:** overhead labels checked against the target image; aft pedestal built as NG modules (VHF COMM 1–3, NAV 1–2, ADF, 2 ACPs, WXR, ATC, cargo fire, trim, door lock, lighting, EVAC); yokes/columns/pedals at true scale; throttle quadrant at true height; IBL lighting; loading screen.

**Cold-start procedure (verified in sim):** BAT ON → GRD PWR ON → IRS NAV → APU START (60 s) → both APU GEN ON → GRD PWR OFF → APU BLEED + ENG BLEEDS ON, packs OFF, isolation AUTO → ENG 2 GRD, start lever IDLE at ~20% N2 → ENG 1 same → GEN 1/2 ON → APU off.

## 4. Changelog (newest first)

### 2026-12-10 · Session 17

| # | Change | Why | Key files | Commit | Verified |
|---|---|---|---|---|---|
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
- APU GEN: two switches, one per transfer bus. Scripts/tests may use `toggleApuGenerator()` for both.
- Engine start legends follow the supplied reference (GRD/AUTO/CONT/FLT; many NGs read OFF instead of AUTO).
- Pedestal module order follows the standard NG set; airlines vary it.
- Real 737 front DUs show no APU status — APU indications live on the overhead only.

## 6. Known issues & estimates

- APU EGT gauge needle is static (offered: drive it from APU phase).
- Real GEN/APU GEN switches are spring-loaded to neutral; ours latch.
- Seats and crew eye point (0.6 m from MIP) are estimates; forward overhead sits 180 mm closer than the sheet (earlier user access request).
- Non-live pedestal modules (COMM 2/3, NAV 2, ADF, WXR, cargo fire, F/O ACP) are visual only.
- Fire handles are blocks, not T-handles; quadrant body colour unchanged.
- Sounds are synthesized; no licensed 737 recordings.
- Air/ground sensing not modelled (always on ground).

## 7. Next steps

- [ ] Drive the APU EGT needle from APU phase.
- [ ] Spring-loaded GEN / APU GEN switches (keep store semantics).
- [ ] Connect Vercel's GitHub integration (auto-deploy on push).
- [ ] Calibrated seat/eye-point references if the user can supply them.
- [ ] Make remaining pedestal modules functional as needed.
