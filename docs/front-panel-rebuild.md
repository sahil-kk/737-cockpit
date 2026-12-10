# Reference-guided 737NG front panel

The supplied front elevation is the layout reference for `scripts/blender/build_front_panel.py`.
Drawing coordinates are explicit (2000-wide reference canvas, 0.00046 scene units per drawing unit).
The Blender source, runtime GLB, and straight-on preview are regenerated together:

```sh
blender --background --python scripts/blender/build_front_panel.py
blender --background --python scripts/blender/build_cockpit_shell.py
```

## Ownership and layout

- `front-panel.glb` owns the contoured instrument carrier, black glareshield, MCP, both EFIS panels,
  five upper DUs, lower centre DU, standby column, clocks, gear column, and knee panels.
- Shell-mounted placeholder PFD/ND bezels and the obstructing straight glareshield are removed.
- `SystemPanels.tsx` excludes its old MCP, EFIS, and three placeholder status screens.
- Both CDUs flank the lower DU. Their texture orientation and AC-power gating are corrected.
- MCP selectors and supported EFIS controls use the existing `controlBinding` increment/clamp logic.
  Hold Alt to operate; Shift reverses rotary increments. Geometry-only controls have no false bindings.

## Data contract

`frontPanelData.ts` shares `overheadOutputs` with overhead annunciators. It never calculates an
independent pressure or engine-running state in the drawing code.

| Indication | Source |
| --- | --- |
| Main DU / MCP / CDU power | AC from ground power or running APU with generator selected |
| Standby / UTC clock power | Derived DC power |
| Engine N2 | Independently simulated left/right spool state |
| N1, EGT, fuel flow | Shared simplified `engineIndications`, gated by running state, fuel cutoff, fuel availability and fire isolation |
| Tank/total quantities | Fuel tank state, kg |
| Pump pressure | `pumpHasPressure` (selected, AC powered, nonempty tank) |
| Hydraulic A/B | Derived pump/engine/AC prerequisites; current model is 0 or 3000 PSI |
| Duct/packs/trim | Shared APU/engine bleed, isolation, power and switch prerequisites |
| Cabin temperature/altitude | Simulated cabin state; selected landing altitude and pressure mode separately labelled |
| Yaw damper | Hydraulic B, DC and switch prerequisites |
| Flaps | Selected detent, explicitly labelled SELECTED, not measured surface position |
| MCP mode indicators | Derived active modes, not merely selected switches |
| UTC clocks | Host UTC time |

The simulator still has no flight dynamics or navigation solution. PFD/ND airspeed, altitude,
heading, attitude and map therefore show unavailable flags, including after IRS alignment.
No invented horizon, route, oil pressure, oil temperature or vibration is displayed. The lower
DU is a prototype systems-status page, not a claim to reproduce a certified Boeing display page.
Clocks, flap selection and yaw-damper status use compact digital centres within authored bezels;
their faces are not exact reproductions of the reference's analog instruments. Unimplemented
gear/autobrake/display-source controls remain visual hardware.

## Inspection

```sh
SMOKE_FRONT_POWER=1 SMOKE_X=1010 SMOKE_Y=720 SMOKE_SCREENSHOT=assets/blender/inspection/front-captain-powered.png node scripts/browser-smoke.mjs
SMOKE_FRONT_POWER=1 SMOKE_SEAT=FO SMOKE_X=590 SMOKE_Y=720 SMOKE_SCREENSHOT=assets/blender/inspection/front-fo-powered.png node scripts/browser-smoke.mjs
SMOKE_FRONT_POWER=1 SMOKE_CONTROL_ID=selectedSpeed SMOKE_X=1010 SMOKE_Y=720 SMOKE_EXPECT_TEXT=255 node scripts/browser-smoke.mjs
```

The smoke scenario uses an injected DevTools hook in its isolated browser to operate the real
aircraft store (ground power, hydraulic A electric pump, left forward fuel pump). No demo state
or testing globals are added to the app. Named-control projection verifies an actual pointer
interaction and the resulting rendered readout. Integration tests cover power transitions,
bleed/pack isolation, pumps, asymmetric engine starts, cutoff/fire, and unavailable flight data.

Online verification was attempted with the Boeing 737 Technical Site flight-instrument page
(`https://www.b737.org.uk/flightinsts.htm`), SKYbrary and web search. Requests timed out or returned
no content in this session; those pages were not used as verified sources. Further exact
variant-specific legend/hardware transcription remains possible; this is not a pixel-identical
or aircraft-certified panel.
