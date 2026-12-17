# Verdict — 07-init-sample-listing, r1, verifier v1

**Overall: FAIL (one narrow bug in DoD2, everything else PASS).** The legacy-`build-config.json` guard in `init` only looks at the project root. A legacy file in the game folder, which is the layout the resolver and `docs/kit-contract.md` §19 name first, is not caught, and `init` then writes an `itch-io-kit.cfg` that breaks the next `config get`/build. Fix is small; all five rows otherwise hold.

Evidence setup: scratch kit copy of the fixture with the SDK symlinked in, at `$TMPDIR/itch-io-console-kit/kit-polish-07-verify/kit` (`BIN=…/kit/bin/fixture-itch`, `--project <dir>`). Raw suite outputs: `unit.txt`, `browser.txt`, `electron.txt` in the same folder. No product source was touched.

## DoD1 — init scaffolds, npx-only: PASS
`node $BIN --project $V/p1 init` on an empty folder, exit 0, wrote `itch-io-kit.cfg`, `itch-io-kit/game/{README.md,about.md,privacy-policy.txt,itch-listing.md,icon.svg}` and `.gitignore` (`itch-io-kit/dist/electron/`, `itch-io-kit/releases/**/electron/`, `tmp/`). `ls p1/package.json` → no such file. Output says "package.json was not touched", "The ROM is missing: put your .fix file in itch-io-kit/game/ (exactly one)." and `npx fixture-itch doctor | build all | config where <key>`. The cfg opens with a `_comment` key and holds the kit defaults.

## DoD2 — init is safe: FAIL on one sub-claim, rest PASS
- Idempotent: second run → every line "skipped (already exists)", "Everything was already in place; nothing changed.", `diff -r p1 p1-snap` → IDENTICAL. PASS.
- `--dry-run --with-scripts`: lists "would write …" incl. package.json, `find p2` → 1 entry (the folder only). PASS.
- `--with-scripts` on an existing 4-space `package.json` with `scripts.dist = "echo mine"`: the 7 other scripts added, "kept the existing dist", `dist` still `echo mine`, other fields and indent kept; re-run is byte-identical (`cmp` → SAME2). PASS.
- Unparseable `package.json` (`{ bad`): exit 1, "did not touch it", file unchanged, nothing else written; without the flag exit 0 and the file is never read. A top-level array also exits 1. PASS.
- Existing `Privacy-Policy.md` and `icon.png` count as present (no `privacy-policy.txt`/`icon.svg` added); existing `itch-io-kit.cfg` skipped and left byte-intact. PASS. A `itch-io-kit` symlink to elsewhere is followed and writes land there (no overwrite). PASS.
- No install hook: `grep` for `install|prepare|prepublish` in root and fixture `package.json` → none. PASS.
- **FAIL: legacy `build-config.json` in the game folder.** `p6`: `itch-io-kit/game/build-config.json` present, `init` → "wrote itch-io-kit.cfg" and then `fixture-itch config get version` exits 1: "both …/itch-io-kit.cfg and …/itch-io-kit/game/build-config.json exist: keep itch-io-kit.cfg and move the settings…". The skip-with-reason fires only for a `build-config.json` at the project root (`p8`: correctly skipped with the reason). The builder's claim is true for the root only. `init-router.mjs` checks `path.join(PROJECT_ROOT, LEGACY_FILE)` only; `planInit` is handed that single path. Fix: also check `<game folder>/build-config.json` (and the old `<project>/game/build-config.json`, `p11`, where `config get title` printed `null`, i.e. the legacy settings were silently ignored once init created `itch-io-kit/game/`).
- Overwrite attempts: all refused or skipped; `wx`/`COPYFILE_EXCL` flags confirmed in `applyInit`.

