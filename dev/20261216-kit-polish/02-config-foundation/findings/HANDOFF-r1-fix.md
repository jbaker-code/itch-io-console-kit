# Bug-fixer r1 handoff — 02-config-foundation

## Concern A (the trap): refuse, not migrate
`src/tools/config/config-router.mjs`: `writeTarget` calls new `refuseLegacyCollision` when the target is the project rung (`./itch-io-kit.cfg`, not `--sub`/`--global`/`--game`) and that file does not exist yet but a legacy `build-config.json` does (game folder or project root). It throws a `ConfigError` (exit 1) naming the old file and saying to move the settings by hand, or keep editing the old file with `--game <dir>`. This covers `config set`, `config init` and `config walk` (incl. `walk --set`). Chosen over migration because auto-migrating rewrites a user's file (key mapping, comments, deletion of the old file is forbidden here); refusing is smaller and cannot lose data. `--game <dir>` still edits the old file.

## Cosmetic
`src/build/game-folder.mjs`: new exported `gameLabel(dir)` (relative to cwd, else absolute, trailing `/`); the `no-folder` and `no-rom` messages use it. `src/build/doctor.mjs`: both "put a ROM in game/" hints use `gameLabel(ctx.game.dir)`. Under the new layout it now says `itch-io-kit/game/`. Because the label is cwd-relative, `src/tests/unit/external-project.test.mjs` (outside the stated write boundary, needed for this message change) now matches `(itch-io-kit/)?game/`.

## Concern B tests (`src/tests/unit/kit-config.test.mjs`, +3)
- external project with empty/missing game folder never falls to `example/`, and `build single` fails with nothing built;
- project-root + game-folder `build-config.json`: game folder wins, root ignored (asserted, behaviour kept, as the verifier judged it low severity);
- `config set` / `init` / `walk --set` in a legacy project refuse, create no cfg, the build still exits 0; `--game` set still works.

## Suites
`npm run test:unit` → tests 558, pass 558, fail 0 (baseline 555 + 3). `node --test src/tests/unit/kit-config.test.mjs` → 23/23. Browser and electron suites not re-run (no shell/electron/page code touched; only a doctor/game-folder message string). Disk 13 GB free.
