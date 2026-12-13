# Task brief — NES kit Phase 2: VERIFIER (handoff step 4)

**Role:** verifier. **Model:** Sonnet. **Do not change the kit's source** (package.json, tests, docs) — you verify the builder's work and the consumer install. The only writes you make are running installs/builds and writing your verdict into THIS task folder. If you find a defect, report it; do not silently fix it (the orchestrator decides on a bug-fixer).

**Subject repo:** `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit`. **What the builder did:** steps 1-3 of handoff section 3 — moved `@playwright/test`/`electron`/`electron-builder` into `dependencies`, added `files: ["bin","src","LICENSE","NOTICE","README.md"]`, added one `kit.test.mjs` assertion (now 110 unit tests), and reframed README/`docs/technical.md`/`docs/source-layout.md`/`game/README.md`/`CLAUDE.md` to the consumer-install workflow. The builder's write-up is `findings/outcome.md` in this task folder — read it first. The handoff is `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md` (section 3 step 4 + section 4 gotchas). The SDK is already npm-updated to Three Roots e347b26.

## House rules you MUST honor (not inherited)
- **No `git`, no `rm`.** To discard anything, move it to `<nes-kit-root>/tmp/safe-to-delete/`. For a "clean reinstall" do NOT `rm -rf node_modules` and do NOT `npm ci` (the lockfile normalizes the SDK to `git+ssh://` and the old pinned sha was squashed away, so `npm ci` can fail) — use `npm install` to resync, and rely on the fresh tmpdir smoke test below for true clean-room coverage.
- **Scratch only under `$TMPDIR/itch-io-nes-kit/...`** — do the smoke test there, never in the shared project folder. Note the exact path in your verdict so it can be cleaned later.
- **Disk:** run `df -h /System/Volumes/Data` before the smoke install (electron pulls a ~100MB+ binary). If under 3 GB free, STOP and report instead of installing.
- **File naming:** never use a name containing `findings`/`results`/`report`/`summary`/`analysis`. Write your verdict to `findings/verifier-verdict.md` in this task folder.

## Step-4 checks (PASS/FAIL each, with evidence)

1. **Lockfile resync.** Run `npm install` in the NES kit root. Then confirm in `package-lock.json`: the three tooling packages now resolve under the root `dependencies` (not `devDependencies`); `jsnes` stays a dev dep; and there are ZERO `claude-tpm` / `jason-code` / `@codercowboy` entries. Report the SDK `resolved` line (should pin e347b26). (This lockfile change is expected and is part of the kit's uncommitted Phase 2 changes.)
2. **Build + unit tests.** `npm run build` (full build, must succeed) then `npm test` — expect 110 green. Report counts.
3. **Markdown link check.** Look for a link-check tool the SDK or kit provides (check `node_modules/@jbaker-code/itch-io-console-kit` bin/scripts and the kit's own scripts). If one exists, run it and report broken-link count. If none exists, do a lightweight scan of relative links in `README.md` and `docs/*.md` for obviously broken targets and report what you find (do not fail the whole verify solely on the absence of a tool — note it).
4. **External-consumer smoke test** (the crux), under `$TMPDIR/itch-io-nes-kit/smoke-<timestamp>/`:
   - `mkdir` a fresh `my-nes-game/`; `cd` in; `npm init -y`; `npm pkg set type=module`.
   - `npm install --save-dev file:/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit`
   - Confirm the install pulled the kit AND its new `dependencies` automatically: `node_modules/.bin/nes-itch` exists, and `@playwright/test`, `electron`, `electron-builder` and `@jbaker-code/itch-io-console-kit` are present under the consumer's `node_modules/`. Confirm the SDK copy here is Three Roots (has `src/tests/unit/external-project.test.mjs` and `--project` in `src/tools/dispatcher.mjs`).
   - Copy `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/example/squares.nes` into `my-nes-game/game/`.
   - Run, from `my-nes-game/`: `npx nes-itch doctor`, `npx nes-itch build single`, `npx nes-itch build check`, `npx nes-itch itch zip`. Each must succeed.
   - Verify outputs landed under `my-nes-game/dist/` (single-file HTML + itch zip) and that the KIT's own repo `dist/`/`node_modules/` were NOT written to.
   - **Bare-dir variant:** make an empty dir with no `package.json`, and from `my-nes-game/` run `npx nes-itch --project <bare-empty-dir> --game ./game build single`; confirm it builds into the bare dir with zero ENOENT.
   - This smoke test is what validates the installed-mode claims the builder marked **(to verify)** in `docs/technical.md` (cwd-as-projectRoot default, no `example/` fallback for external projects, `--project`). Report whether those behaviors held so the orchestrator can clear the markers.
5. **Voice remit.** Read the builder's rewritten prose (`README.md`, `docs/technical.md`, `docs/source-layout.md`) against Jason's voice antipatterns (`/Volumes/My Shared Files/claude/jason-code/jason-voice/jason-voice-antipatterns.md`). Flag any LLM-tells or off-voice phrasing (e.g. "not just X — it's Y", "the interesting part", over-hedging, em-dash overuse) with file+line so they can be fixed before commit. Do not rewrite them yourself.

## Deliverable
Write `findings/verifier-verdict.md`: PASS/FAIL per check above with evidence (commands, counts, output snippets), the smoke-test tmp path, the installed-mode (to verify) results, and the voice flags. Then return a TERSE report: overall PASS/FAIL, the test count, the smoke-test result, any defects found, and the verdict-file path.
