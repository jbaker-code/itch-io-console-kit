# Plan — 02-config-foundation (the keystone)

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

Build the foundation of the kit-polish epic: the layered `itch-io-kit.cfg` config system and the `paths.root` default `./itch-io-kit/`, so every other phase resolves config and paths through one resolver. The design is already done and authoritative: `../01-design/findings/build-plan.md` §config-system, §config-keys, §phase-map (Phase 02), §risks (R1), §collisions (C3). Implement it; do not re-decide it. The locked model and the question resolutions are in `../00-epic-plan/decisions.md` (D3 the system; D5 Q1=minimal schema cut, Q2=`itch-io-kit.cfg`, Q3=keep both env namespaces, Q4=legacy file same rung/error-if-both, Q5=sample verb). This is the highest-risk phase (R1: the migration touches `loadConfig`, every router and every build lib — a wrong move breaks all three kits at Stage B `npm update`), so land it behind a green fixture suite with the legacy-read compatibility layer.

Stay console-neutral (CLAUDE.md: no emulator/console facts in `src/` outside `src/tests/`). Q1 is the MINIMAL cut: the SDK ships a base schema/defaults for the NEW neutral keys only (paths, romBuild, icon, credits, verify, itch.screenshots, electron.icon, shell.storagePrefix); the existing per-game keys stay in the kit schema. Do NOT relocate identity/display/features/shell/texts into the SDK — that would relax the schema-ownership invariant and is explicitly out of scope.

