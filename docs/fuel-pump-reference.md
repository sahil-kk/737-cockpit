# Photo-guided fuel pump insert

The user-supplied fuel-panel image is the visual reference. `scripts/blender/build_fuel_pump_reference.py` generates editable `assets/blender/fuel-pump-reference.blend`, runtime `public/models/fuel-pump-reference.glb`, and [a straight-on comparison render](../assets/blender/fuel-pump-reference-preview.png). The image is not baked into the model as a texture.

The insert reproduces the reference's three-zone composition: slate upper plate with blue valve indications and a black fuel-temperature gauge, pale crossfeed/routing plate with a single ivory selector and centre pumps, and pale lower plate with four wing-pump switches and amber low-pressure lenses. Metal screws, engraved OFF/ON labels, and manifold traces are authored geometry. **Only one lever is built for each pump**; the photograph's simultaneous ON/OFF switch examples are not duplicated.

The six pump pivots are bound to `FuelState`, and all six `LOW PRESSURE` lenses/legends respond to power, pump selection and tank pressure. Crossfeed, valve indications and temperature gauge are visual-only because this ground-operations prototype has no modeled crossfeed/transfer or fuel-temperature system. The displayed needle and valve lamps are not live measurements.

The pale plate uses dark engraved text and a restrained runtime material fill so it stays readable under the cockpit's grazing overhead light; the reference render uses neutral studio lighting. Dynamic LOW PRESSURE lettering dims with the lens when off.

Visual review: compare the orthographic render with the user's reference, then inspect the insert from the captain and F/O seats at the available cockpit zoom. Mounting into the angled overhead compresses it in perspective, so text is best judged in the straight-on preview. The model is an original approximation rather than a pixel-identical transcription of the reference photograph.
