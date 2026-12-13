# Task brief — NES kit: Consumer-First Phase 2 state research (READ-ONLY)

**Role:** researcher. **Model:** Sonnet. **Change nothing** — read, grep, diff, report. Do NOT edit package.json, tests, docs, or run any build/install/npm command that writes. You MAY run read-only inspection (`git status`, `git log`, `cat`, `grep`, reading `node_modules` contents) but no conversion, no `npm install`, no `npm run build`, no `rm`.

## Goal

Tell the orchestrator exactly where `itch-io-nes-kit` stands against Phase 2 of the Consumer-First Refactor, so we know how much conversion work is left. The plan we are measuring against is the Gemini handoff at `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md`, section 3, "Exact Plan to Finish (Phase 2)". Read that section fully first.

## The NES kit repo

`/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit` — package `@jbaker-code/itch-io-nes-kit`, 109 unit tests.

## Questions to answer (write the answer + the evidence for each)

1. **package.json step (handoff step 1).** Are `@playwright/test` (1.65.0), `electron` (45.0.0), `electron-builder` (25.1.8) currently in `devDependencies` or already moved to `dependencies`? Is there a `files` whitelist, and does it match `["bin","src","LICENSE","NOTICE","README.md"]`? Is `jsnes` (2.1.0) still in `devDependencies`? Is the `dev:tools` script present and unchanged? Quote the relevant package.json blocks.
2. **SDK dependency / git-push gotcha.** How does the NES package.json reference `@jbaker-code/itch-io-console-kit` (the `git+https` URL, a `file:` path, or a version)? Is `node_modules/@jbaker-code/itch-io-console-kit` present, and does it contain the Three Roots changes (look for `--project` handling in `src/tools/dispatcher.mjs`, a `projectRoot` in `src/kit/load-kit.mjs`, and `src/tests/unit/external-project.test.mjs`)? In other words: can the NES kit currently see the Three Roots SDK, or is it pinned to the old pushed commit?
3. **Unit-test step (handoff step 2).** Grep the NES tests (`src/tests/unit/kit.test.mjs`, `package.test.mjs`, `vendor.test.mjs`, and any other) for assertions on `pkg.devDependencies[...]` vs `pkg.dependencies[...]` for the three tooling packages, for `pkg.files`, and for `devDependencies.jsnes`. Report which assertions exist today and which would need flipping. Do NOT change them.
4. **Docs step (handoff step 3).** Does `README.md` already lead with the "install the kit into your own ROM project" workflow, or does it still lead with clone-and-build One Hundred Squares? Do `docs/technical.md` and `docs/source-layout.md` mention Three Roots / `--project` / `CONSOLE_KIT_PROJECT`? List the docs that exist (`README.md`, `docs/*.md`, `game/README.md`, `example/README.md`) and note the test-checked markdown contracts to be careful of (generated `docs/config-guide.md`, the npm-scripts->verbs table, `game/README.md` tables, any PRD JSON block).
5. **Evidence of partial Gemini work.** Check `git status` and recent `git log` in the NES repo. Is there uncommitted work? Any dev/ notes, a handoff, or commits that look like a started Phase 2? Report what you find; do not assume.
6. **Bottom line.** A short verdict: which of the four handoff steps are DONE, PARTIAL, or NOT STARTED for NES, with one line of evidence each. Flag anything that surprised you or that contradicts the handoff.

## Constraints you must honor (these are Jason's house rules; you did not inherit them)

- No `git` writes, no `rm`, no `npm install`, no builds. Read-only.
- Paragraphs in your write-up are single unbroken lines (no manual line wrapping). Blank line between paragraphs/bullets.
- Do NOT create any file named `findings.md`, `results.md`, `report`, `summary`, `analysis`, or `findings` (the harness and lint block these). Write your write-up to `findings/outcome.md` under this task folder (the `findings/` directory name is fine; the file is `outcome.md`).

## Deliverable

Write `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/dev/20261211-consumer-first-phase2/01-nes-state-research/findings/outcome.md` answering the six questions above with evidence (quote file paths and line numbers). Keep it skimmable. Then return a terse report to the orchestrator: the bottom-line verdict (step-by-step DONE/PARTIAL/NOT STARTED) and the path to your outcome.md.
