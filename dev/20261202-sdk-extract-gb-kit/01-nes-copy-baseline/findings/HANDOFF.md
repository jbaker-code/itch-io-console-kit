# HANDOFF - 01-nes-copy-baseline

TLDR: `tmp/nes-kit-copy` is a working copy of the NES kit (only package.json and package-lock.json differ, two `file:` paths). It installs, builds and passes: unit 505 tests (504 pass, 1 skip, 0 fail), browser 37/37, Electron 9/9 (after building the mac+win zips; one Electron test, `links`, is flaky in this VM). Single-file build is deterministic, sha256 12255ed3...c4f0. Original manifest unchanged.

Details: `findings/baseline.md`. Hashes: `findings/baseline-build-hashes.txt`. Built file: `findings/baseline-artifacts/one-hundred-squares.html`. Original manifest: `findings/nes-kit-original-manifest.txt`. Tools: `tools/manifest.mjs`, `tools/compare-copy.mjs`, `tools/measure-baseline.mjs`.

Caveats: unit count 505 not 488; Electron suite needed `build:electron:mac` and `build:electron:win` first (zips live in the copy's dist/); `links` Electron test failed twice then passed (rAF throttling, forced click proves the app works); zip/PNG determinism unverified. The copy's `dist/` and `node_modules` are in place (large, about 236 MB dist). Tool feedback: none blocking; foreground commands over 180 s get auto-backgrounded.
