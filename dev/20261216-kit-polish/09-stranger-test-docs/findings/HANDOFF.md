# HANDOFF — 09-stranger-test-docs (r1, builder)

The stranger suite is built, runs, and passes; the docs sweep, CHANGELOG (M7) and the `file:` linking notes (N8) are done. `npm test` unit 608/608, browser 50 passed, electron 7 passed + 3 skipped, `npm run test:stranger` 10 passed, 0 failed, 1 `todo`.

## Files
- New: `src/tests/stranger/stranger.test.mjs`, `src/tests/stranger/lib/stranger-env.mjs`, `CHANGELOG.md`.
- `package.json`: only `"test:stranger": "node --test --test-concurrency=1 src/tests/stranger/stranger.test.mjs"` added. Not in `npm test`.
- Docs: `README.md` (pin by tag, local linking, CHANGELOG link), `docs/technical.md` (project root wording, new "Config stack and paths", pin-by-tag and `file:` gotchas, re-run walkthrough, "The stranger test"), `docs/kit-contract.md` (layout, manifest table `configDefaults` and `init`, suites list, section 14 pins, section 19 "what reads the keys"), `docs/source-layout.md`, `docs/testing.md` (status table, counts, new Stranger suite section), `src/tools/README.md`.
- Stale comments cleared (text only): `dev-router.mjs:13`, `rom-router.mjs:16`, `config-router.mjs:28`, and `doctor.mjs:225` (the `describe:` string, "game/ or example/" removed).
- One test-code fix (deviation 1): `src/tests/electron/electron.spec.mjs` passes `projectRoot` to `loadConfig`.

## The stranger suite, run
Output of the final run (`npm run test:stranger`): `ℹ tests 11 / pass 10 / fail 0 / todo 1`; `stranger 4: 572 files and zip entries (28 texts) in 3 zips searched for 4 sentinels and any <placeholder>`; run folder moved to `$TMPDIR/itch-io-console-kit/stranger/safe-to-delete/run-...`.
Measured cost (two runs, 2026-12-16): 58 s and 105 s wall clock; 475 and 485 MB of disk at the peak; setup (2 x `npm pack` + install) 2 to 4 s, `build all` 31 to 36 s, `electron test` 13 to 35 s. Free disk before/after: 10.1 to 9.4 GB and 7.9 to 7.4 GB. Disk gate at 3 GB, warning under 5 GB.
Isolation: everything under `scratchDir(SDK_ROOT, 'stranger')`; child processes get `TMPDIR` inside the run so Electron scratch lands there too; a `find -newer` after the final run found nothing new outside `stranger/` and nothing in the repo. Cleanup is a move to `stranger/safe-to-delete/<run>` on a pass (stays in place on a failure). That folder holds about 2.1 GB of my own dry-run folders now (the early runs, a mutation run, a walkthrough copy and an `npm ls` check): Jason to clear `$TMPDIR/itch-io-console-kit/stranger/safe-to-delete/`. Free space is 7.4 GB, so the under-5-GB move was not needed.

## DoD
| Claim | Artifact | Check |
|---|---|---|
| Six steps enforced on the fixture kit | `src/tests/stranger/`, `test:stranger` | Final run above, steps 1, 2, 3a-3d, 4, 5, 6a, 6b all pass |
| Runnable, isolated, df-gated, cleans up | same + `lib/stranger-env.mjs` | `diskGate()` before anything; scratch only under `$TMPDIR/.../stranger/`; move-aside, no rm (`cleanup-guards.test.mjs` scans the new files and is green in the 608) |
| M7 pin by tag + changelog | `CHANGELOG.md`, `README.md` "Pin a version", `docs/technical.md`, `docs/kit-contract.md` s14 | Written; the tag itself is Jason's |
| N8 `file:` gotcha | `README.md` "Linking a local checkout", `docs/technical.md` | Written; `npm ls` "invalid" NOT reproduced in a bare scratch project, so the docs say so (**unverified** for a kit declaring the peers) |
| Five docs match code after 02-08 | the five docs + README | Swept (see below) |
| No regression | `npm test` etc. | unit 608/608, browser 50 passed (32.6 s), electron 7 passed + 3 skipped (all after the last code change) |

