# Measures

Written on 2026-12-04, before any example has been run with this project's code. The bar below is fixed. If it changes, the change gets a dated note here, and the old bar stays visible.

## What is being tested

three.js checks its examples in CI by comparing a screenshot with a stored one. 62 of its 620 examples are skipped (the exception list in `test/e2e/puppeteer.js`, three.js `dev` at 611543dd). The CI runner captures each example on its first frame with the clock stopped at 0. So examples that build up over many frames (progressive lightmaps, light-probe baking, path tracing, temporal denoising) or load content late can't be tested.

This project steps frames on a virtual clock, waits for the GPU between frames, and takes the screenshot once the image stops changing. The aim is to take examples off that list.

## Setup the numbers come from

- GitHub Actions `ubuntu-latest`, with the same Chrome flags, software GPU, viewport (800×500, scaled to 400×250) and JPEG baselines as three.js's own CI.
- One pinned three.js commit per run; the commit is recorded with each result.
- A "rerun" is a fresh job on a fresh runner, from page load to verdict.

## Measures and bar (deadline 2026-01-03)

**M1: examples off the skip list that stay green**
- Counted: an example that passes 20 of 20 reruns of the same commit.
- Bar: at least 8 examples.
- Upstream bar: at least 2 pull requests to mrdoob/three.js, opened with green CI, that together remove at least 5 examples. Whether they merge by the deadline is up to the maintainers, so merging is reported but not part of the bar.

**M2: false alarms on unchanged builds**
- Bar: 0 failures in 20 reruns of each unskipped example.
- Across 5 reruns of the full suite with this project's change, no example that passes on three.js `dev` may fail.
- For reference, three.js `dev` CI passed 97 of its last 100 runs (2026-11-23 to 2026-12-04); 2 failed, and 1 had no result.

**M3: catch rate on injected bugs**
- Bugs are injected into an otherwise unchanged example before its first frame:
  - hide one mesh
  - replace one texture with a checker
  - scale UVs ×4
  - flip a material's side
  - remove a light
  - change a material colour
  - in WebGL pages, break single draw calls
- A bug counts only if it changes at least 0.2% of the frame (200 pixels at 400×250) against a clean render with the same seed. This floor is fixed now.
- Bar: at least 90% of counted bugs make the test fail.
- If the comparison rule is changed, the new rule must catch no fewer of the same bugs than three.js's current rule.
- Real bug: three.js r161 shipped webgl_shadowmap_progressive rendering black (issue #27809). r161 must fail, and r162 must pass.

**M4: CI cost**
- Bar: no more than 60 seconds added to the slowest CI shard.

**Reported, not gated:**
- For caught WebGL bugs, how often the draw call that was broken is ranked first.
- Every miss is listed with its size.

## Notes added later

**2026-12-04, after the first 5 reruns** ([skip-list-2026-12-04.md](skip-list-2026-12-04.md)): 15 skipped examples already pass unchanged. This note makes M1 stricter.
- M1's 8 examples count only examples that pass because of this project's changes (frame stepping, the virtual clock or the comparison).
- Removing the 15 stale entries is reported on its own line and doesn't count toward the bar.
- The same goes for examples that only need a new screenshot made on the CI setup.

## First examples planned

Chosen from reading the code. Week 1 measures why each one actually fails before any of them is worked on.

1. webgl_shadowmap_progressive
2. webgpu_shadowmap_progressive
3. webgpu_tsl_noise_smoothing
4. webgl_morphtargets_face
5. webgpu_morphtargets_face
6. webgpu_materials_matcap
7. webgpu_generator_city
8. webgpu_storage_buffer
9. webgl_video_panorama_equirectangular
10. webgpu_renderer_pathtracer (stretch)
