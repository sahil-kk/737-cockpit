# Full overhead image comparison (2026-09-28)

The user's five-image message distinguishes two tasks: (1) leave visible windshield glazing between the glareshield/front instruments and overhead, and (2) replace the oversized rectangular switch handles with the original Blender prototype's round metal bezel, narrow steel stem and ivory tip. The last image is the target **full overhead**, while the preceding whole-panel image shows the old in-app state. The user has since saved the target bytes at [`assets/references/overhead/full-overhead-target.png`](../assets/references/overhead/full-overhead-target.png). Use that file for every visual iteration.

Durable local comparison checkpoints:

- `assets/blender/toggle-preview.png` — the original shared Blender switch prototype (image 3's design).
- `assets/blender/reference-overhead-preview.png` — assembled straight-on generated panel, including the separate fuel insert.
- `assets/blender/inspection/captain-overhead-after.png` and `fo-overhead-after.png` — actual cockpit renders after moving the carrier and panel.
- `assets/blender/inspection/overhead-target-vs-render.png` — direct side-by-side of the saved target and latest orthographic render.

Changes made against the complaint: the assembly now sits higher and farther aft, is shallower fore-to-aft, and no longer collides with the ceiling carrier. The shared toggle geometry replaces the chunky rectangular tips on both the main overhead and all six fuel pumps. The bottom strip has angled corners like the reference's lower silhouette. Electrical, fuel and other supported controls retain their existing bindings; remaining static hardware is only decorative. Continue comparing positions, hardware counts, legends and panel finish against the saved photo, not this textual checkpoint.

The crew eye lines were raised from 1.22 to 1.32 source units. Against the stored photo, the model gained the alternate-flap guard, circuit-breaker recess, window-heat/probe detail, hydraulic low-pressure row, three air-conditioning selector arcs, recorder indicators, bus-transfer routing and levers, and a denser landing/start light strip. The red disconnect guards and DRIVE annunciators were aligned into the standby-power zone. Pale inserts use dark printed lettering.

The next passes widened the authored panel to near-square proportions, fitted its fuel module within the left bay, rebuilt the electrical source selectors as ivory paddles, added a raised bus-routing plate, enhanced pressure/temperature/cabin gauges, and modeled the four-mode pressurization annunciator row, altitude chart and cutout slab. Six deterministic paint maps give the panel and fuel insert a subtle worn finish in both Blender and the runtime GLBs; **these are generated noise, not the user's photograph baked under controls**. The supported MANUAL mode indicator now follows its control rather than staying lit. Run `sh scripts/compare-overhead.sh` after rebuilding the previews to refresh the side-by-side image.

The target still has more exact printed legends, densely arranged hardware and richer physical wear than this original 3D model. The diagonal watermark in the photo is not aircraft hardware and should not be modeled.

## 2026-10-05 correction

The lower strip uses the shared rounded toggle geometry, not the separately authored
rectangular slot switches from the previous iteration. Reference comparisons also
corrected the standby selector/guard layout, bus-transfer and generator rows, cooling,
emergency/sign/call rows, navigation/window-heat placement, hydraulic pump row, door
annunciators, recorder and cabin gauges. `overhead-target-vs-render.png` reflects the
latest version. Control position tests and absence-of-duplicate tests protect these
changes, but do not establish exact aircraft fidelity. Two oxygen switches in the
navigation bay are retained prototype controls, not hardware present in the target.
Several other reference-only components remain inert or have selection-only behavior.
