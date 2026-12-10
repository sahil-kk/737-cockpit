# Cockpit sequence audit

## Current result: confirmed defects repaired; missing systems remain

Reproduce with `npm run test:sequences`. Current result: **33 passed, 0 failed,
5 skipped**. Machine-readable evidence:
`assets/blender/inspection/cockpit-sequence-audit.json`.
The audit exits nonzero for any regression; skipped groups are not passes.
Normal suite: **332 passing tests**. All seven original failed assertions now pass.
The readout assertion exercises the canonical readout function actually used by
`SystemPanels.tsx`, rather than obsolete duplicate overhead mode state.

### Continuation: previously missing systems

Latest continuation adds physical IRS modes, reverser/trim actuation, finite fire
bottles and guarded oxygen release. **56 live-browser checks** and fixed-seat
captain/FO IRS reach checks pass. See `docs/aft-quadrant-emergency-sequences.md`;
it explicitly separates functional training approximations from missing aircraft
fidelity and still-unimplemented hardware/systems.

Engine-generator transfer, two-bus source tracking, BUS TRANSFER behavior,
physical spring-centred GEN commands, centre/main fuel routing, crossfeed,
consumption/depletion, side-specific CDU power and MCP selection arbitration are
now implemented and checked. See `docs/engine-power-and-fuel-sequences.md` for
scope, evidence and remaining limitations. Live-browser coverage is now 22 checks.
The original seven skipped groups have changed: generator transfer and basic
fuel routing now have passing assertions, while detailed electrical load/ failure
logic remains a separate explicit skip. Do not infer complete aircraft fidelity.

### Earlier fix/check iterations (2026-10-20)

- Audio/transponder outputs and transponder readout consume canonical selections.
- FMC store now requires the same AC supply as the physical CDU UI.
- APU fire isolation inhibits every START request until reset; reset alone does not restart it.
- Fire-handle side effects use the validated selection: rejected or clamped-OFF
  inputs cannot accidentally stop a running APU.
- Invalid APU clock input, non-finite binding commands and invalid direct-action
  engine/transponder/flap/gear/speedbrake/brightness input are rejected.
- Rapid repeated electrical/pump commands and swaps read live state, not stale UI snapshots.
- Flap state stores indices 0–8; binding/display labels remain 0/1/2/5/10/15/25/30/40.
- Overhead integration uses substeps no larger than 0.1 seconds, preserving engine
  cranking/light-off thresholds across large ticks. Single system-clock advances
  above one hour are rejected to bound work, as are invalid/non-positive deltas.
- FD/CMD/AT display indications use powered/eligible outputs, not raw selections.
- Independent GND starter cutout/return to OFF at 56% N2 is implemented. Engine
  timing/indications remain simplified, not certified aircraft behavior.
- Removed two pre-existing lint warnings and a duplicated legacy sound call.

`src/store/sequenceRobustness.test.ts` adds 46 regression cases, including
4,096 depth-four leaf orderings of eight power/start/fire commands (4,680 checked
transitions), 32 deterministic seeds × 250 mixed commands (8,000 transitions),
100 APU cycles, invalid input, source restoration, flap mapping, timestep
partitioning and starter cutout. These are bounded checks, not exhaustive proof.

### Live browser evidence

`npm run test:browser-sequences` (requires a dev server on port 3000) checks 12
sequences in the actual React/WebGL application. It inspects rendered lamp
materials and text actually drawn into display canvases, including
`CODE 1200 MODE ALT`. Long waits use explicit simulated time. These are store-action
checks, not physical pointer clicks or wall-clock timing validation.
Evidence: `assets/blender/inspection/sequence-browser-audit.json` and `sequence-browser-final.png`.

Separate actual pointer-click audits passed:
- 51 bound overhead/fuel controls from each fixed captain and FO camera.
- 18 pedestal/quadrant controls, including all transponder digits/mode,
  bidirectional throttle/flap travel, fuel selectors and momentary fire test.
  MIC/speaker/transponder selection-to-lamp consistency is checked too.
- 14 MCP latching selections, view switching and pilot-input return to neutral.

Reports in the inspection directory: `crew-{captain,fo}-switch-browser-audit.json`,
`pedestal-switch-browser-audit.json`, `front-switch-browser-audit.json`.
Screenshots: `sequence-overhead-{captain,fo}.png`, `sequence-pedestal-clicks.png`,
`sequence-front-clicks.png`. No runtime exceptions in successful runs. The initial
captain rerun exposed a cold-load timing assumption in the smoke harness; it now
waits for committed aircraft subscribers, and the rerun passed.

