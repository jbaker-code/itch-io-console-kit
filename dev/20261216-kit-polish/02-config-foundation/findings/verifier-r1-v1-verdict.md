# Verifier r1 v1 verdict — 02-config-foundation

## Overall: PASS (with 2 concerns at low/medium severity, none blocking the four DoD rows)

All evidence is re-runnable. Probes: `tmp/verifier-r1-v1/probe.mjs`, `probe2.mjs`, `probe3.mjs` (outputs `probe*-out.txt` beside them). Suite logs: `$TMPDIR/itch-io-console-kit/kit-polish-02-verify/{unit,browser,electron}.txt`. I did not edit product source, so I did NOT run in-place mutation tests; I rely on the builder's claimed mutations plus my behavioural probes.

## DoD1 — 5-rung per-key deep merge: PASS
- `node --test src/tests/unit/kit-config.test.mjs` → tests 20, pass 20, fail 0.
- Fold order read from `src/build/kit-config.mjs` `resolveRawConfig`: layers pushed sdk defaults, kit defaults, user (rung 4), subfolder (3), project/legacy (2), env (1), folded in that order, so env > `./itch-io-kit.cfg` > `./itch-io-kit/itch-io-kit.cfg` > `~/.itch-io-kit/itch-io-kit.cfg` > (kitDefaults over sdkDefaults). Correct.
- Independent CLI probe (`probe.mjs`, user cfg sets icon/credits.claude/paths.dist, subfolder sets icon/paths.dist, project sets only paths.dist): `config where paths.dist` → rung 2 project file; `icon` → rung 3 subfolder (beats user); `credits.claude` → rung 4 user (falls through the silent project and subfolder); `paths.releases` → rung 5 sdk defaults (sibling keys of an overridden `paths` object still fall through, so it is per-key not whole-file); `ITCH_IO_KIT_PATHS_DIST` and `ITCH_IO_KIT_ICON` → rung 1 env. All named the true file.
- Arrays replace: covered by the `deepMerge` unit test (and `deepMerge` code: only plain objects merge).

## DoD2 — `paths.root` default and outputs: PASS
- Scratch project via fixture CLI: `build single` → `itch-io-kit/dist/single-file/game.html`; `itch zip` → `itch-io-kit/dist/itch-io/game-html5.zip` (8 files incl. `NOTICE.console-kit.txt`); project root lists only `itch-io-kit`, no bare `dist/` (probe.mjs). Release plan dir `itch-io-kit/releases/0.1.0` is asserted by the unit test (I did not run `release snapshot` itself). `paths.dist` from cfg, from `ITCH_IO_KIT_PATHS_DIST`, and `--game <dir>` precedence are asserted in the CLI unit test, which passed.
- Existing suites, run by me: unit 555/555 (`npm run test:unit`), browser 43 passed, electron 6 passed / 3 skipped (non-host zips). Matches the builder's numbers.

## DoD3 — legacy `build-config.json`: PASS
- Game folder with only `build-config.json`: build exits 0, `doctor` has `config-legacy-file: warn` (probe2 case E).
- Both files present: error `config-valid` / build refuses, message names both paths and the remedy (probe2 case F; unit test too).

## DoD4 — `config` verb: PASS
- `get`/`where` across all five rungs shown above; `set` rung 2 default, `--sub` rung 3, `--global` rung 4 asserted in the unit test (passed). `config set verify.titleFrame=0` → exit 1, `config set nope=1` → exit 1; no `itch-io-kit.cfg` was created (probe.mjs).

## Deviations
- Dev 1, 2 (no `kit` arg to the resolver; `ConfigError` moved to `config-error.mjs` with re-export): accepted, cycle-avoidance, no behaviour change.
- Dev 3 (`config set/init/walk` with `--game` still write `<dir>/build-config.json`): acceptable as compat; see concern A for the related trap without `--game`.
- Dev 4 (legacy `<projectRoot>/game/` fallback) — probed hardest: ACCEPTED. It fires only when `hasRom(old game/)` or (external project, `game/` exists, `paths.game` dir does not). Probes: a stranger project with an empty `itch-io-kit/game/` (case A), an empty legacy `game/` and no new folder (case B), and nothing at all (case C) all FAIL the build with `rom-count: no .fix file` / "the doctor found errors, nothing was built". The kit's `example/` sample is never substituted for an external project (`projectRoot !== root`), so M8's silent-sample behaviour is not reintroduced and the stranger case is not masked. Case D (empty new `itch-io-kit/game/` plus legacy `game/` holding a ROM) builds from the legacy folder with a `paths-legacy-layout` warning: intended. Note case B routes the stranger to the empty legacy dir, so the error text says "put a ROM in game/", which is slightly misleading under the new default but still a hard failure.
- Dev 5, 6 (walk/docs kit-keys only; game-dir legacy file invisible to `routerKit` resolve): accepted, minimal-cut consequences.

## The both-files edge (builder's unverified item) — determined
Two sub-cases, probed:
1. Project-root `build-config.json` AND game-folder `build-config.json` (case E): build succeeds, the game-folder file wins (`legacyFiles` order) and the project-root one is silently ignored (the output was named from the game-dir title, not the root one). Doctor warns `config-legacy-file` naming only the game-dir file. Severity LOW: a project-root `build-config.json` was never a real prior layout (the old config lived in the game folder), so nobody has one; no error, but also no warning about the ignored file.
2. Project-root `itch-io-kit.cfg` AND game-folder `build-config.json` (case F): hard error naming both (correct per D5-Q4).

## Concerns
- A (MEDIUM, real trap, not a DoD failure): in a legacy project (`game/build-config.json`, no cfg) running `config set contactEmail=a@b.co` WITHOUT `--game` succeeds and creates `./itch-io-kit.cfg`; the very next `build single` then fails with the both-files error (probe3: build before exit 0, set exit 0, build after exit 1, doctor `config-valid` error). The error message is clear and actionable, but the verb that the kit itself recommends silently bricks the build; `config set` should warn or refuse when a legacy file is present. Hand back to orchestrator for a decision (fix now vs. Phase 09 doc/migrate-verb).
- B (LOW, test adequacy): no unit test pins "external project, empty `game/`, no ROM still fails" at the `resolveGameFolder` level (the `resolveGameFolder` test only covers cases that find a ROM, plus nothing-there returns the new dir). My CLI probes confirm the behaviour today, but a regression that fell through to `example/` would only be caught by `game-folder.test.mjs` cases for non-external projects. Also no test covers case E (silent ignore of the root legacy file) or `config set` in a legacy project (concern A).
- Minimal cut D5-Q1: confirmed. `base-schema.mjs` SPEC adds exactly paths.root/game/dist/releases, romBuild, icon, credits.kit/emulator/claude, verify.romCheck.presses, verify.titleFrame, itch.screenshots, electron.icon, shell.storagePrefix; kit keys come first and are untouched.
- Console-neutrality: grep for NES / Game Boy / Game Gear / binjgb / mastersystem etc. in the new `src/build` files returns nothing. `NOTICE.console-kit.txt` is present in the built itch zip (probe.mjs listing).
