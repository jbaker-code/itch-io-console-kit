# HANDOFF — 04-output-rombuild (r1, builder)

M5 and M12 are built and green. Unit 576/576 (566 + 10 new in `src/tests/unit/output-rombuild.test.mjs`), browser 43 passed, electron 6 passed / 3 skipped (baseline).

## Files
New: `src/build/output-set.mjs` (`ownOutputs`, `structuralOutput`), `src/build/rom-source.mjs` (`isRomPath`, `romFileName`, `resolveRomSource`, `runRomBuild`, `RomSourceError`), `src/tests/unit/output-rombuild.test.mjs`.
Changed: `src/build/build-all.mjs` (`romBuild` step, `isOwn` filter on `record.outputs`), `src/build/release.mjs` (inverted filter, `ignored`, `include`), `src/tools/build/build-router.mjs` (romBuild + rom copy before the doctor; passes this game's `isOwn`), `src/tools/release/release-router.mjs` (prints ignored files), `src/build/game-folder.mjs` (`romFromConfig` uses the base name), docs (`kit-contract.md` §2 and §19, `technical.md`, `source-layout.md`, `testing.md`).

## DoD
1. build-all lists only own files: `output-rombuild.test.mjs` tests 1-2 pass (junk `trailer.mp4`, `itch-io/prototype.rom`, `extras/notes.txt`, `electron/build/icon.png` excluded; with the router's `isOwn`, another game's zip excluded too).
2. release inverted: test 3 passes (unknown files in `ignored`, not copied; page kit and own zips still go in; `include` passthrough copied). Mutation: restoring the old filter (`!isOutput(...) ||`) turned it red (1 fail), then restored.
3. romBuild first, stops on failure: tests 4-6 (planSteps order, runBuildAll exit 7 and only `rom-build` ran) and the CLI test (`--project <dir> build all` with `romBuild: "exit 3"` exits 3, no `tmp/builds`, no dist).
4. out-of-folder rom: tests on `resolveRomSource` (path and `..` copied, bare name unchanged, identical file left, different one moved aside to `tmp/safe-to-delete/rom-source`, missing source throws).
5. No regression: `npm test` 576 pass 0 fail; `npm run test:browser` 43 passed; `npm run test:electron` 6 passed 3 skipped.

## Deviations
- **romBuild runs before the doctor in the router**, not after it. The doctor errors on a missing ROM, so a fresh compile-then-package project would never reach the build. `planSteps`/`runBuildAll` still support a first `rom-build` step (`romBuild` option, tested); the router does the same work through `runRomBuild` before the doctor and does not also pass it to `runBuildAll` (it would run twice).
- `game-folder.mjs` `romFromConfig` returns the base name of a `rom` path (one line, outside the stated write list) so a legacy `build-config.json` naming a path finds the copied file.
- R5: the release has no config key for extra passthrough files (no resolver/schema edit allowed here). It is the `include` option of `planSnapshot` (tested); a `release.include` config key is the follow-up. Every file the build itself writes (page kit, zips, single file) is still released.
- N9 skipped (not cheap against the budget).

## Kit-contract note for Stage B
Each kit's `vRom` currently rejects a path (`no path`, and requires the file to be in the game folder). Relax it: accept a string whose base name has a kit ROM extension, null as before; the "exists in the game folder" check must test the base name (the SDK copies the file there before the doctor runs). Until then `rom` as a path fails the kit's validation. Documented in `docs/kit-contract.md` §2.

## Unverified
- Full `build all` end to end with a real `romBuild` that writes a ROM plus a path `rom` (needs a kit whose `vRom` accepts a path; the fixture's does not). Procedure: relax `vRom`, set `romBuild` and `rom` in `itch-io-kit.cfg`, run `<command> build all`.
