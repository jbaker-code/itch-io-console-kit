# Task brief — Game Gear kit: Consumer-First Phase 2 conversion (BUILDER)

**Role:** builder. **Model:** Sonnet. **Repo you edit:** `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-game-gear-kit` (package `@jbaker-code/itch-io-game-gear-kit`, bin `gg-itch`, 129 unit tests). Do NOT touch the SDK repo or the other kits. Leave everything uncommitted (forbidden from git; Jason commits).

This is the SAME recipe proven on NES and GB. Read both worked examples first and copy what worked: `../02-nes-convert/findings/outcome.md`, `../03-gb-convert/findings/outcome.md`, and the GB verifier verdict `../03-gb-convert/findings/verifier-verdict.md` (relative to this task folder). Authoritative plan: Gemini handoff section 3 at `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md`. Also read `../00-epic-plan/epic-plan.md` and the "Lessons from NES" in `../00-epic-plan/punchlist.md`. Before editing, read the GG kit's own `CLAUDE.md` and `README.md`. SDK already at Three Roots e347b26 — do NOT reinstall or `npm ci`.

## House rules you MUST honor (not inherited)
- **No `git`, no `rm`** (discard via `<gg-kit-root>/tmp/safe-to-delete/`). Scratch only under `$TMPDIR/itch-io-game-gear-kit/...`.
- **File naming:** never use a name containing `findings`/`results`/`report`/`summary`/`analysis`. Write your write-up to `findings/outcome.md` in THIS task folder: `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/dev/20261211-consumer-first-phase2/04-gg-convert/findings/outcome.md`.
- **Prose in Jason's voice:** read `/Volumes/My Shared Files/claude/jason-code/jason-voice/jason-voice-instructions.md` and `.../jason-voice-antipatterns.md` directly. Single unbroken-line paragraphs, no LLM-tells, preserve technical facts and markers. **Match the NES/GB honesty:** mark installed-mode claims you don't personally run as `(unverified)` / `(to verify)` for the verifier.

## GG-specific facts
- `package.json`: `dependencies` has only the SDK (line ~48); `devDependencies` (lines ~50-54) has `@playwright/test` 1.65.0, `electron` 45.0.0, `electron-builder` 25.1.8 and **nothing else**. GG has **no npm-vendored emulator** — `mastersystem` is a vendored esbuild bundle at `src/vendor/mastersystem/mastersystem.mjs` (with `LICENSE`, `VERSION`), `kit.vendor` is null.
- GG has `kit.test.mjs`, `package.test.mjs`, AND `kit-build.test.mjs`. `package.test.mjs` asserts the kit folder is complete (lists specific files incl. `src/vendor/mastersystem/mastersystem.mjs`, `LICENSE`, `VERSION`) at ~:91-98 and the exact itch-zip contents at ~:80, and the SDK dep at :94. `game-folder.test.mjs` asserts reserved names incl. `LICENSE.mastersystem.txt`. `config-cli.test.mjs` asserts "this kit has no vendored emulator (kit.vendor is null)". Do NOT break any of these.

## The work — handoff section 3 steps 1-3

### Step 1 — package.json
- Move the three tooling packages from `devDependencies` INTO `dependencies` (keep the SDK git+https dep there, exact).
- `devDependencies` is then empty. Keep it as `"devDependencies": {}` unless a test needs the key present/absent a certain way — check first; tests must stay green.
- Keep all scripts (incl. `dev:tools` and `vendor:mastersystem`).
- Add `files: ["bin","src","LICENSE","NOTICE","README.md"]`. VERIFY the five paths exist AND that the vendored mastersystem bundle (`src/vendor/mastersystem/`) falls under `src/` so it ships; if any shipped file lives outside those five roots, report it loudly.

### Step 2 — unit tests
- Grep ALL of `src/tests/` (`kit.test.mjs`, `package.test.mjs`, `kit-build.test.mjs`, and the rest) for any assertion on `pkg.devDependencies`/`pkg.dependencies`/`pkg.files` for the three tooling packages. If GG asserts them in `devDependencies` anywhere, FLIP those to `dependencies`. (NES had none; GB had three in `kit.test.mjs` — GG may differ; discover it, don't assume.)
- ADD assertions (in the kit's existing style, in the most fitting file — likely `kit.test.mjs` or `package.test.mjs`) that the three packages are now in `pkg.dependencies` with pinned versions, none remain in `devDependencies`, and `pkg.files` equals the five-entry whitelist.
- Keep `package.test.mjs`'s kit-completeness list, the itch-zip-contents list, the SDK-dep assertion, and the `kit.vendor is null` / reserved-name contracts intact. Report every test line you changed or added.

### Step 3 — docs
- `README.md`: make installing the kit into your own ROM project the PRIMARY workflow (`npm install --save-dev git+https://github.com/jbaker-code/itch-io-game-gear-kit.git` + `npx playwright install chromium`; drop a `.gg`/`.sms` ROM + optional assets into `game/`; `npx gg-itch doctor`, `npx gg-itch config walk`, `npx gg-itch build all`; outputs in `./dist/` or `--project`). Demote clone-and-build of One Hundred Squares to demo/kit-dev.
- `docs/technical.md` and `docs/source-layout.md`: document Three Roots and `--project`/`CONSOLE_KIT_PROJECT`, and the `dependencies`/`files` split. Use `node_modules/@jbaker-code/itch-io-console-kit/docs/technical.md` as the accuracy reference. Mark installed-mode claims you don't run yourself as `(to verify)`/`(unverified)`.
- Respect the test-checked markdown contracts: do NOT hand-edit generated `docs/config-guide.md` (regenerate via `node bin/gg-itch config docs` if needed); keep the `docs/source-layout.md` npm-scripts->verbs table valid; keep `game/README.md`'s pickup table + ignored/reserved line; keep any PRD JSON block. Confirm which exist in GG. Ensure every `npm run <script>` and `gg-itch <suite> <verb>` mentioned is valid.

## Self-check before handing back
From the GG kit root run `npm run build` then `npm test` (expect 129 + any you add, all green). Do NOT run the external-consumer smoke test (verifier's job) and do NOT `npm ci`. If you hit a genuine SDK gap, STOP and report it.

## Deliverable
Write `findings/outcome.md`: changes per step with file+line refs, new `package.json` deps/files/devDependencies blocks, test lines changed/added, docs rewritten, where the vendored mastersystem bundle lives vs `files`, build+test counts, surprises/SDK gaps. Then a TERSE report: steps done, build+test result, the mastersystem-under-`files` finding, outcome.md path.
