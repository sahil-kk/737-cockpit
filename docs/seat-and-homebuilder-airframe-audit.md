# Seat and homebuilder airframe audit — 2026-10-08

## Status: rebuilt, not an exact-replica certification

### 2026-10-09 user-requested access override

Forward overhead and its carrier moved **180mm toward the windshield**; panel
dimensions, endpoint heights and tilt are unchanged. Its leading edge is now
230mm aft of the MIP rather than the PDF's nominal 410mm. This intentional access
adjustment is in `src/cockpit/cockpit-installation.json`, not silently substituted
into source measurements. Aft overhead, seats and crew cameras are unchanged.

Actual mouse-look/click audits verified all 51 currently bound overhead/fuel detent
controls from each fixed pilot seat, within the existing look limits at default
FOV, without an inspection-camera relocation. Evidence: `crew-{captain,fo}-switch-browser-audit.json`
and `overhead-forward-{captain,fo}.png` in the inspection directory. Current checks:
243 tests pass, typecheck/build pass, lint two existing warnings. Unbound hardware
and the outstanding fidelity goals below remain unfinished.

The user's six screenshots now supersede the earlier generic IPECO references.
The mixed-scale shell has been replaced by a metre-based, dimension-constrained
shell. **Screenshots are not calibrated measurements and the PDF is not a Boeing
production drawing.** Undimensioned geometry remains inferred. An exact complete
replica cannot yet be claimed.

## Seat reference and authored features

Reference directory: `assets/references/centre-console/Seat/`.
Timestamp order maps to front-left, front, front-right, side, rear, rear-right.
No reference photograph/screenshot is used as a runtime texture.

`scripts/blender/reference_seat.py` builds both seats with:

- black padded back and **one continuous concave U-shaped cushion**, not stacked
  boxes or disconnected front pads;
- curved headrest section, retaining bands and rear support bracket;
- grey back shell/contoured side cheeks, large lift and recline bosses;
- tapered lifting base, linkage plates, runners, front tray and latch loops;
- short ribbed armrests on thin metal shelves, shaped adjustment handles;
- brown lap/crotch/shoulder webbing, rings, metal adjusters and buckles;
- red recessed rear pocket, black rear mechanism shroud and lower oval recess.

Render review led to several corrections: continuous cushion, wider base, sculpted
headrest, proper cheek/linkage profiles, dark armrest ribs, forward padded back,
harness contact with the upholstery and non-floating rear-pocket/base hardware.
Browser inspection caught rounded Blender modifiers being dropped during GLB
export; `export_apply=True` now bakes them into the runtime model. A vertex-count
regression test prevents the rounded cushion/back from reverting to flat boxes.

Seat proportions, exact bevel/trim radii, linkage details, pocket depth, upholstery
response and strap routing still differ from the source. Seat position uses the
PDF's 1020mm control-column spacing; **seat physical size itself is estimated**.
Recline/lift, fore/aft movement, armrest folding and harness fastening remain static.
Seat drawings, a known physical dimension, or the original mesh would be needed
to verify a dimensionally exact replica and hidden mechanisms.

## Airframe datum and selected PDF dimensions

Authoring: Blender +X captain, +Y aft, Z height; floor Z=0; MIP lower PFD/ND
reference edge Y=0. Runtime glTF: +X captain, +Y height, **-Z aft**. Units metres.
There is no longer an implicit `.42` airframe scale.

Authoritative inputs: `src/cockpit/homebuilder-dimensions.json`.
Current builder: `scripts/blender/build_cockpit_shell.py`, which dispatches to
`build_homebuilder_airframe.py`. The previous generator is preserved as
`build_cockpit_shell_legacy.py`; do not run it to generate current assets.

