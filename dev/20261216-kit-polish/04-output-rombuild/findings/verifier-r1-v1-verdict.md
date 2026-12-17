# Verifier r1 v1 verdict — 04-output-rombuild (M5, M12)

Overall: **PASS** (with minor concerns, none blocking). Product source untouched; the mutation ran on a throwaway copy under `$TMPDIR/itch-io-console-kit/kit-polish-04-verify/mut`.

## Rows

- DoD1 PASS. `npm test` re-run: 576 pass, 0 fail. Real run: scratch project from the Fixture Pocket kit with junk in `itch-io-kit/dist/` (`trailer.mp4`, `itch-io/prototype.rom`, `extras/n.txt`, `electron/build/icon.png`), `fixture-itch --project <p> build all --os mac`. `build.json` `outputs` lists exactly 9 files (single-file html, itch zip, cover/favicon/promo/3 screenshots, itch-page.md) and none of the junk. (Log: `$TMPDIR/itch-io-console-kit/kit-polish-04-verify/buildall.log`.) The electron step failed in my scratch (the scratch project has no exact electron dependency, E7). That is my setup, not the product, and it does not affect the outputs listing.
- DoD2 PASS. `release snapshot` on that dist: 9 files copied; the stderr line prints `(not build outputs, not copied: extras/n.txt, trailer.mp4)`; `itch-io/prototype.rom` is not copied. Mutation (added `|| !isOutput(o.file)` to `picked` in a copy): `output-rombuild.test.mjs` went 9 pass / 1 fail, the release test was red. Reverted in the copy. R5: a legitimate passthrough stays representable through `planSnapshot({ include })`, which is tested. The missing config key is an acceptable follow-up, not a gap, since the resolver is out of this phase's write list. It does mean a game cannot yet pass an extra file through from the CLI. Worth a tracked task.
- DoD3 PASS. `planSteps` puts `rom-build` before `icon` (test, and source lines 42-43). A failing `romBuild` returns its status, with no `tmp/builds` and no dist (CLI test). Single run in a real `build all`: my project had `romBuild: "echo run >> count.txt"`. The first doctor-failing invocation wrote one `run` and the second, full invocation wrote exactly one more, so it ran once per `build all`. `build.json` steps are `doctor icon single itch-zip itch-images itch-listing electron`, with no `rom-build`, so it is not run twice. The ordering deviation is sound: the doctor needs the ROM present. Severity: low. One consequence is that `rom-build` never appears in `build.json` or the log, since the router runs it outside `runBuildAll`. That is a small observability gap and `planSteps`' `rom-build` path is only exercised by unit tests.
- DoD4 PASS. `resolveRomSource` checked with a `/` path, a `..` path (unit test), an absolute path (`abs a.rom true`), a bare name and null (unchanged, nothing copied). A different destination file was moved to `tmp/safe-to-delete/rom-source/a.rom-<stamp>` and the new file copied in. An identical file is left alone (unit test). A missing source throws `rom "ext/missing.rom" is not a file (looked for <abs>)`. `rom-source.mjs` calls `moveAside` and no `rm`; `move-aside.mjs` only unlinks a single file after a verified cross-disk (EXDEV) copy, which is its existing behaviour. The `game-folder.mjs` `romFromConfig` change (`raw.rom.split(/[\\/]/).pop()`) is a no-op for bare names, and the doctor and fixture runs above went through it with `rom: "game.fix"`. The change is correct and low risk, a justified minor write-list extension.
- DoD5 PASS. Unit 576/576, browser 43 passed, electron 6 passed / 3 skipped, all re-run by me.

## Unverified item

Full `build all` with a real `romBuild` that writes a ROM plus a path `rom` is genuinely Stage-B-gated: the fixture's `vRom` rejects a path. The SDK side is proven in pieces: `romBuild` ran once before the doctor in a real CLI run, and `resolveRomSource` was exercised directly and by unit test. Not proven end to end: path `rom` through the router's doctor into a build. I did not try it because it needs the kit-side `vRom` change.

## Concerns (minor)

1. In `release`, an unknown file inside `itch-io/` (e.g. `prototype.rom`) is classed as "left out, they are not <game>" (otherGames), not `ignored`, because `isOutput` matches any `itch-io/*` non-pageKit file. It is still not copied, so it is safe, but the message calls it another game's file. The test pins this behaviour (`itch-io/trailer.mp4` in `otherGames`). Cosmetic. DoD2 wording says unknown → ignored, which holds for anything outside `itch-io/`, `single-file/` and `electron/`.
2. The release `include` passthrough has no config or CLI key yet (see DoD2).
3. `rom-build` is invisible in `build.json` and the log when run through the router (see DoD3).
4. A `rom` whose base name collides with a different game's ROM moves the old file aside silently. This is by design and is logged by move-aside.

Console neutrality: `output-set.mjs` and `rom-source.mjs` contain no console facts. The extension check is explicitly left to the kit.
