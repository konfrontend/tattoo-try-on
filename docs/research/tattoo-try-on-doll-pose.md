# Tattoo try-on: posing the Doll while the Wrap still works

Context: the Doll prototype (`src/doll/`) loads the MakeHuman base mesh as static geometry in its default A-pose, applies one Catmull-Clark step, and lays a Design on the skin with the Wrap (`src/doll/wrap.ts`), a CPU discrete exponential map over vertex positions and normals. The Decal (`DecalGeometry`) is the fallback. Some skin is hard to see or folded in the A-pose: the inner upper arm, the armpit and ribs, the inner thigh.

Question (GEM-477): can the Doll be posed on the baseline iPhone SE (2nd generation, A13) while the Wrap keeps working, and does pose belong in v1, later, or never?

Researched 2026-11-16. Sources are the `makehumancommunity/mpfb2` repo at commit `9de0707` (2026-11-12), the `makehumancommunity/makehuman` repo, and the three.js r187 source in `node_modules/three`. Rig and weight files were downloaded and measured with a throwaway Node script; the script is not in the repo, so the method is described next to each number. Nothing was run on a phone. Claims without a primary source or a measurement are marked **(unverified)**.

---

## Answer

**Later, not v1. When it comes, preset poses only. Free posing: never.**

- It is feasible. The rig and skin weights are CC0 and are plain JSON next to the `base.obj` the prototype already downloads. A pose bakes to static geometry on the CPU in about 3 ms on a laptop. The Wrap does not need to change, and it does not even need to run again after a pose change.
- It is not worth it in v1. Linear blend skinning without correctives is worst exactly where pose would be used: a raised arm, a bent elbow, a bent knee. At a 90° bend the skin at the joint keeps 71% of its width, at 135° it keeps 38%. A Design shown on that skin would look wrong in the one place the customer is looking.
- The v1 Body parts are framed views of an A-pose Doll, and the A-pose already shows each of them.

---

## 1. Rig and skin weights under CC0

**Licence.** `LICENSE.md` in mpfb2, section C, lists what counts as an asset: "The base mesh and proxies", "Rigs, poses and expressions", "JSON data with mesh information". It then says "These assets have been released under CC0 1.0 Universal" ([LICENSE.md](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md), [LICENSE.ASSETS.md](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.ASSETS.md)). Rigs and weights are named explicitly, so they are covered. The MakeHuman repo's `LICENSE.md` has the same section C ([makehuman LICENSE.md](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md)).

**Files.** All in [`src/mpfb/data/rigs/standard/`](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/rigs/standard):

| Rig | Bones | Rig file | Weights file |
| --- | --- | --- | --- |
| `game_engine` | 53 | `rig.game_engine.json`, 41 KB | `weights.game_engine.json`, 3.0 MB (365 KB gzip) |
| `default` | 163 | `rig.default.json`, 126 KB | `weights.default.json`, 5.0 MB |
| others | | `cmu_mb`, `mixamo`, `mixamo_unity`, `openpose`, `game_engine_with_breast`, `default_no_toes` | one weights file each, except `default_no_toes` |

The MakeHuman repo ships only the default rig: `makehuman/data/rigs/default.mhskel` and `default_weights.mhw` ([directory](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/rigs)).