| Dimension | Selected value | Source / implementation |
| --- | --- | --- |
| Fuselage width at rear | 2450mm | p44; actual floor maximum width |
| Circuit-breaker span | 2400mm | p44; actual rear boundary |
| MIP to rear bulkhead | 1325mm | p9/12/14/47; actual bulkhead position |
| Door width × height | 560 × 1890mm | p45; actual door mesh |
| Bulkhead to door | 630mm | p45; separate rear passage |
| Rudder floor above flight-deck floor | 70mm | p19; actual raised floor geometry |
| MIP span | 1515mm | p9; source instrument carrier fitted to this span |
| Lower PFD/ND edge | 630mm above floor | p14/19; source instrument display datum |
| Forward overhead | 670 × 675mm | p32; runtime panel scale and support tray |
| Forward overhead endpoint heights | 1285 / 1585mm | p32; runtime placement and support tray |
| Aft overhead | 670 × 370mm | p37; structural tray, not a functional aft panel |
| Aft overhead endpoint heights | 1590 / 1690mm | p37; structural tray |
| Top glass spans, windows 1/2/3 | 1510 / 1780 / 2070mm | p7; actual pane corners |
| Bottom glass spans, windows 1/2/3 | 1660 / 2000 / 2300mm | p7; actual pane corners |
| Top red post clear spans | 1370 / 1600 / 1930mm | p7; actual inner post faces |
| Bottom red post clear spans | 1520 / 1820 / 2140mm | p7; actual inner post faces |
| CDU/quadrant/fire aft stations | 200 / 515 / 595mm | p11/12; separate support bays |
| Avionics rack | 455 × 490mm | p25; structural rack, incomplete panel population |

The page7 red spans are interpreted as inner post faces, not post centre lines:
the difference between red and blue spans gives the post width on each side.
Window3 therefore widens from 70mm at top to 80mm at bottom. Earlier placing the
post *centre* at the red span left a physical gap to the pane; this is corrected.

### Conflicts and unimplemented measurements

- The PDF alternates 1320/1325mm bulkhead setback; repeated drawings use 1325mm.
- Rudder-floor offsets vary 70–80mm; dimensioned p19 controls at 70mm.
- Forward-overhead 675mm length + 300mm rise implies **26.388°**, not exactly the
  approximate 25°. Endpoint heights/length win. Aft angle is similarly derived.
- Windshield side projection uses the approximate 45° rise/run. Longitudinal window
  stations, exact glass curvature, roof crown/liner contours and lower-wall taper
  are not fully dimensioned by the PDF and remain inferred.
- Six NG panes are retained; classic eyebrow-window sketches do not establish
  that this NG reference cockpit has eyebrow windows.
- Detailed glareshield footprint/slope/setback, main-panel profile/depth, circuit
  breaker hardware, rear pressure-shell curvature and sidewall trim remain incomplete.
  Some values are recorded in JSON as targets, not falsely described as implemented.
- Legacy instrument and flight-control assets have explicit placement adapters.
  **Their control shapes, overall yoke/column geometry and all module depth/slope
  relationships are not yet dimensionally exact.** This is not a certified full
  cockpit reconstruction or an external airframe/fuselage model.

## Evidence and validation

`assets/blender/inspection/seat-airframe/` contains six component renders, six
`compare-seat-*.png` user-reference pairs, airframe plan/cutaway views and live
captain/front/overhead/seat browser captures. Different camera views/lighting are
not measurement overlays. Comparisons remain useful for visible mismatch review.

`homebuilder-airframe-dimensions.json` in the inspection directory records explicit
dimension endpoints and PDF page numbers. `homebuilderAirframe.test.ts` additionally
decodes actual GLB vertex data to check floor/door size, pane spans and both post
faces; placement tests check the front datum and actual overhead slope/scale.

Latest checks: **241 tests pass**, typecheck/build pass; lint two pre-existing
warnings. Real browser click audits: **51 overhead/fuel + 14 MCP + 13 pedestal =
78 controls**, preserving selections/motion after metre-datum migration. All flap
and thrust travel samples and fire-test hold/release checked; no runtime exceptions.
The final seat/liner shape edits were then re-rendered; latest browser component
capture is recorded separately from these interaction audits.

Commands:

```sh
blender --background --python scripts/blender/build_cockpit_shell.py
blender --background --python scripts/blender/render_seat_airframe.py
node scripts/compare-seat-reference.mjs
```

PDF page rasterizer (macOS PDFKit): `scripts/render-measurement-pages.swift`.
Rendered source pages: `assets/blender/inspection/homebuilder-pages/`.

## Remaining goals

1. Further seat silhouette/mechanism/material matching, physical seat calibration
   and interactive adjustments; do not claim an exact replica yet.
2. Complete the remaining PDF structural constraints and module fitting, especially
   glareshield, window/roof contours, column/pedal dimensions and trim details.
3. Finish quadrant secondary controls; replace fire/radio/audio/transponder/trim
   placeholders one at a time with rendered reference comparisons.
4. Bind remaining cockpit hardware and model its powered/prerequisite-dependent
   effects; the overall simulator is not complete.
