# Engine-power and fuel sequence implementation

This extends the sequence repair work into previously missing systems. It does
not certify a complete 737 electrical/fuel model or close the remaining hardware,
emergency-system, aircraft-feedback and reference-calibration gaps.

## Implemented

- Engine-generator availability from engine RPM, fuel-lever and fire isolation.
- Independent generator contact commands. Each transfer bus records exactly one
  source (`GEN1`, `GEN2`, `APU`, `GROUND`, or none); sources are never paralleled.
- A common-source request replaces the engine contacts; engine-generator commands
  take their own buses, with the common source released after both take over.
- BUS TRANSFER OFF removes tie/common-source paths; a local engine generator
  continues supplying its own bus. AUTO permits one engine source to supply both.
- Fuel cutoff, low RPM, fire isolation or drive disconnect removes affected
  generator availability. A dropped generator requires a fresh connect command.
- IDG disconnect is latched in the model and cannot be undone by a generator
  command. **The physical guarded disconnect controls are not yet bound.**
- Engine power supplies meter voltage/frequency, standby AUTO, flight displays,
  CDUs and modeled AC loads after APU shutdown. Electric hydraulic pump A uses
  transfer bus 2 and pump B uses bus 1. Captain/FO displays and CDUs use their own
  modeled transfer buses; the CDU store enforces the same side-specific power gate.
- Each GEN handle is one physical spring-centred control with 31° OFF↔ON travel.
  Click commands ON, Shift-click commands OFF, release/cancel/blur returns neutral.
  GEN OFF BUS, APU GEN OFF BUS and TRANSFER BUS OFF indications consume actual sources.
- The crossfeed selector drives a DC motor-operated valve that retains position
  without power. The OPEN lamp follows valve position rather than the command alone.
- Centre boost feed has priority, with fallback to main fuel at centre depletion.
  Own main-tank suction feed remains available with boost pumps off. Crossfeed
  connects pressurised manifolds; it does not magically transfer/balance tank contents.
- Pump pressure uses its assigned AC transfer bus (FWD=1, AFT=2 in this model).
- Engine consumption uses the **same simplified pounds/hour schedule** displayed
  on the engine display, converted to kg/s. Shared-tank demands are aggregated
  before subtraction; quantities never go negative. Fuel cutoff/fire stops the
  affected engine's consumption, and starvation winds its engine down.
- Systems integrate fuel, engines and electrical state together in ≤0.1s steps,
  including during large caller-supplied advances.

## Additional MCP consistency work

Lateral, vertical, autothrottle-mode and single-channel AFDS selections arbitrate
within their respective groups. CMD B/CWS clear on source/prerequisite loss like
CMD A. FO flight director appears in the shared status. The status no longer
fabricates SPD/THR guidance merely because A/T, CMD and FD buttons were selected.
Momentary button graphics release on global pointer-up/cancel/blur.

## Validation

- `src/store/enginePowerSequence.test.ts`: complete engine-power transfer, either
  generator order, shutdown, source replacement, bus isolation, drive latch,
  side-specific CDU gate and 25 repeated start/transfer/shutdown cycles.
- `src/store/fuelRoutingSequence.test.ts`: centre priority/depletion, suction feed,
  crossfeed prerequisites, retained valve position, displayed-flow mass accounting,
  starvation, fire isolation, per-bus pump pressure and timestep partitioning.
- `src/store/mcpArbitration.test.ts`: exclusive-mode groups, independent axes,
  loss of eligibility, FMA honesty and display cleanup.
- Existing bounded recursive/seeded tests now check source validity, no cross-tie
  with BUS TRANSFER OFF, nonnegative/decreasing fuel, valve bounds and MCP exclusivity.
- `npm run test:browser-sequences`: **22 live checks**, including real GEN ON/OFF
  pointer clicks with spring return, APU shutdown with battery OFF, last-generator
  source loss, and physical crossfeed OPEN/CLOSED commands with valve/lamp agreement.
  Long waits use explicit simulated time; these are not wall-clock engine tests.
- MCP 14-control physical-click audit rerun after selection arbitration.
- `npm run check`: regression tests, sequence audit, typecheck, lint and production build.

Evidence: `assets/blender/inspection/sequence-browser-audit.json`,
`sequence-browser-final.png` and `front-switch-browser-audit.json`.
Builders: `build_reference_overhead.py` and `build_fuel_pump_reference.py`;
their exported runtime GLBs were rebuilt, not just their Blender previews.
Set `OVERHEAD_SKIP_PREVIEW=1` for an export-only overhead build.

## Explicit limitations

Electrical values are ideal voltage/frequency, not measured current/load data.
TR failures, DC cross-tie, load shedding, electrical metering source selectors and
per-side APU-generator switches are incomplete. The existing APU generator control
still requests a common source for both buses; the second APU bus handle remains
unbound. IDG protective guards and physical disconnect action remain unfinished.

Fuel pressure and suction behavior are idealised. Crossfeed travel is a simplified
one-second model, not calibrated actuator timing; its blue lamp does not yet model
the full bright/dim fault/transit logic. APU fuel consumption/supply, scavenge flow,
full engine/spar valve dynamics, filter failures, temperature and ground-refuelling
UI are not implemented. Fuel consumption uses the pre-existing simplified engine
flow schedule, not a certified engine performance table. No flight dynamics or
altitude-dependent suction limits are invented.

MCP arbitration is selection consistency, not route tracking, thrust/speed control,
flight guidance or dual-channel approach simulation. IRS aft-panel controls,
intervention buttons, abnormal starts, reversers/trim cutouts and remaining
emergency/oxygen/door/recorder/call sequences still require implementation.
