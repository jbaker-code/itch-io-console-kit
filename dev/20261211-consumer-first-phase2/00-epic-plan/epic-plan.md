# Epic plan — Consumer-First Refactor, Phase 2 (downstream kits)

**Status:** SCAFFOLDED, not started. Created 2026-12-11, session 0005. Do not kick off any conversion phase without Jason's explicit sign-off.

**Source of truth for the work:** the Gemini handoff at `/Volumes/My Shared Files/claude/itch-io-workspace/handoff.md` (section 3, "Exact Plan to Finish (Phase 2)"). Phase 1 (Three Roots in `@jbaker-code/itch-io-console-kit`) is done per that handoff but was left uncommitted/unpushed by Gemini. This epic is Phase 2: make the three downstream kits installable as npm devDependencies into standalone ROM repos.

## Goal

A consumer can take any one of the three kits (NES, Game Boy, Game Gear), install it into their own ROM repo with a single `npm install --save-dev` plus `npx playwright install chromium`, drop a ROM into `game/`, and run `npx <cmd> doctor|config walk|build all` with outputs landing in their own `./dist/`. The kit repo cloned standalone still builds/tests One Hundred Squares as the demo workflow.

## Scope — three sibling repos (edits land in these, not in console-kit)

- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit` — `@jbaker-code/itch-io-nes-kit`, 109 unit tests
- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-gameboy-kit` — `@jbaker-code/itch-io-gameboy-kit`, 150 unit tests
- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-game-gear-kit` — `@jbaker-code/itch-io-game-gear-kit`, 129 unit tests

This console-kit `dev/` folder is only the orchestration home. The SDK itself (`@jbaker-code/itch-io-console-kit`) needs no Phase 2 code change; its only open item is being committed/pushed (a Jason action, blocking — see Open questions).

## Per-kit work (from handoff section 3, same four steps for each kit)

1. **package.json:** move `@playwright/test` (1.65.0), `electron` (45.0.0), `electron-builder` (25.1.8) from `devDependencies` to `dependencies`. Keep `jsnes` (2.1.0) in NES `devDependencies` (vendored, only for `vendor update`). Keep the `dev:tools` script. Add a `files` whitelist: `bin`, `src`, `LICENSE`, `NOTICE`, `README.md` (keeps `example/`, `dist/`, `releases/`, `docs/`, `dev/`, `.claude/` out of a consumer's `node_modules/`).
2. **Unit tests:** flip assertions that checked `pkg.devDependencies['@playwright/test'|'electron'|'electron-builder']` to `pkg.dependencies[...]`. Check `kit.test.mjs`, `package.test.mjs`, and NES `vendor.test.mjs` (which should keep `devDependencies.jsnes === '2.1.0'`). Add/adjust any `pkg.files` assertion.
3. **Docs:** make "install the kit into your own ROM project" the primary workflow in `README.md`; reframe the clone-and-build-One-Hundred-Squares path as the demo/kit-dev workflow. Document Three Roots (`SDK_ROOT`, `kit.root`, `projectRoot`) and `--project`/`CONSOLE_KIT_PROJECT` in `docs/technical.md` and `docs/source-layout.md`. Respect the test-checked markdown contracts (do not hand-edit generated `docs/config-guide.md`; keep the npm-scripts->verbs table, `game/README.md` tables, and any PRD JSON block intact). Write prose in Jason's voice (`jbc-voice`).
4. **Verify per kit:** clean `rm -rf node_modules` (Claude: use the trash method, not `rm` — Jason runs real `rm`) -> `npm install` -> confirm no `claude-tpm`/`jason-code`/`@codercowboy` in the lockfile -> `npm run dev:tools` (lockfile byte-identical) -> `npm run build` -> `npm test` (109 NES / 150 GB / 129 GG) -> markdown link check (0 broken) -> external-consumer smoke test in `os.tmpdir()`: fresh ROM dir, `npm init`, `type=module`, `npm install --save-dev file:<kit>`, drop ROM into `game/`, run doctor/build single/build check/itch zip, confirm outputs in the ROM dir and `node_modules/` untouched, plus a bare-empty-dir `--project ... --game ./game build single`.

## Proposed phase layout (to confirm after NES research)

- **00-epic-plan** — this folder (scaffold).
- **01-nes-state-research** — RUNNING: read-only assessment of where NES actually stands vs the handoff plan. Research only, no conversion.
- **02-nes-convert** — builder + verifier on the NES kit (the worked example; the one we settle the recipe on).
- **03-gb-convert** — Game Boy kit, applying the settled NES recipe.
- **04-gg-convert** — Game Gear kit, applying the settled NES recipe.

Phases 02-04 may run serially (NES first to prove the recipe, then GB/GG) or GB+GG in parallel once NES is green. Decide after reading the NES research outcome. Subagents run on Sonnet unless Jason says otherwise (jbc-train-auto-run grant).

## Open questions (seed; research will sharpen)

1. **Git/push dependency.** The handoff's install flow assumes `@jbaker-code/itch-io-console-kit` is pushed to GitHub with the Three Roots version, so downstream kits install it via `git+https`. Console-kit Phase 1 is uncommitted and Claude is forbidden from git. Each downstream kit currently references `git+https://github.com/jbaker-code/itch-io-console-kit.git`, which resolves to the OLD pushed commit (4d8cebea), not Three Roots. So the train may need to install the SDK via `file:../itch-io-console-kit` locally to test, and the git push stays a Jason action. Research must report NES's current SDK reference and whether its installed `node_modules/@jbaker-code/itch-io-console-kit` already has Three Roots.
2. **How much of Phase 2 did Gemini already land in NES?** Research must diff NES's current `package.json`/tests/docs against the four steps and report what is already done vs pending.
3. Whether the external-consumer smoke test can use `file:` installs given the git constraint.

## Deferred / separate from this epic

The session-0004 punchlist items (scratch-audit adoption #4.21, GG follow-ups #4.22, publish/vendor decision #4.16, naming #4.1, staged trash rm commands) are tracked separately and are not part of this epic unless they block it.