`npm run check` runs regression tests, sequence acceptance, typecheck, lint and
production build. Browser audits share debugging port 9233: run them sequentially.

## Scope

Tests call the same `operateControl` bindings as the cockpit and advance APU/system
clocks in 0.1-second increments. They check prerequisites, source loss/restoration,
indications and shutdown. These acceptance tests are store/control-binding checks,
**not validation against a complete Boeing procedure**. Separate browser evidence is above.
Passing simplified behavior does not certify aircraft fidelity. IRS alignment tests
use model controls that are not represented on the current aft overhead.

## Passing cases (20)

- Cold/dark → battery → ground power → power-down.
- Standby BAT/OFF/AUTO supply selection.
- APU ON/START timing, battery prerequisite and generator connection prerequisite.
- Ground-to-APU transfer, APU shutdown and startup reset.
- Fuel-pump pressure with AC, empty tanks and source restoration.
- No-air engine-start inhibition and dry cranking without firing indications.
- Sequential engine starts, engine bleed transfer and fuel-cutoff shutdown.
- Right-engine starter air with isolation CLOSE/OPEN.
- Pack selection and bleed/isolation prerequisites.
- Hydraulics, flight-control selection and yaw damper through power loss/restoration.
- Window/probe heat and engine/wing anti-ice source dependencies.
- Model-level IRS alignment/reset and independent navigation-source routing.
- CMD A prerequisites and hydraulic-loss disengagement.
- Autothrottle engine prerequisites and engine-isolation disengagement.
- Engine fire isolation/restart prevention and fire-test hold/release.
- COM/NAV frequency tuning and swapping.
- Powered FMC validation, route storage and complete-power-loss input inhibition.
- Position/strobe/taxi selection retention versus powered outputs.
- Flap/gear/autobrake/speedbrake selector detents (not aircraft movement).
- Ground-only cabin equilibrium, manual opening and powered warning.

## Original failing checks (7) — all repaired

| Check | Reproduction and observed result | Relevant implementation |
| --- | --- | --- |
| MIC indication | Ground power ON, MIC ON: audio selection true, output false | `overhead.ts` reads stale `controls.radioTransmit`, while binding updates `audio.radioTransmitOn` |
| Speaker indication | Ground power ON, speaker ON: selection true, output false | Same split between overhead controls and audio state |
| Transponder powered output | Ground power ON, ALT: mode 2, output false | `overhead.ts` reads stale `controls.xpdrMode`, binding updates `transponder.mode` |
| Transponder mode readout | ALT selected, SystemPanels still sources STBY | `SystemPanels.tsx` uses overhead mode rather than the selector's canonical state |
| CDU power consistency | Battery only: UI unpowered, but store accepts ORIGIN entry | `CentreCdu.tsx` gates on AC, `aircraftStore.ts` gates on `busPowered` (includes battery) |
| APU fire isolation | Start APU, pull APU fire handle, select START: APU runs again after 9 seconds | Fire action stops APU once; `setApuSwitch` does not enforce persistent fire isolation |
| APU clock robustness | During start, `tickApu(NaN)` leaves a non-finite timer | `apu.ts` lacks the finite/positive delta guard used by `tickOverhead` |

The final check is a defensive API-input failure, not a demonstrated normal-browser
clock failure. The four audio/transponder assertions represent two shared-state
problem groups rather than four independent subsystem designs.

## Not implemented / not cockpit-executable (5 current groups)

1. Electrical load shedding, amperage, TR failures and DC cross-tie logic. Basic engine-generator transfer/bus tracking is implemented.
2. Full ignition modes and hot/hung-start monitoring. Starter cutout/return is implemented.
3. MCP intervention, dual-channel approaches and real guidance/FMA behavior. Selection arbitration is implemented.
4. Autopilot trim motor/cutout consequences, reverse thrust and air/ground feedback. Manual/main-electric trim and ground reverser actuation are implemented.
5. Door, recorder/call systems, fire detection/faults and full oxygen supply/chemical generators. Basic fire-bottle routing and latched oxygen release are implemented.

Skipped tests explicitly mark these gaps; they must not be counted as passes.
This list is not an exhaustive inventory of every real-aircraft procedure.
