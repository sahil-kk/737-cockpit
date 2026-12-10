# Centre console — first implementation checkpoint

## Findings

- Preserved source: 2,319 meshes, 1,746,321 polygon faces, 100 materials.
- Previous runtime backdrop: one joined mesh, 133,720 faces, 76 materials.
- Neither asset contains image-textured materials. Missing external texture downloads are therefore not the immediate explanation for the screenshot.
- `prepare_panel_backdrop.py` applied a 0.1 decimation ratio to every retained object, including small switches and lettering. That destroys detail and is a likely contributor to the visible faceting; material/lighting defects still need section-by-section review.
- 880 source meshes fall within the broad centre-console audit region. Their individual bounds and materials are saved in `assets/blender/inspection/centre-console-audit.json`.
- Source CDU housings occupy Blender X centres +0.069 and -0.0575, Y centre -0.8302, and Z approximately 1.057. The earlier generic CDU was mounted at forward coordinate 0.806 instead of 0.830.
- Runtime units are inherited from the source; do not interpret these bounds as certified aircraft dimensions.

## Ownership and first replacements

| Region | Previous owner | New owner/status |
| --- | --- | --- |
| Captain/FO CDU bays | Baked source and generic `cdu` catalog panel | `CentreCdu.tsx` and `centre-cdu.glb` |
| CDU source removal | Generic broad panel matching | Fully contained bounding boxes in `centre-console-layout.json` |
| Centre engine displays | Generic catalog / unfinished InstrumentPanel | Pending detailed rebuild |
| Throttle quadrant | Baked source plus generic quadrant | Pending detailed rebuild |
| Aft pedestal | Baked source plus catalog modules | Pending detailed rebuild |

Backdrop regeneration preserves centre-console meshes below 1,500 faces and retains 65% of larger centre-console meshes. The original source remains the reconstruction input.

## Deliverables

- `centre-console-blockout.blend` / `.png`: initial layout volumes, with sloped forward bays. This is an offline proportional blockout, not finished runtime geometry.
- `centre-cdu.blend` / `centre-cdu.glb`: recessed display, bezel, 12 line-select keys, legacy function keys, alphanumeric keypad, brightness keys, and mounting screws (71 selectable keys total).
- `centre-cdu-preview.png`: Blender visual checkpoint. Preview-only screen lettering is added after runtime export; the runtime screen uses a canvas texture.
- Two runtime CDUs share aircraft route data but have independent scratchpads, pages, brightness, and messages.
- Supported pages/actions: MENU, RTE origin/destination, PERF cruise-altitude entry, EXEC, CLR, text keys, and brightness. Other function keys explicitly show `KEY/FUNCTION INOP`.
- Each physical key uses the supplied button recording, even when the display is unpowered. Electrical power gates FMC data entry and display illumination.
- Reduced the close-range cockpit fill light: inverse-square falloff at the model's small scale had been washing out panel colors.

## Verification

- 52 unit/asset tests pass, including unique CDU key roots, required keypad keys, power gating and independent scratchpad submissions.
- Production build and TypeScript pass. ESLint reports only the three pre-existing instrument warnings.
- A real browser pointer click on the captain CDU A key rendered `A` in the scratchpad and started an audio buffer; no browser runtime exceptions.
- Replay that interaction with `SMOKE_POWER=1 SMOKE_X=1060 SMOKE_Y=730 SMOKE_CLICK_X=753 SMOKE_CLICK_Y=449 SMOKE_EXPECT_TEXT=A node scripts/browser-smoke.mjs`.

## Next visual checkpoint

Compare the CDU proportions, bezel depth, key spacing and seated-pilot readability against the reference. Continue with a detailed throttle quadrant, then centre displays and aft pedestal. This checkpoint is not a completed console or full FMC.
