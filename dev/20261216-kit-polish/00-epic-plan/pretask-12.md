# Pre-task acceptance — 12-core-batch

**Accepted:** kick off the batched core round now (Jason, 2026-12-17, via AskUserQuestion after all three kits — NES, Game Boy, Game Gear — passed Stage B verification: "Kick off the core round now"). This is the single consolidated core-fix pass the three kit trains accumulated gaps for, run in the home repo `@jbaker-code/itch-io-console-kit`. Full team serial (planner → builder → test-writer → documentarian → verifier), sonnet subagents. The phase stops at "ready for Jason's review + re-push of main"; Claude does NOT git/push.

## Scope — the batched gaps (session-0007 punchlist #7.29–#7.44; per-kit detail in each kit's findings/notes-core-gaps.md)

- **Root-cause fix (clears three leaks at once):** the single-file inliner keeps JS comments, so core docblocks ship in every built page/asar. Strip comments in the inliner (or otherwise stop docblocks reaching the build). Clears GAP-8 (#7.29, storage.mjs `console-kit:one-hundred-squares:`), GAP-12 (#7.37, placeholder.mjs `<contact-email>`/`<itch-user>` URL) and GAP-12b (#7.41, placeholder.mjs bare `<placeholder>`).
- **GAP-9 (#7.30):** the SDK Electron spec resolves its game folder without the layered config, so a rung-3 `paths.game` is ignored by `electron test`. Resolve it through the layered config.
- **GAP-10 (#7.31):** `rom check` reads `verify.romCheck.presses` from the project config stack only, not from a `--game <dir>` folder's legacy `build-config.json`. Read the `--game` folder's config for `verify.*`.
- **GAP-11 (#7.33):** touch pad overhang at 390px portrait (actions wrap / a button overhangs). Smaller/stacked/wrapped centre layout. (Does not reproduce on GG, does on NES/GB.)
- **GAP-13 (#7.38):** `rom check` and `build all` write scratch under the PROJECT `tmp/` instead of `os.tmpdir()`. Route through `scratchDir`/`scratchRoot`.
- **GAP-14 (#7.42):** the neutral default `rom check` press schedule `start@60,a@60` hard-codes button `a`, which non-NES/GB consoles (e.g. Game Gear) lack. Derive the default from the adapter (`start` + first non-direction/non-start button, or `pad.readmeOrder`), or support `presses:'default'`, or at minimum document that null requires an `a` button.
- **String/display drift (#7.35, #7.40):** core-generated `config-guide.md` + several error strings still say `build-config.json`/`game/`; `config where paths.dist` prints the raw `{root}/dist` token; the core CHANGELOG says 33 doctor checks vs the real 34. Fix the drift.

## Posture / rules

- Each core change ships WITH a test (CLAUDE.md: fix SDK gaps in the core with a test). Keep the core console-neutral — no NES/GB/GG facts leak in. Update `CHANGELOG.md`, `docs/kit-contract.md`, `docs/technical.md` (the single-file byte count changes when comments are stripped), `docs/testing.md` counts, as the changes require.
- The three kits are NOT touched this round (they still carry the GAP allow-lists; those get dropped in the SEPARATE adaptation round AFTER Jason re-pushes). Be aware: once comments are stripped, the kits' stranger allow-lists (which pin a hit count) will expect zero and go red until the adaptation round — that is expected and out of scope here; the core round only runs the core's own suites.
- No git, no rm. Scratch → `$TMPDIR/itch-io-console-kit/...`. Disk check before heavy runs.
- Model: sonnet. Serial pipeline. Jason gates the re-push.