Do ONLY Phase 02 here. The items that merely add a key (M4 placeholders, M9 credits, M2 screenshots, M3 verify, M6 storagePrefix, M12 romBuild, TOUCH) are LATER phases — this phase adds those keys to the SDK base defaults/schema and the resolver, but does NOT implement their behavior (no about-screen edits, no credits gating, no screenshot reading, etc.). Threading `paths` so outputs land under `./itch-io-kit/dist/` (M5's structural fix) IS in scope.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The resolver resolves a 5-rung stack with per-key deep merge | `src/build/kit-config.mjs` + `src/build/kit-config-defaults.json` + `src/tests/unit/kit-config.test.mjs` | A unit test (`node --test`) asserts, per key, env > `./itch-io-kit.cfg` > `./itch-io-kit/itch-io-kit.cfg` > `~/.itch-io-kit/itch-io-kit.cfg` > (kitDefaults ∘ sdkDefaults); a project file overriding one key leaves the rest falling through; `config where <key>` names the winning rung + file. |
| `paths.root` defaults to `./itch-io-kit/` and outputs land under it | the fixture build | `build single` and the itch zip write under `itch-io-kit/dist/...`; `releases` under `itch-io-kit/releases/`; the `--game <dir>` override still wins; every existing unit/browser/electron spec that was green stays green. |
| Today's `build-config.json` still builds (legacy read) | a fixture with a legacy `build-config.json` and no `itch-io-kit.cfg` | `doctor` emits a `config-legacy-file` warning and the build still succeeds; if BOTH files exist, a clear error naming both. |
| The `config` verb reflects all rungs | `config get`/`config set`/`config where` | `config get <key>` returns the resolved value across rungs; `config set <key>=<v>` writes rung-2 `./itch-io-kit.cfg` (`--global`→rung 4, `--sub`→rung 3); `config where` prints value+rung+file. |

## Task / method

1. Read `../01-design/findings/build-plan.md` in full (it is the spec), then the cited source: `src/build/config.mjs`, `src/kit/load-kit.mjs`, `src/kit/define-kit.mjs`, `src/build/game-folder.mjs`, `src/build/names.mjs`, `src/build/build-all.mjs`, `src/build/release.mjs`, `src/build/doctor.mjs`, `src/tools/lib/router-kit.mjs`, `src/tools/config/config-router.mjs`, `src/tools/dispatcher.mjs`, and the model `node_modules/@codercowboy/claude-tpm/tools/lib/tpm-config-overlay.js`.
2. Build `src/build/kit-config.mjs` (pure, zero-dep: `deepMerge`, `resolveRawConfig`, `resolvePaths`, `getResolved`, `whereResolves`, `setLayer`) and `src/build/kit-config-defaults.json` (SDK generic defaults for the new neutral keys incl. `paths.*`), exactly as §config-system specifies.
3. Thread the resolved config + `paths` through `routerKit()` (the single seam) into `game-folder.mjs`, `names.mjs`, `build-all.mjs`, `release.mjs`, `doctor.mjs`. Refactor `config.mjs` `loadConfig` to take the resolved raw instead of reading `<dir>/build-config.json`; keep its validate/defaults/desktop logic unchanged. Add the legacy `build-config.json` read (same rung, error if both) + the `config-legacy-file` doctor warning.
4. Add the env scheme (`ITCH_IO_KIT_*`, per-key, computed from the known key set) at rung 1; leave `CONSOLE_KIT_PROJECT`/`CONSOLE_KIT_ROOT` exactly as they are (they set `projectRoot`, not config values). Add the SDK base schema/defaults for the new neutral keys only (minimal cut) and merge with `kit.schema`.
5. Extend `config-router.mjs`: point `get` at the resolver, change `set` to write `itch-io-kit.cfg` via `setLayer`, add `config where`.
6. Write `src/tests/unit/kit-config.test.mjs` covering the DoD rows on the Fixture Pocket kit. Run the existing suites (`npm test` or the relevant `node --test` suites, plus a fixture `build single`/itch build) to prove no regression. Check `df -h /System/Volumes/Data` before any heavy build; keep scratch under `$TMPDIR/itch-io-console-kit/`.
7. If reality forces any deviation from the build-plan, do it and record the deviation + its justification in `findings/HANDOFF.md` (the build-plan's deviation contract).

## Tools & MCP

Bash (`node --test`, `npm run ...`, `df -h`, grep), Read, Edit, Write, Grep, Glob. No web. Playwright only if a browser spec must be re-run to prove no regression.

## Context — folders to read

- `../01-design/findings/build-plan.md` — AUTHORITATIVE spec (§config-system, §config-keys, §phase-map Phase 02, §risks R1, §collisions C3). `../01-design/findings/HANDOFF.md` and `questions.md` for context.
- `../00-epic-plan/{epic-plan.md,decisions.md}` — the phase map and the locked decisions (D3, D5).
- This repo: `CLAUDE.md` (the console-neutrality + keep-docs-current rules), `docs/kit-contract.md`, `docs/source-layout.md`, `docs/technical.md`, and the cited `src/` files above, and the Fixture Pocket kit under `src/tests/fixtures/console/`.
- The resolver model: `node_modules/@codercowboy/claude-tpm/tools/lib/tpm-config-overlay.js` and `tools/config/tpm-config-router.js`.
- Jason's conventions (you do not inherit them; run from the SDK root, `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md` before writing modules, and `test-design.md` + `testing.md` before writing the test.

## Deliverables

- The code: `src/build/kit-config.mjs`, `src/build/kit-config-defaults.json`, the SDK base schema/defaults module for the new keys, and the threaded edits to the files in step 3/5.
- The test: `src/tests/unit/kit-config.test.mjs`.
- Doc touch (CLAUDE.md requires docs move with the change): add the new neutral keys + the new files to `docs/source-layout.md`, and note the new manifest/config surface in `docs/kit-contract.md`. The comprehensive doc sweep is Phase 09 — here, keep it to the sections this phase changes, and list every contract change in `findings/HANDOFF.md` for Phase 09.
- `findings/HANDOFF.md`: what changed, the DoD checks run with their output, any deviations + justification, and what Phases 03–10 inherit (the resolver API, the `paths` seam, the new keys).

## Constraints

- Phase 02 ONLY. Add the later phases' keys to the schema/defaults/resolver, but implement NONE of their behavior. The one behavioral change in scope is routing outputs under `paths.dist`.
- Console-neutral: no emulator/console facts in `src/` outside `src/tests/`. Minimal schema cut (Q1) — do not relocate existing kit-owned keys.
- Keep the legacy-read compatibility layer so the three existing kits still build at Stage B `npm update`. `NOTICE.console-kit.txt` must still ship.
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`, never the share; minimal scratch; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB free. Do not spawn subagents. Markdown: one unwrapped line per paragraph.
- Do not present an unchecked claim as verified — run the check or mark it (unverified) with the command that would settle it.

## Time budget

Up to 2 hours. If Phase 02 runs long, the build-plan suggests a 02a (resolver + verb + defaults) / 02b (paths threading + migration) split — if you hit the budget, land 02a green and record 02b as the remainder in HANDOFF rather than leaving a half-migrated tree.

## When done

Write `findings/HANDOFF.md` and return a terse report: the files added/changed, the four DoD checks with pass/fail + the command output that proves each, any deviations from the build-plan with justification, and the resolver API + `paths` seam the later phases will build on.
