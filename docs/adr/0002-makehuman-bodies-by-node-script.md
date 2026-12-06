# Body types come from MakeHuman's CC0 body, built by a Node script

Every visitor downloads the Body, so its licence must allow redistribution with no non-commercial restriction. MakeHuman's base mesh and targets are CC0; SMPL and SMPL-X are non-commercial. Use only MakeHuman's core assets, since community skins and clothes can be CC-BY.

`scripts/build-bodies.ts` adds MakeHuman's macro targets to `base.obj` from a pinned MPFB2 commit. That keeps the quads, the vertex order and the `joint-*` helper cubes, which the Try-on needs for the shared `quads.bin`, the Wrap's adjacency and Body part framing. Blender's glTF export triangulates the quads, drops vertex groups and reorders vertices. Blender with MPFB2 stays an option for a posed Body.
