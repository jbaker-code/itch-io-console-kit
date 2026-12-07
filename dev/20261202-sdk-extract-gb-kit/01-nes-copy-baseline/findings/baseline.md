# Baseline of the NES kit copy (tmp/nes-kit-copy)

Measured 2026-12-02, macOS arm64, Node v26.13.0. Copy made with rsync from `../itch-io-nes-kit` (excluded: .git, node_modules, dist, releases, tmp, dev, .claude, .DS_Store).

## Deliberate differences from the original
`node tools/compare-copy.mjs findings/nes-kit-original-manifest.txt ../../tmp/nes-kit-copy` (from the project root) reports exactly two changed files of 302 compared, and nothing missing or extra:
- `package.json`: the two `file:` devDependencies now `file:../../../../tpm-workspace/claude-tpm-current` and `file:../../../../jason-code`.
- `package-lock.json`: the same two paths (root deps, the two `packages` keys, two `resolved` values).
Everything else byte-identical. Not copied (per plan): dist, releases, dev, .claude.

## Commands and results (all in the copy)
| Command | Result | Time |
|---|---|---|
| `npm install` | exit 0, 363 packages, 16 audit warnings (not acted on) | 12.6 s |
| `npm run build:single` | exit 0, `dist/single-file/one-hundred-squares.html` 1031163 bytes | - |
| `npm run build:itch` | exit 0 (zip, 3 screenshots, cover, promo, favicon, itch-page.md) | - |
| `npm test` | 505 tests, 504 pass, 0 fail, 1 skipped | 252-265 s |
| `npm run test:browser` | 37 passed, 0 failed | 83 s |
| `npm run test:electron` | 9 passed (after building the mac and win zips); see below | 236 s |
| `npm run build:electron:mac`, `build:electron:win` | exit 0, 4 zips | 27 s, 36 s |

## Differences from the expected numbers / docs
- Unit: 505 tests, not 488. The kit has grown since the plan's number was written. The 1 skip is "every phase a stub names exists as a folder under dev/" which skips because the copy has no `dev/` (expected, caused by the copy).
- Electron: `test:electron` needs the desktop zips in `dist/electron/` (it fails in `beforeAll` otherwise). Mac arm64 zip is needed by the app tests; the 2 Windows zip tests are SKIPPED, not passed, unless the win zips exist. So I ran `build:electron:mac` and `build:electron:win` (the plan said not to build the packaged apps; the suite cannot run otherwise; zips are in the copy's `dist/electron/`, ~470 MB, not copied into findings).
- Electron `links` test is FLAKY in this VM. With 4 zips built it failed twice in a row (first run: 6 pass, 1 fail, 2 skipped because the win zips were absent; after building them a targeted `-g links` rerun failed again) and then passed in the final full run via `tools/measure-baseline.mjs` (9/9). Failure: `locator.click: Timeout 30000ms` on the about-panel repo link, "waiting for element to be visible, enabled and stable". Diagnosis (`tmp/builder-r1/dbg.mjs`): in this VM the Electron window's requestAnimationFrame is throttled to about 1 per second, and the link sits at y=1981 in a 720px window, so Playwright's scroll/stability check can time out. A forced click (`click({force:true})`) works and the app calls `shell.openExternal` correctly, so the app is fine. Treat the `links` test as timing-sensitive; a later phase should rerun it once before calling a regression.
- The unit-suite output uses the node:test `spec` reporter with `ℹ tests N` lines, the parser in `tools/measure-baseline.mjs` was fixed for that after its first run (its first run printed null for the unit counts; exit 0 was correct).
- `npm run build:check` in a fresh copy (no `dist/`) exits 0 with "no single file in dist/single-file; build one with npm run build:single". `pretest` therefore does not block, but `build:single` was run first anyway.
- Chromium for Playwright was already installed on this machine; no extra install step was needed.

## Build outputs and determinism
`findings/baseline-build-hashes.txt` lists sha256 for each output. The single file `findings/baseline-artifacts/one-hundred-squares.html` has sha256 `12255ed3c380436d0bb64296310213eaefc16a1c2cec121dc8766940a3aec4f0`.
- `build:single` twice gives the identical hash: DETERMINISTIC (measure1.json: run1 == run2).
- The itch zip sha256 `a3c2da9c...` and itch-page.md were hashed after the measure run's rebuild; the zip hash was the same value both from the first build output listing (size 286149) -- I did not compare zip hashes across builds, so zip determinism is UNVERIFIED. Electron zips were built once; their determinism is UNVERIFIED. Screenshots/PNGs come from Chromium rendering and may differ between runs.

## Re-measure
From the project root: `node dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/tools/measure-baseline.mjs [--out file.json]` (about 10 min; `--skip-suites` for builds only). It rebuilds single twice, rebuilds itch, then runs the three suites. The Electron suite needs the mac zips already present in the copy. Result of the full run: `tmp/builder-r1/measure1.json`.

## Original untouched
`node tools/manifest.mjs ../itch-io-nes-kit` re-run at the end is byte-identical to `findings/nes-kit-original-manifest.txt` (1095 files).
