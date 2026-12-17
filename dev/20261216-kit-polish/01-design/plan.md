# Plan — 01-design

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-researcher.md` the spawn-prompt names — never in this file.

## Scope / motivation

The `squares-nes` consumer installed the NES kit as a dependency and wrote a feedback doc. We have turned it into a scope decision (17 tasks, #1001–#1017). This is round 1 of an epic (`kit-polish`) that applies the feedback across the core kit (`itch-io-console-kit`, this repo, "Stage A") and later the three console kits ("Stage B"). Your job is to produce the **Stage-A build-plan**: the design the later build rounds implement without re-deciding anything. You do NOT write product code — you deliver the plan.

The core kit is a console-agnostic SDK. The hard rule (see `CLAUDE.md`): no emulator and no console facts in `src/` outside `src/tests/`. Every Stage-A change stays console-neutral; console-specific data (button names, themes, the sample ROM, screenshot steps for a real game) belongs to a kit and lands in Stage B. Where a change needs the kit to supply something new, that becomes a **kit-contract addition** you enumerate — do not bake a console fact into the SDK.

The Stage-A items (core parts only; see the scope doc for the split): M2, M3, M4, M5, M6, M7, M8, M9, M10, M12, N4, N5, N8, TOUCH, and the stranger test. M1 and M11 are Stage B (ignore for implementation, but note any core hook they need).

## Config system (locked design input — do not re-decide; design the implementation)

Jason locked a layered config system on 2026-12-16; it is the foundation the other items resolve through. Full record: `../00-epic-plan/decisions.md` (D1, D2, D3). Your job is to design its implementation against the real source — the resolver, the `config` verb, the key surface, and how M2/M3/M4/M5/M9/M10/M12 fold into it — not to re-litigate the model.

The model:

- One standardized file `itch-io-kit.cfg` (JSON inside), resolved by a shared resolver, exposed through a `config` verb (getter/setter + "where does this value resolve from"), modelled on claude-tpm's resolver (study the `tpm config` resolver for the shape — claude-tpm is in this repo's dev deps). This **subsumes today's `build-config.json`** — propose the migration.
- Precedence, highest wins, **per-key deep merge** (a file sets only what it overrides; the rest falls through): (1) env var, per-key, prefix `ITCH_IO_KIT_` over the uppercased dotted path — you propose the final scheme and reconcile it with today's `CONSOLE_KIT_PROJECT` / `--project`; (2) `./itch-io-kit.cfg`; (3) `./itch-io-kit/itch-io-kit.cfg`; (4) `~/.itch-io-kit/itch-io-kit.cfg`; (5) defaults = the kit's declared console defaults deep-merged over the SDK's generic defaults (`node_modules/itch-io-<console>-kit` over `node_modules/itch-io-console-kit`).
- `paths.root` defaults to `./itch-io-kit/`; `game/`, `dist/`, `releases/` hang off it (one new folder in the consumer repo, never a bare `game/`/`dist/`); every path independently overridable. This is M5's output-folder answer (output = `paths.dist`). It layers on today's `projectRoot` anchor: `projectRoot` stays the consumer repo (cwd, `--project`-overridable); `paths.root` is the kit working subfolder under it. Read `src/kit/load-kit.mjs`, `src/build/game-folder.mjs`, `src/build/layout.mjs`, `src/tools/lib/router-kit.mjs` to see how paths resolve today and specify the exact change.
- SDK-neutral key surface to specify (type · default · doctor behavior): `paths.{root,game,dist,releases}`; `rom` + `romBuild` (M12); `icon` (M10/M4); placeholder-aware metadata `title/slug/version/author/contactEmail/itchUser/privacyPolicy/about` (M4); `credits.{kit,emulator,claude}` default true (M9); `electron.{appId,icon}`; `itch.screenshots[]` (M2); `verify.{romCheck.presses,titleFrame}` + nothing-after-Start-is-a-warning (M3); the existing `shell.*`/`features.*` with N4's dead switches dropped-or-warned and `features.touchControls` made real (TOUCH).
- Non-configurable fundamentals: the internal layout under a resolved path (move `dist`, don't rename `dist/web` vs `dist/electron`), the storage-key scheme, the inliner rules, scratch always to `$TMPDIR`.
- Kit ownership: the SDK ships generic defaults + validates the merged shape; the kit owns its schema extension (tier B) and supplies rung-5 console defaults (touch layout, neutral verify presses, theme, save-key prefix). Every kit-supplied piece is a kit-contract addition you enumerate.
- `init` is npx-only by default (D2): it writes `itch-io-kit.cfg` + the `./itch-io-kit/` skeleton + `.gitignore` + placeholder icon and does NOT edit `package.json`; it prints `npx <kit> <verb>`; a `--with-scripts` flag adds convenience npm scripts.
- Consumer CLI (D1): keep the per-console bins (`nes-itch`/`gb-itch`/`gg-itch`); the config verb is `npx nes-itch config get <key>`; document `npx <your-kit>` generically. Do not introduce a single `itch-io-kit` bin.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| Every Stage-A item has a concrete file touch-list | `findings/build-plan.md` §per-item | Each of M2–M10, M12, N4, N5, N8, TOUCH (core) and the stranger test names the real `src/` files/functions to change, cited by path (and line where it helps). |
| The layered config system is designed end to end | `findings/build-plan.md` §config-system | The `itch-io-kit.cfg` resolver (5-rung precedence, per-key deep merge, the two-sub-layer defaults), the `config` verb (get/set/where), the `build-config.json` migration, the `paths.root` default `./itch-io-kit/` change (with the exact edits to the path-resolution files cited), and the env-var scheme reconciled with `CONSOLE_KIT_PROJECT`/`--project` are all specified against the real source. |
| The config key surface is placed and fully specified | `findings/build-plan.md` §config-keys | Every key in the locked surface states SDK-default vs kit-schema-extension ownership, type, default, and `doctor` behavior. Each in-scope item (M2/M3/M4/M5/M9/M10/M12) is traced to its key(s). One coherent surface, not scattered. |
| init / sample / touch-controls behaviors are concrete | `findings/build-plan.md` §commands, §touch | `init` (M10, npx-only per D2): exact files it writes (`itch-io-kit.cfg` + `./itch-io-kit/` skeleton + `.gitignore` + placeholder icon), that it does NOT edit `package.json` by default, the `--with-scripts` flag, idempotency, `--dry-run`, never-run-on-install. `sample` (M8): the explicit command and its output folder. Touch controls (TOUCH): where in the shell they mount, how input reaches the adapter/pad, web-only (not Electron), and the on-page configurability. |
| Every kit-contract addition is enumerated | `findings/build-plan.md` §kit-contract | Every new or changed manifest field a Stage-B kit must supply (e.g. the save-key prefix for M6, the neutral-default hooks for M2/M3, the `init` starter templates + placeholder icon for M10, the touch button layout for TOUCH) is listed with the `docs/kit-contract.md` section it will update. |
| An ordered Stage-A build-phase map is proposed | `findings/build-plan.md` §phase-map | An ordered list of build phases, each a coherent, independently testable chunk, each with its acceptance triples (claim · artifact · check) and the task IDs it closes. Note dependencies between phases. |

## Task / method

1. Read the two source docs and the current core source (see Context). Build an accurate picture of how build-config, the game-config schema, the about screen, the README generator, `itch-scenes`, `rom check`, `itch verify`, `build all`, `release`, the Electron save test, and the CLI factory work **today** — cite what you read.
2. For each Stage-A item, write the touch-list: the files and functions that change, and the shape of the change. Keep it SDK-neutral; where it needs a kit to supply a fact, record it in §kit-contract instead of hardcoding.
3. Design the config system (see "Config system" above — the model is locked; design the implementation): the resolver, the `config` verb, the key surface with SDK-default vs kit-schema ownership per key, the `build-config.json` migration, and the `paths.root` default. Cite the real path-resolution source for the `paths.root`/`./itch-io-kit/` change. Flag only genuine open questions (env-var naming, file extension) rather than guessing.
4. Design `init`, `sample`, and touch controls concretely (see the DoD checks). For touch controls, read the single-file web-craft and ethos conventions and the shell code; propose a layout that is comfortable on a phone and configurable on the page, and say exactly how input is delivered to the emulator adapter without putting a console fact in the SDK.
5. Propose the ordered build-phase map. Group items into chunks that are each a clean build+test+verify round (aim for phases that take an hour or less of agent work — see the train-speed convention). Say which phases can run back-to-back and which depend on an earlier one.
6. Record open questions for the orchestrator/Jason in `findings/HANDOFF.md` (and flag them in the plan) rather than guessing — especially anything that would bake a console fact into the SDK or change the deferred/in-scope line.

## Tools & MCP

Bash (for `npx --no-install jbc doc <path>`, grep, sed-free reading via the Read tool), Read, Grep, Glob. No web, no Playwright, no build runs needed — this is a reading-and-design round. Do not modify any source file.

## Context — folders to read

Read-only unless it is inside your working folder.

**The ask:**
- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-15-feedback/itch-kit-feedback.md` — the full consumer feedback.
- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md` — the kit-side scope + the item→task map.

**This repo (`/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit`):**
- `CLAUDE.md` — the SDK rules (read fully; the console-neutrality rule governs every recommendation).
- `docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md` — the contract, the internals, the tree, the suites.
- `src/tools/README.md` — the CLI verb ledger.
- `src/` — `shell/` (page code; only `boot.mjs` touches the document), `kit/` (`define-kit.mjs` with `SDK_REQUIRED_KEYS`/`SCHEMA_EXPORTS`/`ROM_EXPORTS`, `load-kit.mjs`), `build/` (the Node libs: build-all, release, itch-scenes, layout, game-folder, scratch-root), `tools/` (the CLI factory + routers), `electron/`, `itch/`, `assets/`, and `src/tests/` (incl. the Fixture Pocket fake console and `src/tests/electron/electron.spec.mjs:58`).

**A kit, read-only, to see what Stage B will move (do not design Stage B, just understand the seam):**
- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/src/kit.mjs` (`SQUARES_SCENES`, `romCheck.presses`, `itch.titleFrame`) and its `NOTICE`.