## DoD3 — sample explicit, no silent fallback: PASS
- In the kit copy: `fixture-itch sample` → exit 0, "sample built in sample/dist/", `sample/dist/{single-file/fixture-demo.html,itch-io/*,electron/build}`; `ls itch-io-kit` → no such folder; no `dist/`.
- From a project: `--project p1 sample` → exit 1 "not a command for your project (and it will not write into it)".
- Empty `game/` in a project: `build single` exit 1 (doctor error rom-count), nothing built, no `dist`. In the kit repo with the game folder absent: `build single` and `doctor` exit 1, `rom info` errors "no such folder", `dev shots` errors "no such folder"; none builds `example/`.
- `resolveGameFolder` source read: the in-repo branch is gone; it always returns `{ dir: paths.game, source: 'game' }` (or the legacy dir). Unit test `game-folder.test.mjs:123,134` pins "never example/" (builder's mutation not re-run: I do not mutate product source).
- Remaining grep for `example` in non-test `src/`: only prose (see deviation 7), `isKitExample` in doctor (warning suppression, not a build path), and `sample-router`. No path auto-builds `example/`.

## DoD4 — clean listing: PASS
`p1` (written by init) and `p14` (written by `itch listing --init`, with a ROM present): `grep -c -i -E "mine usually|hand to anyone|build:itch|npm run|conventions/|itch-io\.md|\*\*yes"` → 0 on both. Both contain `` `npx fixture-itch itch listing` ``. AI section: `**<Yes | No>**` plus "the kit does not answer for you", author statement is a placeholder. `privacy-policy.txt` is not named in the listing; the zip row says "your privacy policy if the game folder has one". The phrases still appear only in code comments (`itch-images/zip/listing.mjs` doc headers, "itch-io.md I6"), not in any output. Note `itch listing --init` itself needs a ROM in the game folder (exits "no .fix file" otherwise) — pre-existing, not a regression.

## DoD5 — no regression: PASS
`node --test src/tests/unit/` → `tests 597, pass 597, fail 0`. `npm run test:browser` → `43 passed`. `npm run test:electron` → `6 passed, 3 skipped` (the three non-host zips, same as baseline). Test-plumbing review: fixture copy gets the example in `itch-io-kit/game/`, browser/electron builders and `dev shots` pass `--game example`; these are the explicit-selection equivalents and read as sound. `dev serve|shots` no longer defaulting to `example/` is intended (M8) but is NOT documented in the router header (see concern C2).

## Rulings
- **Deviation 4 (`kit.init` unvalidated): acceptable for Stage A, low severity.** Probe: fixture copy with `init.icon: 'nope.png'` → `init` dies with a raw `ENOENT copyfile` stack trace after writing the cfg, README, about, listing and privacy (partial scaffold; a rerun would finish it once the icon is fixed). A kit author hits this in their own first run, so it is caught early, and §20 marks it (unverified). Cheap fix, recommended in Stage B or as a quick follow-up: a string/`null` check in `defineKit` and an existence check of `kit.init.icon` in `planInit` so `--dry-run` also catches it. Not a blocker.
- **Deviation 7 (stale "game/ or example/" wording): acceptable to defer to Phase 09, low.** Confirmed stale spots beyond the three named: `src/tools/dev/dev-router.mjs:13` ("Without --game: game/ if it holds a ROM, else example/" — now false), `src/tools/rom/rom-router.mjs:16`, `src/tools/config/config-router.mjs:28`, `electron-router.mjs:283`, `doctor.mjs:223,634`, `config-guide.mjs:26`, `docs/technical.md:57` ("an empty `game/` falls back to `example/`" — also false now) and `docs/kit-contract.md:23`. The dev-router and technical.md ones state the opposite of the new behaviour, so Phase 09's sweep must include them.
- **Unverified item 1 (sample only on the fixture): acceptable.** I re-ran it on the fixture copy and it holds; the per-kit run belongs to Stage B.
- **Unverified item 2 (init via `--project`, not real `npx`): acceptable.** Same dispatcher path as the existing external-project tests; I also ran `init --dry-run` with no `--project` from a kit root (resolves the project to cwd). A real `npx` from `node_modules` stays a Stage-B check.
- **Console-neutrality: PASS.** `SDK_STARTERS` text is generic with `<placeholders>`, icon falls back to `src/assets/icon/cartridge.svg`, the kit supplies the rest via `kit.init`; no console facts in `src/` outside tests.

## Concerns (not FAILs)
- **C1:** with the legacy file in the game folder see the FAIL above — also add a test (there is none for the game-folder placement; the existing test covers the root).
- **C2:** `dev serve|shots` behavior change is only in the HANDOFF and kit-contract §20, not in `dev-router.mjs`'s own header or `technical.md`.
- **C3:** `build itch` right after `init` (game folder exists, no ROM) and `build itch` with no game folder crash with a raw `GameFolderError` stack trace from `build-router.mjs:114 gameHasListing`/`ownFilter` (uncaught), whereas `build single`/`build all` give the tidy doctor error. Probably older than this phase (not touched by it) but `init` makes it the first-run path; worth a one-line catch.
- **C4:** an existing but invalid `itch-io-kit.cfg` makes every verb, including `init`, die with a raw `ConfigError` stack (resolver, Phase 02 territory).
- **C5:** `init` writes `"title": null`, `"slug": null`, `"rom": null` in the cfg; `itch-listing.md` then renders "for **null**" in the starter text until the doctor warns. Cosmetic, listed for the author; the doctor's placeholder warning covers the `<...>` ones but not a literal `null` title.
