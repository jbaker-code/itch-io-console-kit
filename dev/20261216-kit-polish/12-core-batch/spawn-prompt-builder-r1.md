You are a BUILDER subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/12-core-batch" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/12-core-batch`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/12-core-batch/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

You are the BUILDER for the batched core-fix round in `@jbaker-code/itch-io-console-kit` (the console-neutral SDK). The three Stage-B kits accumulated SDK gaps; implement the single consolidated fix. Console-neutral — no NES/GB/GG facts in `src/` outside `src/tests/`. Do NOT touch the three kits, and do NOT git/push (Jason reviews + re-pushes). This phase stops at "ready for Jason's review + re-push".

WRITE BOUNDARY — this overrides the generic "write ONLY inside the working folder" line below. Your real write boundary is the `itch-io-console-kit` core repo (`src/`, `CHANGELOG.md`, config) AND this phase working folder. OFF-LIMITS: the NES, Game Boy and Game Gear kits (they adapt in a separate later round); git.

READ ORDER — load-bearing. After `charter-builder.md` and `plan.md`, read the planner's `findings/HANDOFF.md` (your item-by-item build spec with the exact mechanism per gap) and `findings/risk-map.md` (the blast radius + the risks to watch). The first core-patch round `dev/20261216-kit-polish/11-sdk-gaps/findings/` is the pattern.

BUILD ORDER (planner's; each gap ships WITH a test):
1. **Inliner comment-strip (GAP-8/12/12b):** add `stripJsComments` in `src/build/inline.mjs`, run on the folded module body AFTER the import/export edits (so error line numbers stay real), walking ONLY token-gaps (never strings/templates/regex — a whole-text whitespace collapse would corrupt multi-line template literals, do NOT do that), KEEPING `/*!`, `@license`, `@preserve`, and the `// ── module` markers (`inline.test.mjs:46` counts them). Add a token-equality check after the strip that throws if any code changed. Test: a built fixture single file + zip `index.html` carry none of `one-hundred-squares`/`<contact-email>`/`<itch-user>`/bare `<placeholder>` and no stray docblock.
2. **`rom check` one pass in `rom-router.mjs` (GAP-14 + GAP-10 + GAP-13a):** GAP-14 — new `defaultPresses` derives the schedule from the adapter's buttons + `pad.readmeOrder` (`start` + first readmeOrder name that is NOT a direction or `start`); KEEP `DEFAULT_PRESSES` exported (the NES kit's test imports it). GAP-10 — read the `--game` folder's legacy `verify.romCheck.presses`; with both the game folder's `build-config.json` and a project `itch-io-kit.cfg` present, THROW the both-files error (consistent with the other verbs — Q3 default). GAP-13a — `rom check` PNGs under `scratchDir`.
3. **GAP-9:** the Electron spec never passes `paths` to `resolveGameFolder`; add a shared `layeredPaths` helper in `router-kit.mjs` so `electron test` honours a rung-3 `paths.game` (no `--game` needed). Test covers it.
4. **GAP-11:** a CSS wrap at ≤520px that puts the Select/Start centre row on its own line (the fixture has no centre-button group, so add a new browser test with a SYNTHETIC pad measuring every button fits at 390 and 360px).
5. **GAP-13b + string drift:** move the `build all` log under scratch (read the log path from `build all`'s own output, don't pick the newest folder — the stranger step-5 test could otherwise grab another run's log); reword the config-guide + error + help strings to say `itch-io-kit.cfg` first (`build-config.json` only as legacy for `--game`); add a "resolves to" line to `config where paths.*` while LEAVING the raw value intact (`kit-config.test.mjs:67` pins it); fix the CHANGELOG to 34 doctor checks.
   (Leave the single-file byte-count re-measure in `docs/technical.md:260/267` and the CHANGELOG entry prose to the documentarian, but you may note the new `build single` byte count in your HANDOFF.)

Keep the core suites green as you go (`npm test` was 635/635, browser 50, electron 7+3, stranger 11/11 at baseline). The three kits WILL go red against this change (their stranger allow-lists pin a hit count that drops to zero, their committed single files + `config-guide.md` go stale) — that is EXPECTED and handled by the separate adaptation round; do NOT touch the kits and do NOT let their state pull you into a workaround. Leave extra tests/mutation proofs to the test-writer and the CHANGELOG/doc prose + byte re-measure to the documentarian; your HANDOFF briefs them.

Constraints: write per the WRITE BOUNDARY above (NOT "only inside the working folder"); console-neutral; zero runtime deps; NO git (leave edits uncommitted for Jason); NO rm (trash → `tmp/safe-to-delete/`); build/test scratch under `$TMPDIR/itch-io-console-kit/...` via `scratchDir`/`scratchRoot`, NOT the project `tmp/` (phase `tmp/builder-r1/` only for tiny notes); run `df -h /System/Volumes/Data` before heavy builds (stranger + electron) and stop + report under 3 GB free; web testing is Playwright; never name a file report/summary/analysis/findings — use `verdict.md`/`notes-<topic>.md`/`HANDOFF.md`.

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
