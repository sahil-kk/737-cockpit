# Systems realism pass (2026-12-10)

What this pass added, how to operate it, and which values are still estimates.
Logic lives in pure functions under `src/simulation/systems/`; the store wires
them into `tickSystems`. Unit tests: `src/store/electricalDistribution.test.ts`,
`fireDetection.test.ts`, `cabinAndCrewSystems.test.ts`, `trimAndIrs.test.ts`.
Sequence audit groups and the live browser audit (`npm run test:browser-sequences`)
cover the same behaviour through the rendered cockpit.

## Electrical (`electrical.ts`, `electricalLoads.ts`)

- TR1 ← AC bus 1, TR2 ← AC bus 2, TR3 ← AC bus 2 (AC bus 1 backup). Each TR
  can be failed from the instructor station. With BUS TRANSFER AUTO, DC buses
  cross-tie when one side loses its own TR.
- Galley/CAB-UTIL/IFE load shed when both transfer buses run from one engine
  generator.
- Battery charge drains on battery-only power (full → empty in 30 min) and
  recharges through the battery charger (60 min). Standby power needs charge.
- DC and AC meter selectors (previously reference-only) read bus volts, amps
  and frequency from a simple per-load current table. **The amp values are
  plausible estimates, not 737 data.**
- IDG DRIVE DISCONNECT needs its red guard open, the engine running (start
  lever) and DC; it closes the guard afterwards and cannot be reset in flight.

## APU and fuel (`apu.ts`, `fuel.ts`)

- Two APU GEN switches: each connects the APU generator to its own transfer
  bus (`apuGeneratorOn` = bus 1, `apuGenerator2On` = bus 2).

- APU start takes 60 s. It burns 250 pph from the left manifold (tank 1 or
  centre/crossfeed). No fuel feed, or a detected APU fire, causes a protective
  shutdown with the FAULT light; switching OFF clears it.

## Fire detection and extinguishing (`fireProtection.ts`)

- Engine loops A/B with OVHT DET selectors (A / NORMAL / B). In NORMAL both
  loops must agree; a single faulted loop is ignored; both faulted = FAULT.
- OVHT/FIRE test (hold) lights handles, FIRE WARN and the bell; FAULT/INOP test
  lights FAULT and APU DET INOP. EXT TEST 1/2 lights the three green squib lights.
- Fire handles are locked unless their warning is lit. In the cockpit,
  Shift-click presses the manual override. A pulled handle discharges a bottle
  with the Alt-wheel. A normal fire goes out with one bottle; a "persistent"
  fire (instructor option) needs both.
- BELL CUTOUT silences the bell and the FIRE WARN lights for the current fires.
- The fire bell and chimes are **synthesized** (Web Audio), not recordings.

## Oxygen (`oxygen.ts`)

- Crew bottle starts at 1850 psi and drops about 7 psi/min per crew mask in
  use. Click a side-wall mask stowage box to don or stow that seat's mask; its
  flow indicator turns yellow while oxygen flows. The crew supply valve is at
  the bottle and normally open (no panel switch on the NG); the aft OXYGEN
  panel shows bottle pressure on its 0–20 (PSI x 100) gauge. Passenger chemical
  generators run for 12 minutes once deployed. **The flow rates are estimates.**

## Doors, calls and recorders (`cabinSystems.ts`)

- Eleven door/hatch sensors drive the forward-overhead door lights and MASTER
  CAUTION DOORS.
- Flight-deck door: UNLKD / AUTO / DENY (DENY springs back). A keypad request
  chimes; an emergency code gives AUTO UNLK flashing and the door unlocks after
  30 s unless DENY is selected; it then stays unlocked for 5 s. The lock fails
  unlocked without DC power or with LOCK FAIL injected.
- ATTEND and GRD CALL on the forward overhead; incoming cabin/ground calls
  light the CALL panel beside the audio panel, and clicking it answers.
- Flight recorder: TEST runs the FDR on the ground; the OFF light shows when it
  is not recording. CVR TEST (hold 5 s) passes with power; ERASE (2 s) needs
  the parking brake.

## Flight controls (`overhead.ts`)

- Each control wheel has split trim switches: ARM (outboard) and CONTROL. Both
  must move together to trim; the captain has priority over the F/O. Main
  electric trim runs at 0.2 units/s with flaps up and 0.4 with flaps down, and
  disengages the autopilot.
- Autopilot trim runs at half that rate from the CWS pitch input when an A/P
  is engaged and the cutout is NORMAL. Column force above 20 % in CMD reverts
  to CWS. The red horn button disengages the autopilot.
- In the cockpit: hold a trim switch = nose up, Shift-hold = nose down,
  Ctrl = move only the clicked switch (does not trim). PgUp/PgDn = captain
  thumb on both switches.

## IRS (`overhead.ts`, `fmc.ts`)

- Alignment time depends on latitude: about 5 min at the equator, rising to
  about 17 min at 78.25°; above that alignment is impossible.
- When aligned, ALIGN flashes until a present position within 1° of the true
  position is entered: type `N4727W12218` into the CDU scratchpad and press
  INIT REF (the POS INIT entry). NAV becomes available after a valid entry.
- The instructor station has a fast-align option (60 s) for training.

## Timings that replaced placeholders

| Item | Before | Now |
|---|---|---|
| APU start | 8 s | 60 s |
| Engine start to idle | ~15 s | ~45 s (starter 1.25 %/s, light-off 1.4 %/s) |
| Engine coastdown | fast | 1.5 %/s below 55 % N2 |
| IRS align | 60 s fixed | latitude-dependent (fast align optional) |

These are representative of published 737NG figures, not tuned against a
specific aircraft. Air/ground sensing is not modelled: the aircraft is always
on the ground.

## Still needs outside data

- **Sounds**: engine, APU, fire bell and chimes are synthesized. Real 737
  recordings (licensed) are needed for true sound.
- **Dimensions**: new panels (fire detection controls, door lock panel, CALL
  panel, yoke switches, aft overhead additions) use estimated placements.
  Calibrated photos or drawings of the pedestal, yoke horns and seats are
  needed to fix positions.
- **Meter amps and oxygen flow** are estimates (see above).
