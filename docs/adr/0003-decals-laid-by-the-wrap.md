# Decals are laid on the skin by the Wrap

The Wrap (`src/try-on/wrap.ts`) gives each vertex near a Decal geodesic (s, t) coordinates with a discrete exponential map, so a Design follows the skin and unrolls round a limb. A projection, through three.js `DecalGeometry` or a TSL projector, stretches where the skin turns away and cannot reach round a limb. The Wrap runs on the CPU over the static Body mesh, so posing the Body would mean baking the pose into static geometry first.