Mutation proof: restoring the old release filter (`!isOutput(...) ||`) turned step 5 red (`the release does not hold the stranger's files`), restored. Steps 3a, 3c, 3d, 4 each went red for real on the first runs (below). Steps 1 and 6 have no mutation run (**unverified**; procedure in `docs/testing.md`).

## What the suite found (the point of it)
1. **`electron test` ignored the project's `itch-io-kit.cfg`** (`electron.spec.mjs` called `loadConfig(GAME, { harnessRoot })` with no `projectRoot`, so the zip name came from the ROM, not the configured title). Fixed with one argument; electron suite re-run green (7+3). This is an SDK test file consumers run, and CLAUDE.md says fix an SDK gap in the SDK, so I fixed it despite it being outside the write list.
2. **`config set` fails on the file `init` wrote** (`unknown key "_comment"`, nothing written). NOT fixed (behaviour). Carried as a `todo` test in the suite (prints, does not fail the run), listed under Known gaps in the CHANGELOG. The suite edits `itch-io-kit.cfg` by hand instead.
3. **`itch verify` check 4 fails on a fresh `init`** until `<W>`/`<H>` in the listing are filled (by design, "stays a placeholder"). The suite fills them with 3x the display. Friction; a `defaultEmbed(kit)` fill in `fillTemplate` would fix it. Not changed.
4. **A project that leaves `title` as `<Product Name>` builds six stages, then the Electron build dies** with "electron-builder left no mac-arm64/<Product Name>.app". The doctor does not flag the title. The suite sets a title. Not changed.
5. Unset metadata (copyright, contact, shareUrl) IS omitted from every player-visible text (M4 holds), but the page's embedded config block still carries it JSON-escaped (`\u003c`), and the shell source comment in `app.asar` quotes `<contact-email>`. Neither is shown to a player; the suite excludes code and says so. Observation, not changed.

## Deviations
1. `electron.spec.mjs` one-line fix (above), outside the stated write list. Justified by finding 1; without it DoD row "`electron test` passes" cannot hold for a project with a config.
2. `doctor.mjs`: I changed the `describe:` string, not only a comment (line 225, and the "223/634" in the plan are comments/strings that moved). `sourceText` at `doctor.mjs:636` still has an unreachable `example:` branch (code, left). `electron-router.mjs:283` usage text ("the game is game/ or example/") and the dispatcher `config` blurb ("build-config.json: ...") are stale printed strings, left (not in the named list).
3. The suite does not call `copyFixtureKit` (it links the repo into `node_modules` and fills `itch-io-kit/game/`, the opposite of a stranger). It reuses `FIXTURE_DIR`, `fixtureKit`, `makeRom` and `scratchDir`, and does the real `npm pack`. Both tarballs are packed (the SDK too), and the kit tarball depends on the SDK tarball by `file:` path, so the install is offline.
4. The packagers (electron, electron-builder, playwright) are symlinked from the repo's `node_modules` (offline; the same pattern as `build-fixture-zips.mjs`), and the kit tarball's `package.json` pins them exactly (the Electron build reads the version from the kit's own `package.json`).
5. README has no "Try it" section (CLAUDE.md names one). Its install commands are unchanged apart from the tag pin; the runnable walkthrough lives in `docs/technical.md` "Running the fixture example", which I re-ran and updated (`--game example`, `itch-io-kit/dist/`, 33 checks, `sample`).
6. `CHANGELOG.md` is not in `package.json` `files` (not mine to edit); a git install gets the whole repo, an npm-pack tarball would not carry it.
7. Version heading: "Unreleased", suggested tag `v0.2.0`; package.json version still 0.1.0 (Jason bumps and tags). The README example pins `#vX.Y.Z` and a `#v0.2.0` sample.

## Unverified
- Real iOS Safari touch (carried from phase 08).
- `npm ls` "invalid" for a `file:` link of a kit with peers declared.
- Mutation runs for stranger steps 1 and 6; a kit-side stranger test (Stage B).
