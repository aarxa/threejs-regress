# threejs-regress

Screenshot tests for WebGL and WebGPU pages that take more than one frame to look right.

three.js skips 62 of its 620 examples in its screenshot CI. Its test runner captures every example on its first frame with the clock stopped. Anything that builds up over frames, such as progressive lightmaps, light-probe baking, path tracing or temporal denoising, can't be checked, and neither can content that finishes loading late. New features of this kind are added to the skip list. One of them shipped in release r161 rendering a black screen (three.js issue #27809) while it was skipped.

This project steps frames on a virtual clock, waits for the GPU between frames, and takes the screenshot when the image stops changing. The goal is to take examples off three.js's skip list, with the changes sent upstream as small pull requests.

## Status

Week 1 (December 2026): measuring why each skipped example fails. Nothing here is usable yet.

The measures and the bar for calling this a success were written down before any example was run: [docs/measures.md](docs/measures.md).

## License

MIT
