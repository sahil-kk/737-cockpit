# Panel paint and amber annunciators — 2026-10-06

## Amber warning appearance

The reference has opaque black lenses with luminous amber lettering and a thin
amber outline. The old material illuminated the entire lens brown. The overhead
and fuel insert now share black-face/legend/outline authoring, with mesh-baked
bold condensed lettering and fitted text margins. Door-cluster spacing also no
longer lets EQUIP overlap LEFT AFT OVERWING.

`annunciatorAppearance.ts` keeps modeled amber lenses non-emissive and switches
only their text and outline. Saturated signal legends bypass filmic tone mapping,
which otherwise washed them toward pale yellow. Blue/green warning rendering and
front-panel pushbutton lights are separate; this is not a claim that every light
in the cockpit has been re-authored.

The door cluster is still reference artwork: there is no door-open simulation,
and this change does not manufacture door states. Modeled pump/electrical warning
legends and their outlines continue to follow their existing prerequisites.

Browser evidence: `assets/blender/inspection/overhead-segments/door-annunciators.png`.
A real hydraulic-engine-pump click verified zero glass emission, active amber
legend and perimeter emission, selection/audio, and no runtime exceptions:
`assets/blender/inspection/amber-legend-powered-check.png`.

## Front panel paint

Compared the app with the persisted ATA 737-800 interior photograph. Replaced the
blue-black MIP material with medium neutral-grey paint, reduced its metallic/glossy
response and rebuilt the baked paint map. Charcoal bezel/recess and black leather
glareshield materials remain distinct; selectors are warm ivory, not grey-green.
Neutral bounced daylight now reaches crew-facing instrument surfaces, rather than
relying solely on a key light behind them. Panels remain grey with the aircraft
power off; the live displays still follow electrical state.

Evidence: `assets/blender/inspection/front-panel-colour-comparison.png` contains
same-camera cold-state before/after images and a real-photo/powered-browser pair.
The real photograph has a different exposure and viewpoint; this is a visual
palette correction, not a certified paint match or colourimetric calibration.

## Verification

119 tests, typecheck and production build pass. Lint has the same two pre-existing
warnings. Browser checks verified an active black-face amber warning and a powered
MCP course-selector click with no runtime exceptions.

Blender exports were regenerated. The optional overhead Cycles preview initially
timed out after a successful GLB export, then completed with
`OVERHEAD_PREVIEW_SAMPLES=4 OVERHEAD_PREVIEW_SCALE=70`. The 2000px browser captures
remain the primary runtime comparison evidence.