**Weights format.** Documented in [`docs/fileformats/weights.md`](https://github.com/makehumancommunity/mpfb2/blob/master/docs/fileformats/weights.md): a `weights` object maps each bone name to an array of `[vertex_index, weight]` pairs, where the index is a "Zero-based vertex index into the mesh". Measured on the downloaded files:

- Body vertices are OBJ indices 0 to 13,379, and every one of them is weighted. Weights sum to 1 per vertex (no vertex is off by more than 0.01).
- `game_engine`: 1 to 6 bones per body vertex. 12,772 of 13,380 vertices have 4 or fewer. Cutting to the 4 largest and renormalising drops at most 3.4% of a vertex's weight.
- `default`: 1 to 8 bones per body vertex. Cutting to 4 drops up to 30% of a vertex's weight, so it does not fit a 4-influence skin without visible change.
- All 19,158 OBJ vertices are weighted, including the `joint-*` helper cubes. A posed joint position can therefore be skinned like any vertex.

**Rig format.** Each bone has `parent`, `roll`, and a `head` and `tail`. In `game_engine`, 105 of the 106 ends use `"strategy": "CUBE"` with a `cube_name` such as `joint-l-elbow`: the joint sits at the centre of that helper cube in `base.obj`. `src/doll/body.ts` already computes those centres as `Body.joints`. The arm chain is `spine_03` > `clavicle_l` > `upperarm_l` > `lowerarm_l` > `hand_l`; the leg chain is `pelvis` > `thigh_l` > `calf_l` > `foot_l`. The `game_engine` rig has no twist bones. The `default` rig splits each limb segment in two (`upperarm01.L`, `upperarm02.L`, and so on).

**Recommended rig: `game_engine`.** It fits 4 influences per vertex, has 53 bones, and its joints are all ones `body.ts` already reads.

**How it reaches the browser.** Two routes:

1. **Direct (recommended).** Add the two JSON files to `scripts/fetch-assets.mjs`, the same way `base.obj` is fetched. A build step packs the weights into two typed arrays, 4 bone indices and 4 weights per body vertex. That is about 107 KB at one byte each **(estimate)**. No Blender is involved, and the vertex order stays the one the Wrap's adjacency is built on. One trap: `loadBody` re-indexes body vertices in order of first appearance in the faces (`local()` in `body.ts`), so weights must go through the same remap.
2. **Blender + MPFB2 to GLB.** Add the rig in MPFB2 and export glTF. three.js `GLTFLoader` maps `JOINTS_0` and `WEIGHTS_0` to `skinIndex` and `skinWeight` (`GLTFLoader.js:2339`), and has no mapping for `JOINTS_1`, so 4 influences is the limit there too. The exporter may split vertices along UV seams and normals **(unverified for this mesh)**, which would break the welded adjacency the Wrap walks. This route replaces the OBJ pipeline and is more work for no gain.

MPFB2 ships only T-pose files under `src/mpfb/data/poses/`. There is no CC0 library of preset poses to reuse; poses must be authored.

---

## 2. Baking a pose to static geometry

**The Wrap is unchanged.** `wrap()` reads `body.geometry.attributes.position` and `.normal` and the adjacency. A bake that overwrites those two arrays in place and sets `needsUpdate` leaves the Wrap, the raycast and `DecalGeometry` seeing a static mesh. Topology does not change, so `offsets` and `adjacency` stay valid.

**Skin the cage, then subdivide.** Weights exist for the 13,380 cage vertices, not for the vertices the Catmull-Clark step adds. Catmull-Clark with fixed topology is linear in the cage positions, so it can be stored once as a sparse matrix (334,452 non-zeros for this mesh) and reapplied after each skinning pass. This is the same order Blender uses (armature modifier below subdivision) and gives smoother joints than skinning the subdivided mesh with interpolated weights.

**Measured cost.** Node 24 on an Apple M1 Pro, `game_engine` rig, 4 influences, median of 60 runs:

| Step | Time |
| --- | --- |
| 53 bone matrices | 0.01 ms |
| Skin 13,380 cage vertices | 0.20 ms |
| Subdivide to 53,514 vertices (sparse matrix) | 0.86 ms |
| Recompute vertex normals over 107,024 triangles | 2.31 ms |
| **Whole bake** | **3.3 ms** |

A rest-pose bake reproduces the cage to within 3e-8 m, which checks the matrices.

**iPhone SE (2nd gen).** Not measured. The A13 is slower per core than the M1 Pro and Safari runs JavaScriptCore, not V8. A factor of 2 to 4 gives 7 to 13 ms **(estimate, unverified)**. Even at 10 times the laptop figure a bake is 33 ms, which is fine for a pose change and close to fine for a slider drag. The two new buffers to upload are 53,514 × 12 bytes each, about 0.64 MB each.

**The mesh is 107k triangles, not 55k.** One Catmull-Clark step on 13,378 quads gives 53,512 quads, which `body.ts` splits into 107,024 triangles. The ticket's "about 55k" matches the vertex or quad count.

**three.js built-ins are the slower path.** `SkinnedMesh.applyBoneTransform(index, target)` (`src/objects/SkinnedMesh.js:319`) skins one vertex with 4 influences and one `Matrix4` multiply per influence; it also transforms directions when given a `Vector4` with `w = 0`. `SkinnedMesh.getVertexPosition` (line 213) calls it, and `SkinnedMesh.raycast` goes through `getVertexPosition` for every triangle corner. `BufferGeometryUtils.computeMorphedAttributes` (`examples/jsm/utils/BufferGeometryUtils.js:902`) bakes a skinned mesh per triangle corner, and its doc comment names decals on skinned meshes as the use case. These work, but they skin the 53,514 subdivided vertices, which have no weights, and they redo the bone matrix product per vertex. A plain loop over typed arrays, as measured above, needs no `SkinnedMesh` at all. GPU skinning (`skinning` and `computeSkinning` in `src/nodes/accessors/Skinning.js`) keeps posed positions on the GPU, where the Wrap and the raycast cannot read them.

---

## 3. A placed Design through a pose change

**Placement.** `Placement` in `src/doll/scene.ts` stores a world-space `point`, the `face` (three body vertex indices), `width`, `angle` and `opacity`. Vertex indices survive a bake. The world point does not. Store the point as barycentric weights on `face` and recompute it from the posed positions. The up direction comes from two joints of the Body part (`Part.from`, `Part.to`); skin those joints with the same bone matrices and derive `up` from the posed joints. `angle` is relative to that up and needs no change. So "same triangle, same up direction" holds.

**Wrap.** The Wrap's result is one UV pair per body vertex on a mesh that shares the body's position and normal attributes (`wrapGeometry` in `scene.ts`). After a bake those attributes hold the posed skin, and the UVs are still attached to the same vertices. The Design follows the skin with no recompute, and stretches where the skin stretches, as ink does. Re-running the Wrap in the new pose would instead re-lay the Design at its nominal size, so it would slide over the skin away from its centre. That is wrong for a tattoo.

This leaves one choice for a prototype to settle: in which pose a Wrap is computed. Always using the rest pose makes a Design look the same however it was placed, but the rest pose is where the armpit and groin are folded. Using the pose at placement time lays the Design on open skin, at the cost of pose-dependent results.

**Decal.** `DecalGeometry` reads `geometry.attributes.position` directly (`DecalGeometry.js:93`) and builds its own clipped triangles, so it must be rebuilt after each bake with the recomputed point and orientation. It works, but a re-projected Decal does not stretch with the skin: its footprint on the skin changes between poses.

---

## 4. Linear blend skinning at shoulder, elbow and knee

MPFB2 has no pose-driven corrective shapes for these rigs: the shipped weight files contain only bone groups, one per bone (53 of 53, 163 of 163), and no `mhmask-*` groups. `weights.md` says `mhmask-preserve-volume` controls "Blender modifier behavior", which is Blender's own volume-preserving skinning and does not exist in three.js.

Linear blend skinning averages bone matrices. Where two bones at angle θ share a vertex equally, the averaged matrix scales the skin by cos(θ/2) across the bend. This is the known "collapsing elbow" and "candy wrapper" defect described in Kavan et al., "Skinning with Dual Quaternions" (2007) **(cited from memory, not re-read for this note)**.

Measured on this mesh: for each cage vertex, the smallest singular value of its blended bone matrix, with real `game_engine` weights. 1.00 means the skin keeps its size; 0 means it collapses to a line.

| Pose | Worst vertex | Vertices under 0.9 | Vertices under 0.7 |
| --- | --- | --- | --- |
| Elbow 90° | 0.71 | 89 | 0 |
| Elbow 135° | 0.38 | 106 | 65 |
| Knee 90° | 0.71 | 96 | 0 |
| Knee 135° | 0.38 | 111 | 73 |
| Arm raised 90° from the A-pose | 0.71 | 168 | 0 |
| Arm raised 135° | 0.38 | 217 | 113 |
| Forearm twist 90° | 0.71 | 89 | 0 |
| Upper arm twist 90° | 0.71 | 168 | 0 |

The worst values equal cos(θ/2), so some vertices at every joint sit on an even split. The `default` rig gives the same worst values when only its first limb bone is rotated.

Reading:

- The damage is local: about 90 to 220 of 13,380 cage vertices per joint. Mid-limb skin (forearm, thigh, calf, upper arm) is rigid and unaffected.
- Up to about 60° the loss is under 14% (cos 30° = 0.87) and reads as a slightly thin joint.
- At 90° the joint is visibly pinched. A fully bent elbow or knee (135° and more) collapses and the surfaces pass through each other. Nothing in the pipeline resolves self-intersection.
- Twist is worse on the `game_engine` rig than the numbers show, because it has no twist bones: the whole twist lands in one ring of vertices at the joint.
- No renders were made. How bad these numbers look on screen with a Design on the skin is **unverified**.

Fixes all cost authoring or code: a corrective shape per pose made in Blender, dual quaternion skinning (removes the collapse, adds a bulge), or helper bones.

---

## 5. Preset poses or free posing

**Free posing: not realistic.** It needs a manipulation UI on a phone that already uses drag for orbit and for moving the Design, joint limits per bone, and it exposes every bad angle in section 4. None of it serves the Try-on's purpose.

**Preset poses: realistic, and they do not need a runtime rig.** A preset is a fixed target, so it can be authored once in Blender with MPFB2, corrected by hand where the joint pinches, and exported as cage vertex positions in the same vertex order. In the browser a preset is then one more `Float32Array` of 13,380 positions (160 KB raw), pushed through the same subdivision matrix. The helper joint cubes are part of the same mesh and carry weights, so posed joints come out of the same export. This removes the weights, the skeleton and the skinning loop from the client, and it is the only route that includes correctives. Whether Blender's OBJ export keeps MakeHuman's vertex order is **unverified**; MPFB2 depends on that order internally, so it is likely.

The in-browser rig from section 1 is the alternative when poses should be tweakable in code without Blender. It is cheap (section 2), but every preset then carries the uncorrected joints of section 4, so poses would have to stay near 60° or below.

Useful presets are few: arm raised (inner upper arm, armpit, ribs), arm forward with the palm up (inner forearm), leg turned out (inner thigh). The arm raised pose is both the most useful one and the worst case for uncorrected skinning.

---

## Recommendation

1. **v1: no pose.** Ship the A-pose Doll with the curated Body parts.
2. **Later: preset poses.** Start with one, arm raised. Prototype both routes on that pose and compare them on screen: positions authored in Blender with a hand correction, and the in-browser `game_engine` rig at a reduced angle.
3. **Never: free posing.**

Decisions that can be taken now to keep "later" cheap:

- Store a placement's point as barycentric weights on its face, not as a world point.
- Keep the cage and build the Catmull-Clark step as a reusable sparse matrix, so new cage positions can be subdivided without rebuilding topology.

---

## Open questions

- Bake time and upload cost on an iPhone SE (2nd gen) in Safari. Estimated only.
- How the pinched joints look on screen at 60°, 90° and 135° with a Design across them.
- Whether a Wrap is computed in the rest pose or in the pose at placement time (section 3).
- Whether a Blender export of a posed MPFB2 body keeps the base mesh vertex order.
- Whether Body types change the picture. MakeHuman targets move the cage and the joint cubes together, so the same weights should apply to every Body type **(unverified)**; authored preset positions would be needed once per Body type, or stored as offsets.
