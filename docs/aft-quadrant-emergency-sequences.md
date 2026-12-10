# Aft overhead, quadrant and emergency continuation

## Implemented behavior

- Two physical IRS selectors on the PDF-positioned aft tray. Detents are
  **0=OFF, 1=ALIGN, 2=NAV, 3=ATT**. ALIGN accumulates alignment but never supplies
  NAV eligibility; switching ALIGN→NAV retains alignment. OFF/ATT invalidate NAV
  immediately. CMD A/B now require both eligible IRS, not just stale elapsed timers.
- The 60-second alignment remains an explicitly accelerated training model.
  ATT selects attitude-only eligibility, not a fabricated attitude/heading solution.
- Expanded crew head yaw from ±80° to ±150° so aft controls can actually be reached.
  Both IRS selectors were clicked through all detents from **both fixed crew seats**,
  using normal mouse-look rather than relocating those cameras.
- Independent reverse handles, forward-idle interlocks, hydraulic/DC-dependent
  reverser travel and forward-throttle blocking until full stow. Actuators retain
  position after loss of their supply; the handle remains a separate command.
- Both manual trim wheels operate one linked stabilizer-trim selection, independent
  of electrical power/cutout. Added a moving trim-scale index and numeric ticks.
- Main-electric trim runs while **PgUp/PgDn** is held, releases on key-up/blur,
  obeys its main cutout and stops at the modeled trim limits. Both cutout handles
  are physical controls. **The autopilot trim motor is still absent**, so its
  cutout has only a stored selection—not a falsely claimed downstream effect.
- Replaced the generic fire toggles with pullable/turnable red handles. Click
  pulls/resets; **Alt-wheel over a pulled handle** turns left/right to command a
  bottle. Alt-wheel no longer simultaneously zooms the camera. Two engine bottles
  are shared between engines; the APU has a separate bottle. A discharged bottle
  cannot be replenished by cycling a handle or aircraft power. Fire-test is held
  momentarily, lights the handles while powered, and releases globally.
- Added a passenger-oxygen guard and release switch, crew-supply selection and a
  black-faced amber PASS OXY ON annunciator. Manual release requires the guard and
  modeled DC. Automatic release occurs at modeled cabin altitude ≥14,000 ft.
  Released masks stay latched; NORMAL/closing the guard cannot restow them.

## Evidence and regressions

- `src/store/irsSequence.test.ts`: six mode/alignment/prerequisite cases.
- `src/store/quadrantSecondarySequence.test.ts`: five actuation/interlock/trim cases.
- `src/store/emergencySequence.test.ts`: six finite-bottle/oxygen-latch cases.
- Existing seeded tests now include reverse/cutout/guard commands and actuator /
  bottle-state invariants. Updated fixtures explicitly select IRS NAV rather than
  making elapsed timers alone qualify an OFF selector.
- `npm run check`: **332 tests**, **33 sequence assertions / 5 explicit skipped
  groups**, typecheck, lint and production build pass.
- `npm run test:browser-sequences`: **56 checks**, including physical IRS detents,
  rendered ALIGN legend colors, reverse/trim/cutout clicks, electric-trim keyboard
  operation and cutout inhibition, engine/APU pull/turn discharges, and guarded
  oxygen release/retention. No runtime exceptions in the successful run.
- Fixed-seat IRS evidence: `crew-{captain,fo}-aft-switch-browser-audit.json` and
  `irs-{captain,fo}-reach.png` under `assets/blender/inspection/`.
- Browser panels: `irs-controls-browser.png`, `fire-controls-browser.png`,
  `oxygen-controls-browser.png`. Main evidence: `sequence-browser-audit.json`.
- Rebuilt `throttle-quadrant.glb` with actual nested reverse roots, linked wheel
  pivots, cutout controls and trim scale. New aft/fire panels are runtime geometry.

The browser initially exposed a Zustand selector returning a fresh object on every
read, causing a render loop; corrected and rerun. The old pedestal harness aimed at
mesh origins rather than grip geometry and hit nested reverse controls; corrected
to use geometry centers. Its complete 18-control rerun passes, including all
throttle/flap detents and momentary fire-test. A missing dev server also caused an
early browser attempt to fail; it was restarted, not treated as a simulator pass.

## Not completed or certified

New subsection/handle geometry is **provisional**, not an exact Boeing panel
replica. Placement follows the existing metre-based tray/bay datums; subsection
dimensions and actuator timing still need calibrated references. IRS latitude /
position entry, battery backup and full fault logic remain missing. Reverser travel
uses an ideal two-second actuator; no reverse thrust, air/ground sensors or full
reverser-fault monitoring exists. Trim units/rate and wheel gearing remain training
approximations; actual split yoke trim switches and autopilot trim are unfinished.

Bottle squib supply is simplified to modeled DC, not full aircraft hot-battery /
extinguisher wiring. Bottle discharge is not evidence a fire was extinguished.
No fire detector/fault scenarios, pressure-decay measurements or automatic ground
APU extinguishing behavior are fabricated. Oxygen supply pressure/consumption,
chemical-generator lanyards and mask animations are not implemented; the crew
supply switch is only a selection. Door, recorder/call, abnormal starts, advanced
electrical/fuel logic, MCP/FMC guidance, other overhead hardware, seats and remaining
reference-exact frame/panel work still require implementation. This is not the
completion of the entire cockpit simulator.
