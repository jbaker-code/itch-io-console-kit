# Task brief — NES kit: Consumer-First Phase 2 conversion (BUILDER)

**Role:** builder. **Model:** Sonnet. **Repo you edit:** `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit` (package `@jbaker-code/itch-io-nes-kit`). You own only this task folder for findings and the NES kit repo for edits. Do NOT touch the SDK repo (`itch-io-console-kit`) or the other kits.

**Source of truth for the work:** the Gemini handoff, section 3 "Exact Plan to Finish (Phase 2)", at `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md`. Read it fully first. The read-only state assessment is at `../01-nes-state-research/findings/outcome.md` — read it so you know what is already true (nothing of Phase 2 is done yet; the SDK is already npm-updated to Three Roots commit e347b26, so you do NOT need to update the SDK).

Also read, before editing: the NES kit's own `CLAUDE.md` and `README.md`, and `../00-epic-plan/epic-plan.md` (the epic goal + the four-step recipe).

## House rules you MUST honor (you did not inherit them)

- **No `git`** (forbidden for you). Leave all changes uncommitted; Jason commits. Do not run any `git` command.
- **No `rm`.** To remove anything, move it into `<nes-kit-root>/tmp/safe-to-delete/`. Build/test scratch goes under the OS temp dir in a folder named after the project (`$TMPDIR/itch-io-nes-kit/...`) — the kit's own tooling already does this via `scratchRoot(kit.root)`; do not write scratch into the shared project folder.
- **File naming:** never create a file whose name contains `findings`, `results`, `report`, `summary`, or `analysis` (harness + lint block them). Write your write-up to `findings/outcome.md` under THIS task folder (`/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/dev/20261211-consumer-first-phase2/02-nes-convert/findings/outcome.md`). The `findings/` directory name is fine.
- **Prose style (for README/docs edits): Jason's voice.** Before writing or revising any prose, read `npx --no-install jbc doc jason-voice/jason-voice-instructions.md` and `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md` from the NES kit root. Paragraphs are single unbroken lines (no manual line wrapping); blank line between paragraphs. No LLM-tells (no "not just X — it's Y", no "the interesting part", no over-hedging, no em-dash overuse). Preserve all technical facts and the existing markers (`observed`/`read`/`unverified`/`(to verify)`).
- **Code/test style:** read `npx --no-install jbc doc conventions/project-structure/code-design.md` and `.../test-design.md` before changing code or tests, and match the kit's existing patterns.

## The work — handoff section 3, steps 1-3 (step 4 is a separate verifier)

### Step 1 — package.json
Current `dependencies` has only the SDK; the three tooling packages and `jsnes` are in `devDependencies` (lines 46-54). Change to:
- Move `@playwright/test` (`1.65.0`), `electron` (`45.0.0`), `electron-builder` (`25.1.8`) from `devDependencies` INTO `dependencies` (keep exact pinned versions).
- Keep `@jbaker-code/itch-io-console-kit` in `dependencies` exactly as is (`git+https://github.com/jbaker-code/itch-io-console-kit.git`).
- Keep `jsnes` (`2.1.0`) in `devDependencies` (it is vendored; consumers don't need it, only `vendor update` does).
- Keep the `dev:tools` script and every other script unchanged.
- Add a `files` whitelist: `["bin","src","LICENSE","NOTICE","README.md"]` (keeps `example/`, `dist/`, `releases/`, `docs/`, `dev/`, `.claude/` out of a consumer's `node_modules/`). Verify those five paths actually exist in the repo and that `bin` holds the `nes-itch` entry; if a path is wrong, report it rather than guessing.

### Step 2 — unit tests
Per the research: NES has no `package.test.mjs`. The only relevant assertions today are in `src/tests/unit/kit.test.mjs` (around lines 81-82: SDK in `dependencies`, `devDependencies.jsnes === '2.1.0'`) and `src/tests/unit/vendor.test.mjs` (around lines 26, 48-49: the same `jsnes` checks). No test currently asserts on the three tooling packages or on `pkg.files`.
- Keep the `jsnes` assertions intact and passing (`devDependencies.jsnes === '2.1.0'`).
- Because this repo values test-checked contracts, ADD assertions (in the existing style of `kit.test.mjs`) that `@playwright/test`, `electron`, and `electron-builder` are now in `pkg.dependencies` with their pinned versions, and that `pkg.files` equals the five-entry whitelist. Do not over-build; mirror how the file already asserts on deps.
- Grep the whole `src/tests/` tree for any other assertion on `pkg.devDependencies`/`pkg.dependencies`/`pkg.files` for these packages and reconcile it. Report anything you changed.

### Step 3 — docs
- `README.md`: make **installing the kit into your own ROM project** the clear primary workflow (npm init + `type=module`; `npm install --save-dev git+https://github.com/jbaker-code/itch-io-nes-kit.git` + `npx playwright install chromium`; drop a ROM + optional assets into `game/`; run `npx nes-itch doctor`, `npx nes-itch config walk`, `npx nes-itch build all`; outputs land in `./dist/`, or `--project <dir>` for a custom output root). Reframe cloning the kit repo and `npm run build` on One Hundred Squares as the demo / kit-development workflow (keep it, demote it).
- `docs/technical.md` and `docs/source-layout.md`: document the **Three Roots** architecture (`SDK_ROOT`, `kit.root`, `projectRoot`) and `--project <dir>` / `CONSOLE_KIT_PROJECT`, and that `@playwright/test`/`electron`/`electron-builder` now live in `dependencies` (brought along for consumers) while `files` keeps `node_modules/` lean. Use the SDK's own `docs/technical.md` ("Three roots") wording as the reference for accuracy (read it at `node_modules/@jbaker-code/itch-io-console-kit/docs/technical.md`).
- **Test-checked markdown contracts — do not break (confirmed by research):**
  - Do NOT hand-edit generated `docs/config-guide.md`. If it must change, regenerate with `node bin/nes-itch config docs`.
  - Keep `docs/source-layout.md`'s `## npm scripts → verbs` table synced with `package.json` (checked by `cli.test.mjs`). You changed no scripts, so this table should stay valid — confirm it.
  - Keep `game/README.md`'s pickup table and the single-line `ignored`/reserved list intact (`game-folder.test.mjs`).
  - Keep `docs/prd.md` section 7 `build-config.json` JSON block intact (`schema.test.mjs`).
  - Ensure every `npm run <script>` and `nes-itch <suite> <verb>` mentioned in `README.md`/`game/README.md`/`example/README.md` is valid.

## Self-check before you hand back (the verifier will redo step 4 in full)
From the NES kit root, run `npm run build` and `npm test` (109 unit tests expected, plus the handful you added) and confirm green. If a markdown-link-check script exists, run it. Do NOT run the full external-consumer smoke test — that is the verifier's job. Do NOT run `npm ci` (the lockfile normalizes the SDK to `git+ssh://` and the old pinned sha was squashed away — `npm ci` could fail; use `npm install`/`npm update` semantics only, and you should not need to reinstall since the SDK is already at e347b26).

## Deliverable
Write `findings/outcome.md` in THIS task folder: what you changed in each of the three steps (file + line references), the exact new `package.json` deps/files blocks, the test assertions you added, the docs you rewrote, your `npm run build` + `npm test` result (pass/fail with counts), and anything that surprised you or any SDK gap you hit (if you hit an SDK gap, STOP and report it — per repo rule the fix goes in the SDK, not a workaround in the kit, and the orchestrator handles that). Then return a TERSE report to the orchestrator: steps done, test result, and the outcome.md path.
