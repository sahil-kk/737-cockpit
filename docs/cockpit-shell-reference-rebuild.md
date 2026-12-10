# Cockpit enclosure reference rebuild

## Corrected structure

The old enclosure had three front glass panes, floating side rectangles and gaps
between the glazing, roof, glareshield and sidewalls. The NG rebuild uses:

- Two forward No.1 windshields with one centre pillar.
- A No.2 sliding and No.3 fixed side window on each side: six panes total.
- Shared aperture corners, layered trim/reveals/seals and surrounding fasteners.
- Continuous windscreen cheeks, sills, sidewall caps and window tracks.
- A curved roof liner, shoulder panels and overhead cradle, joined to the rear wall.
- Reference-guided roof equipment covers, rope hatches, speaker grilles, spare-bulb
  access panels and sidewall pockets. These are scenery, not simulated controls.

Source photographs and attribution are in `assets/references/airframe/README.md`.
The aircraft is modeled without eyebrow windows. Photos guide shape and detailing;
they are not scaled engineering drawings, and no dimensional certification is claimed.

## Browser checks

The following images come from the actual app in Chrome:

- `assets/blender/inspection/shell-before-after.png`: same captain camera before/after.
- `assets/blender/inspection/shell-reference-comparison.png`: real photos beside the
  browser build. The photographic viewpoints differ; this is not a pixel-match test.
- `shell-after-centre.png`, `shell-after-captain-side-roof.png`,
  `shell-after-first-officer-side.png`: normal cockpit POV checks.
- `shell-roof-detail.png`: disposable inspection view of the aft roof.
- `shell-controls-check.png`: MCP left course still operates with the rebuilt shell.

Browser inspection identified and corrected a sill/sidewall slit and roof details
buried behind the liner. Runtime metadata confirms window numbers `[1,1,2,2,3,3]`.
Asset tests also assert shared corners between adjoining apertures.

```sh
blender --background --python scripts/blender/build_cockpit_shell.py
SMOKE_SEAT=CAPTAIN SMOKE_FRONT_POWER=1 SMOKE_X=800 SMOKE_Y=400 SMOKE_SCREENSHOT=assets/blender/inspection/shell-after-captain-forward.png node scripts/browser-smoke.mjs
SMOKE_SEAT=CAPTAIN SMOKE_FRONT_POWER=1 SMOKE_SHELL_ROOF=1 SMOKE_SCREENSHOT=assets/blender/inspection/shell-roof-detail.png node scripts/browser-smoke.mjs
node scripts/compare-cockpit-shell.mjs
```

Chrome smoke runs must be sequential (port 9233). The inspection-camera override
only affects its disposable browser tab; production mouse-look is unchanged.

## Remaining fidelity work

Exact shell dimensions, curved trim sections, vent/cover profiles, roof seams,
wear and seat contours remain approximate. Sliding windows and access covers do
not open; the current change concerns the enclosure, not new system simulation.
The outside view remains the existing static background. No flight dynamics or
external aircraft model has been added.

Validation: 116 tests, typecheck and production build pass; lint has two existing
warnings. Captain, centre, FO and roof captures had no browser runtime exceptions.
