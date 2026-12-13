# Task brief — Game Boy kit Phase 2: VERIFIER (handoff step 4)

**Role:** verifier. **Model:** Sonnet. Do not change kit source — verify the builder's work and the consumer install. If you find a defect, report it; do not silently fix it.

**Subject repo:** `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-gameboy-kit` (package `@jbaker-code/itch-io-gameboy-kit`, bin `gb-itch`). **Builder did** steps 1-3: moved the three tooling packages into `dependencies`, set `devDependencies: {}`, added `files: ["bin","src","LICENSE","NOTICE","README.md"]`, updated `kit.test.mjs` (now 151 unit tests, incl. a null-safe binjgb check + a `files`/deps assertion + a `src/vendor/binjgb/binjgb.wasm` existence check), and reframed README/`docs/technical.md`/`docs/source-layout.md`/`game/README.md`/`docs/testing.md` to the consumer-install workflow. Builder write-up: `findings/outcome.md` in this task folder — read it first. Follow the NES verifier verdict as the model for your checks: `../02-nes-convert/findings/verifier-verdict.md`. SDK is already at Three Roots e347b26.

## House rules (not inherited)
- **No `git`, no `rm`** (discard via `<gb-kit-root>/tmp/safe-to-delete/`). Do NOT `rm -rf node_modules` and do NOT `npm ci` — use `npm install`; rely on the fresh tmpdir smoke test for clean-room coverage.
- **Scratch only under `$TMPDIR/itch-io-gameboy-kit/...`**; note the exact smoke path in your verdict.
- Run `df -h /System/Volumes/Data` before the smoke install (electron pulls ~100MB+). Under 3 GB free: STOP and report.
- Never use a filename containing `findings`/`results`/`report`/`summary`/`analysis`. Write your verdict to `findings/verifier-verdict.md` in this task folder.

## Checks (PASS/FAIL each, with evidence)
1. **Lockfile resync.** `npm install` in the GB kit root. Confirm in `package-lock.json`: the three tooling packages now resolve under root `dependencies`; no residual dev listing; zero `claude-tpm`/`jason-code`/`@codercowboy` entries; SDK pins e347b26. (This regenerated lock is expected/uncommitted.)
2. **Build + tests.** `npm run build` then `npm test` — expect 151 green. Report counts.
3. **Markdown links.** Look for an SDK/kit link-check tool; run it if present. Else do a lightweight relative-link scan of `README.md` + `docs/*.md` + `game/README.md` and report broken count (don't fail solely for a missing tool).
4. **External-consumer smoke test** under `$TMPDIR/itch-io-gameboy-kit/smoke-<timestamp>/`. IMPORTANT — use the **`npm pack` tarball** method, NOT `file:` (a `file:` install only symlinks the kit and does NOT pull its dependencies; the NES verifier proved this):
   - From the GB kit root, `npm pack` to produce the tarball (it lands in the kit root or your scratch — move it into your `$TMPDIR` scratch; do not leave stray tarballs in the repo — if one lands in the repo, move it to `tmp/safe-to-delete/`).
   - **Also run `npm pack --dry-run`** and confirm the tarball contents include `src/vendor/binjgb/binjgb.wasm` and `binjgb.js` (the emulator MUST ship — this is the GB-specific risk). Report the packed file list for the vendor dir.
   - Fresh `my-gb-game/`: `npm init -y`; `npm pkg set type=module`; `npm install --save-dev <the tarball path>`.
   - Confirm `node_modules/.bin/gb-itch` exists and that `@playwright/test`, `electron`, `electron-builder` and `@jbaker-code/itch-io-console-kit` ALL came along automatically, and the SDK copy is Three Roots (has `external-project.test.mjs` and `--project` in `dispatcher.mjs`).
   - Copy `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-gameboy-kit/example/squares.gbc` into `my-gb-game/game/`.
   - From `my-gb-game/` run `npx gb-itch doctor`, `npx gb-itch build single`, `npx gb-itch build check`, `npx gb-itch itch zip` — each must exit 0; outputs land under `my-gb-game/dist/` (confirm the single-file HTML actually embeds/loads the binjgb wasm — at least that `build single` succeeded and produced a non-trivial HTML); the kit repo's own `dist/`/`node_modules/` NOT written.
   - **Bare-dir variant (correct arg order — `--game` AFTER the verb):** empty dir with no `package.json`; from `my-gb-game/` run `npx gb-itch --project <bare-empty-dir> build single --game ./game`; confirm it builds into the bare dir with zero ENOENT.
   - Report whether the installed-mode claims the builder marked `(to verify)` held (cwd default projectRoot, no `example/` fallback, `--project`).
5. **Voice remit.** Read the rewritten prose (`README.md`, `docs/technical.md`, `docs/source-layout.md`) against `/Volumes/My Shared Files/claude/jason-code/jason-voice/jason-voice-antipatterns.md`; flag LLM-tells / off-voice phrasing with file+line (don't rewrite).

## Deliverable
Write `findings/verifier-verdict.md`: PASS/FAIL per check with evidence, the `npm pack --dry-run` binjgb result, the smoke-test tmp path, the `(to verify)` results, and voice flags. Then return a TERSE report: overall PASS/FAIL, test count, smoke-test result (incl. binjgb-ships yes/no), any defects, verdict-file path.
