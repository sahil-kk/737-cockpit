# Centre console: component checkpoint, 2026-10-08

This is an initial replacement checkpoint, **not a completed or exact 737 console**.
Work proceeds one component at a time: build → component render → runtime render
→ reference comparison → click tests → corrections.

## References and dimension confidence

- Original ATA 737-800 photo: `assets/references/centre-console/737-800-ata.jpg`.
  See reference README for attribution/license. Low-resolution and perspective;
  adequate for arrangement, not precise engineering dimensions.
- Markuspilot homebuilder measurement sheet:
  `assets/references/centre-console/737-homebuilder-measurements.pdf`.
  https://markuspilot.com/html/BOEING%20737%20MEASUREMENTS.pdf
  Author describes mixed own/internet measurements, accuracy approximately 10mm,
  recreational simulator use only. **Not Boeing production data**.
- IPECO seat diagram and actual seat photo from
  https://my737ng.com/hardware/boeing/ipeco-737-pilot-seat/ .
  `ipeco-seat-reference.jpg` / `ipeco-seat-photo.jpg` are reference-only,
  not runtime textures. Diagram identifies a **737-500** seat. NG seat variants,
  exact dimensions, headrest configuration and upholstery remain unverified.

## Component 1: throttle quadrant

Replaced the generic four-handle flat panel and separate generic fuel-switch panel.
Authored arched deck, two distinct thrust/reverse assemblies, unequal flap and
speedbrake handles, paired marked trim wheels, fuel start levers and fasteners.

| Dimension | Homebuilder reference | Authored nominal |
| --- | --- | --- |
| Thrust lever total height | 185mm | 185mm from nominal deck datum |
| Thrust grip | width50mm / diameter30mm | 50mm / 30mm |
| Speedbrake height / grip | 150mm / 25×15mm | 150mm / 25×15mm |
| Flap height / grip | 110mm / 40×30mm | 110mm / 40×30mm |
| Trim wheel diameter / width | 228mm / 30mm | 228mm / 30mm |

Housing footprint, sockets, reverse profile, travel angles and detail placements
remain estimates. Runtime scale is **0.42**, matching the existing reduced-scale CDU
scene. World placement `[.003,1.054,.625]` retains the established console bay;
global cockpit scale/placement has NOT been certified against aircraft drawings.

Six controls are bound: thrust1/2, flap selection, speedbrake selection, fuel1/2.
Flap animation uses the index within `0/1/2/5/10/15/25/30/40`, not degrees divided by
eight. Click increases; Shift-click decreases. Selection is distinct from physical
aircraft output. **Reverse paddles and trim wheels are presently visual hardware**;
reverser actuation, linked trim motion, parking-brake relocation and stabilizer
trim scales/cutout switches still require implementation.

## Seat construction checkpoint

Replaced stacked boxes with paired floor tracks, open lifting linkages, pan frames,
bolstered cushions/backrests, lumbar pads, headrests, armrest supports, adjustment
handles and harness webbing/buckles. Added an original generated upholstery grain
texture; no online photographs are used as runtime textures. Seats are scenery:
adjustment, armrest folding, recline and harness attachment are not interactive yet.
Dimensions and mechanisms are photo-guided approximations, not an exact IPECO model.

## Render and interaction evidence

In `assets/blender/inspection/`:
- `quadrant-component-perspective.png` / `quadrant-component-plan.png`
- `seat-component-perspective.png`
- `quadrant-browser-perspective.png` / `seat-browser-perspective.png`
- `console-checkpoint-browser.png` (whole pedestal plan, initial checkpoint)
- `quadrant-reference-component-browser.png` / `seat-reference-component-browser.png`
  (reference / Blender / browser; differing viewpoints, NOT dimensional overlays)
- `pedestal-switch-browser-audit.json`: 13 live controls, including repeated forward/
  backward traversal of all throttle/flap/speedbrake selections; fire-test hold/release.

234 tests pass; build/typecheck pass. Lint: two existing warnings, no errors.
No browser runtime exceptions during latest audits.

## Next components, in order

1. Finish quadrant secondary hardware and kinematics; verify housing and datum placement.
2. Fire panel: real red pull handles and test/detector controls, not white generic toggles.
3. Three-column aft pedestal rack and full-size panel bays (sheet: approximately
   455mm wide × 490mm deep, three 147mm columns; estimated source, not certified).
4. VHF radio, NAV radio, audio, transponder, trim/door panels—each separately rendered.
5. Resolve exact NG seat variant, seat dimensions and mechanical adjustments.

The fire/radio/audio/transponder/trim panels **remain generic placeholders** today.
