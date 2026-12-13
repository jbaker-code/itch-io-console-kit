# Task brief — Game Boy kit: Consumer-First Phase 2 conversion (BUILDER)

**Role:** builder. **Model:** Sonnet. **Repo you edit:** `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-gameboy-kit` (package `@jbaker-code/itch-io-gameboy-kit`, bin `gb-itch`, 150 unit tests). Do NOT touch the SDK repo, the NES kit, or the Game Gear kit. Leave everything uncommitted (you are forbidden from git; Jason commits).

This is the SAME recipe already proven on the NES kit. Read the NES worked example and its verifier verdict first so you copy what worked: `../02-nes-convert/findings/outcome.md` and `../02-nes-convert/verifier-verdict.md` (relative to this task folder). The authoritative plan is the Gemini handoff section 3 at `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md`. Also read `../00-epic-plan/epic-plan.md` and its "Lessons from NES" in `../00-epic-plan/punchlist.md`. Before editing, read the GB kit's own `CLAUDE.md` and `README.md`.

The SDK is already npm-updated to Three Roots e347b26 in this kit — do NOT reinstall or `npm ci`.

## House rules you MUST honor (not inherited)
- **No `git`, no `rm`** (to discard, move to `<gb-kit-root>/tmp/safe-to-delete/`). Scratch only under `$TMPDIR/itch-io-gameboy-kit/...`.
- **File naming:** never use a name containing `findings`/`results`/`report`/`summary`/`analysis`. Write your write-up to `findings/outcome.md` in THIS task folder: `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/dev/20261211-consumer-first-phase2/03-gb-convert/findings/outcome.md`.
- **Prose in Jason's voice:** read `/Volumes/My Shared Files/claude/jason-code/jason-voice/jason-voice-instructions.md` and `.../jason-voice-antipatterns.md` directly (jbc may not be runnable in the kit). Single unbroken-line paragraphs, no LLM-tells, preserve technical facts and `observed`/`read`/`unverified`/`(to verify)` markers.

## GB-specific facts (differ from NES — read carefully)
- GB `package.json` currently: `dependencies` has only the SDK (line ~48); `devDependencies` (lines ~50-54) has `@playwright/test` 1.65.0, `electron` 45.0.0, `electron-builder` 25.1.8 and **nothing else**. GB has **no `jsnes`**; its emulator `binjgb` is hand-vendored WebAssembly under `src/` (NOT an npm dependency).
- GB's tests DO assert on the tooling packages (unlike NES): `src/tests/unit/kit.test.mjs:87-89` assert the three are in `devDependencies`, and `:90` asserts `pkg.devDependencies.binjgb === undefined`. GB also has `src/tests/unit/package.test.mjs` (e.g. `:94` asserts the SDK dep) — check it too.

## The work — handoff section 3 steps 1-3

### Step 1 — package.json
- Move `@playwright/test` (1.65.0), `electron` (45.0.0), `electron-builder` (25.1.8) from `devDependencies` INTO `dependencies` (keep the SDK `git+https` dep there too, exact).
- After the move, `devDependencies` has no entries. Keep it as an empty object `"devDependencies": {}` rather than deleting the key — because `kit.test.mjs:90` reads `pkg.devDependencies.binjgb` and would throw if `devDependencies` were absent (alternatively make that assertion null-safe in step 2; keeping `{}` is simpler — your call, but tests must stay green and the "binjgb is not an npm dep" contract must remain asserted).
- Keep the `dev:tools` script and all other scripts unchanged.
- Add a `files` whitelist `["bin","src","LICENSE","NOTICE","README.md"]`. Verify those five paths exist and that the vendored `binjgb` wasm actually lives under `src/` so it ships to consumers (if it lives elsewhere, that path MUST be added to `files` or consumers get a broken kit — report this explicitly).

### Step 2 — unit tests
- Flip `kit.test.mjs:87-89` to assert the three packages are in `pkg.dependencies` with pinned versions (not `devDependencies`). Keep `:90` asserting `binjgb` is NOT an npm dep (null-safe if you removed the key). Add an assertion that `pkg.files` equals the five-entry whitelist (mirror NES's `kit.test.mjs` addition).
- Check `package.test.mjs` and the rest of `src/tests/` for any other `pkg.devDependencies`/`dependencies`/`files` assertions on these packages and reconcile. Report every test line you changed.

### Step 3 — docs
- `README.md`: make installing the kit into your own ROM project the PRIMARY workflow (`npm install --save-dev git+https://github.com/jbaker-code/itch-io-gameboy-kit.git` + `npx playwright install chromium`; drop a `.gb`/`.gbc` ROM + optional assets into `game/`; run `npx gb-itch doctor`, `npx gb-itch config walk`, `npx gb-itch build all`; outputs in `./dist/` or `--project <dir>`). Demote clone-and-build of One Hundred Squares to the demo/kit-dev workflow.
- `docs/technical.md` and `docs/source-layout.md`: document Three Roots (`SDK_ROOT`, `kit.root`, `projectRoot`) and `--project`/`CONSOLE_KIT_PROJECT`, and the `dependencies`/`files` split. Use `node_modules/@jbaker-code/itch-io-console-kit/docs/technical.md` as the accuracy reference. **Match the honesty of the NES docs:** mark installed-mode claims you haven't personally run as `(to verify)` / `(unverified)` for the verifier to settle — do not overclaim.
- Respect the test-checked markdown contracts (same classes as NES): do NOT hand-edit generated `docs/config-guide.md` (regenerate with `node bin/gb-itch config docs` if needed); keep the `docs/source-layout.md` npm-scripts->verbs table valid (you changed no scripts); keep `game/README.md`'s pickup table + ignored/reserved line; keep any PRD JSON block. Confirm which of these exist in GB and treat them accordingly. Ensure every `npm run <script>` and `gb-itch <suite> <verb>` mentioned in the docs is valid.

## Self-check before handing back
From the GB kit root run `npm run build` then `npm test` (expect 150 + any you add, all green). Do NOT run the external-consumer smoke test (verifier's job) and do NOT `npm ci`. If you hit a genuine SDK gap, STOP and report it (the fix goes in the SDK, not a workaround here).

## Deliverable
Write `findings/outcome.md`: changes per step with file+line refs, the new `package.json` deps/files/devDependencies blocks, the test assertions changed/added, the docs rewritten, your `npm run build` + `npm test` result with counts, where the vendored `binjgb` lives relative to `files`, and any surprise/SDK gap. Then return a TERSE report: steps done, build+test result, the binjgb-under-`files` finding, and the outcome.md path.
