# Task brief — Game Gear kit Phase 2: VERIFIER (handoff step 4)

**Role:** verifier. **Model:** Sonnet. Do not change kit source. If you find a defect, report it; don't silently fix it.

**Subject:** `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-game-gear-kit` (package `@jbaker-code/itch-io-game-gear-kit`, bin `gg-itch`). **Builder did** steps 1-3: three tooling packages moved into `dependencies`, `devDependencies: {}`, `files: ["bin","src","LICENSE","NOTICE","README.md"]`, removed the old devDependencies pins in `kit.test.mjs` and added a deps/`files`/`mastersystem.mjs`-exists assertion (now 130 unit tests), and reframed README/`docs/technical.md`/`docs/source-layout.md`/`game/README.md`/`docs/testing.md`. Builder write-up: `findings/outcome.md` in this task folder — read it first. Use the GB verifier verdict as your model: `../03-gb-convert/findings/verifier-verdict.md`. SDK already at e347b26.

## House rules (not inherited)
- **No `git`, no `rm`** (discard via `<gg-kit-root>/tmp/safe-to-delete/`). Do NOT `rm -rf node_modules`, do NOT `npm ci` — use `npm install`; clean-room coverage comes from the tmpdir smoke test.
- **Scratch only under `$TMPDIR/itch-io-game-gear-kit/...`**; note the exact smoke path in your verdict. If `npm pack` drops a tarball in the repo, move it to `tmp/safe-to-delete/` (don't leave it).
- Run `df -h /System/Volumes/Data` before the smoke install; under 3 GB free STOP and report.
- Never use a filename containing `findings`/`results`/`report`/`summary`/`analysis`. Write your verdict to `findings/verifier-verdict.md` in this task folder.

## Checks (PASS/FAIL each, with evidence)
1. **Lockfile resync.** `npm install` in the GG kit root. Confirm `package-lock.json`: the three tooling packages now under root `dependencies`; no residual dev listing; zero `claude-tpm`/`jason-code`/`@codercowboy` entries; SDK pins e347b26.
2. **Build + tests.** `npm run build` then `npm test` — expect 130 green. Report counts.
3. **Markdown links.** Find an SDK/kit link-check tool and run it if present; else lightweight relative-link scan of `README.md` + `docs/*.md` + `game/README.md`; report broken count.
4. **External-consumer smoke test** under `$TMPDIR/itch-io-game-gear-kit/smoke-<timestamp>/`, using the **`npm pack` tarball** method (NOT `file:` — it only symlinks and won't pull deps):
   - `npm pack` from the GG kit root; move the tarball into your `$TMPDIR` scratch.
   - `npm pack --dry-run` and CONFIRM the packed contents include `src/vendor/mastersystem/mastersystem.mjs` (+ its `LICENSE`, `VERSION`) and the `src/emulator/` adapter — the emulator MUST ship. Report the vendor-dir file list.
   - Fresh `my-gg-game/`: `npm init -y`; `npm pkg set type=module`; `npm install --save-dev <tarball>`.
   - Confirm `node_modules/.bin/gg-itch` exists and `@playwright/test`, `electron`, `electron-builder`, `@jbaker-code/itch-io-console-kit` ALL came along; SDK copy is Three Roots (`external-project.test.mjs` + `--project` in `dispatcher.mjs`).
   - Copy `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-game-gear-kit/example/100-squares.gg` into `my-gg-game/game/` (use the `.gg` ROM — `doctor` rejects `.sms`).
   - From `my-gg-game/` run `npx gg-itch doctor`, `npx gg-itch build single`, `npx gg-itch build check`, `npx gg-itch itch zip` — each exit 0; outputs under `my-gg-game/dist/` (confirm `build single` produced a non-trivial single-file HTML); kit repo's own `dist/`/`node_modules/` NOT written.
   - **Bare-dir (correct order, `--game` AFTER the verb):** empty dir no `package.json`; from `my-gg-game/` run `npx gg-itch --project <bare-empty-dir> build single --game ./game`; confirm zero ENOENT.
   - Report whether the `(to verify)` installed-mode claims held (cwd default, no `example/` fallback, `--project`).
5. **Voice remit.** Read the rewritten `README.md`/`docs/technical.md`/`docs/source-layout.md` against `/Volumes/My Shared Files/claude/jason-code/jason-voice/jason-voice-antipatterns.md`; flag LLM-tells / off-voice phrasing with file+line (don't rewrite). Also note any `(to verify)` markers the smoke test now lets us narrow (so the orchestrator can clear them), being precise about what was and was not exercised.

## Deliverable
Write `findings/verifier-verdict.md`: PASS/FAIL per check with evidence, the `npm pack --dry-run` mastersystem result, the smoke-test tmp path, the `(to verify)` results (clearable vs still-unverified), and voice flags. Then a TERSE report: overall PASS/FAIL, test count, smoke result (incl. mastersystem-ships yes/no), any defects, verdict-file path.