**Jason's conventions (via `npx --no-install jbc doc <path>` from this repo root; `jbc` is not on PATH):**
- `conventions/project-structure/code-design.md` — before proposing any module boundary.
- `conventions/project-structure/repo-layout.md` — where new files/tools go.
- `conventions/project-structure/test-design.md` and `testing.md` — before proposing test phases (incl. the stranger test).
- `conventions/html-single-file/web-craft.md` and `conventions/html-single-file/ethos.md` — before designing touch controls UI.
- `conventions/build-and-ship/layout-and-artifact.md`, `itch-io.md`, `electron.md`, `privacy-and-about.md`, and `templates/build-config.json` — for M5/M4/M9/N5/M12 and the build-config shape.

## Deliverables

- `findings/build-plan.md` — the Stage-A build-plan meeting every DoD row. (Filename is deliberately not `report`/`summary`/`analysis`/`findings`-in-the-name; a `findings/` folder is fine.)
- `findings/HANDOFF.md` — where the plan stands, the key placement decisions, and the open-questions list for the orchestrator/Jason.

## Constraints

- Write ONLY inside your working folder (`01-design/`). Modify no source file anywhere — this round delivers a plan, not code.
- Stay console-neutral in every recommendation. A change that needs a console fact is a kit-contract addition, not an SDK edit.
- Do not design the deferred items (N1 theme colours, N2 finer chrome, N3 physical gamepad, N6 optional desktop tools) or any FUTURE item. If you spot that an in-scope item forces a deferred one, flag it.
- No git, no `rm`. Scratch goes under your `tmp/` subfolder; nothing large on the share.
- Markdown: continuous unwrapped paragraph lines (no manual line wrapping).
- Do not present an unchecked assumption as fact — mark anything unverified and name the command that would settle it.

## Time budget

Up to 2 hours. If a design question is genuinely blocking and you cannot resolve it from the source, record it as an open question and keep going on the rest rather than stalling.

## When done

Write `findings/HANDOFF.md` and return a short report: the proposed phase map (one line per phase), the config-key placement decisions in brief, and the open questions that need the orchestrator or Jason. Keep it terse — the detail lives in `build-plan.md`.
