# 737-800 centre console rebuild plan

## Scope and current problems

Implementation started: reference/geometry audit, console blockout and first CDU checkpoint. See `centre-console-audit.md`. The supplied screenshot is the defect reference; use real 737-800 NG photographs for the target layout.

Include the centre instrument stack, both CDU bays, throttle quadrant, and aft centre pedestal. Check adjoining captain/first-officer displays for alignment with this assembly.

Visible problems:
- Fragmented, bright triangular surfaces and faceted handles.
- Generic green-text panels placed over the existing cockpit geometry.
- Misaligned/overlapping bezels, blank CDU bays, and a detached-looking throttle panel.
- Unconvincing materials, proportions, control shapes, and lettering.

Code inspection also confirms that `InstrumentPanel.tsx` never initializes its display canvas. Its shared texture and console-log interactions do not constitute working aircraft displays.

## 1. Reference and geometry audit

- Collect front, side, and seated-pilot reference views of the 737-800 NG centre stack and pedestal; record source URLs and equipment variants.
- Produce an annotated panel layout, control inventory, and coordinate map. Establish dimensions from documented measurements where available, otherwise mark proportional estimates.
- Inspect the preserved source GLB alongside the optimized backdrop: normals, missing textures, triangulation, transforms, overlapping faces, and lighting exposure. Diagnose the white facets before deciding what to rebuild.
- Map existing runtime replacements and source meshes to each section so each surface has one owner.

Deliverable: reference sheet, mesh audit, and labelled placement drawing.

## 2. Blender blockout and alignment

- Establish one consistent scale and seated-eye reference camera.
- Block out the centre display stack, sloped CDU bays, throttle housing, and aft pedestal rails.
- Match silhouette, display openings, panel slopes, yoke clearance, and spacing before detailed modeling.
- Capture front and oblique comparisons against the chosen aircraft reference.

Acceptance: no floating panels, duplicated surfaces, clipping, or incorrect console silhouette.

## 3. Detailed components

- Centre stack: upper/lower centre display units, bezels, adjacent standby instruments and gear controls according to the selected reference configuration.
- CDU bays: two independent units with recessed screens, six line-select keys per side, function keys, alphanumeric keypad, and brightness controls.
- Throttle quadrant: paired thrust levers, reverse-thrust levers, speedbrake, gated flap lever, fuel control levers, trim wheels/indicators, and parking-brake control.
- Aft pedestal: reference-matched radio tuning, audio control, transponder, trim, and fire-control modules in their proper positions.
- Give every moving part its own pivot and stable control ID. Keep mounting hardware static.

Acceptance: controls remain recognizable and readable from the pilot seat and in close-up.

## 4. Materials, lettering, and lighting

- Restore charcoal/gray panel finishes, dark display glass, ivory markings, rubber grips, and restrained metal highlights.
- Use bevels and appropriate smooth/hard normals to remove the shattered appearance.
- Build a consistent label atlas from reference lettering; confirm font choice through visual comparison rather than claiming an exact font without evidence.
- Tune exposure with neutral lighting first, then test day/night panel illumination.

## 5. Displays and control behavior

- Replace generic diagnostic readouts with separate upper/lower engine-system display layouts; provide properly mapped, independently updated textures.
- Initialize canvas textures correctly and implement power-off/brightness states.
- Give each CDU a real scratchpad and mapped keys using supported FMC state. List unimplemented pages explicitly in the implementation scope.
- Bind levers, detents, gates, and buttons to authoritative aircraft state. Specify ranges, return-to-rest behavior, and animation axes per control.
- Use the supplied toggle recording for switches/detents and button recording for push keys. Play once per accepted action.
- Keep PFD/ND work as a separately specified adjoining-display task; these are not substitutes for centre engine displays.

## 6. Integration and acceptance

- Export reproducible `.blend` and GLB assets from project-owned scripts.
- Replace superseded geometry section by section using the ownership map.
- Verify cold-and-dark and powered states, rapid clicking, lever bounds, CDU input, sound playback, and state synchronization.
- Check visual results at the same viewpoint as the user's screenshot, plus close-up and both pilot seats.
- Run targeted behavior tests, TypeScript, lint, build, and browser checks; measure runtime loading/rendering cost.

## Execution order

1. Reference/mesh audit and full-console blockout.
2. One finished CDU bay as the first visual-quality checkpoint.
3. Throttle quadrant and adjacent structure.
4. Centre displays and standby/gear controls.
5. Aft pedestal modules.
6. Full integration, lighting, and visual/interaction acceptance.

The first review should show a reference comparison and Blender render, not merely a successful build log.
