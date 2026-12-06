# threejs-regress

Screenshot tests for WebGL and WebGPU pages that take more than one frame to look right.

three.js skips 50 of its examples in its screenshot CI (as of 2026-12-05; 62 of 620 when this project started). Its test runner captures every example on its first frame with the clock stopped. Anything that builds up over frames, such as progressive lightmaps, light-probe baking, path tracing or temporal denoising, can't be checked, and neither can content that finishes loading late. New features of this kind are added to the skip list. One of them shipped in release r161 rendering a black screen (three.js issue #27809) while it was skipped.

This project steps frames on a virtual clock, waits for the GPU between frames, and takes the screenshot when the image stops changing. The goal is to take examples off three.js's skip list, with the changes sent upstream as small pull requests.

## Status

Week 1 (December 2026). Nothing here is usable as a tool yet.

- [docs/measures.md](docs/measures.md): the measures and the bar for calling this a success, written before any example was run.
- [docs/skip-list-2026-12-04.md](docs/skip-list-2026-12-04.md): all 62 skipped examples run 5 times on three.js's CI setup, and what each one does. 13 pass all 25 reruns unchanged, and 12 of those came off three.js's list in [mrdoob/three.js#35841](https://github.com/mrdoob/three.js/pull/35841), merged on 2026-12-05. 18 fail because the first frame isn't the finished picture.
- [.github/workflows/e2e.yml](.github/workflows/e2e.yml): reruns three.js's own e2e test, unchanged, on that setup.

## License

MIT
