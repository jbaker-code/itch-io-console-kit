You are a BUILDER subagent of the kit-polish core-patch (SDK gaps).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/11-sdk-gaps" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/11-sdk-gaps`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/11-sdk-gaps/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the BUILDER of a CORE-PATCH round in `itch-io-console-kit` (the console-neutral SDK). The planner has ALREADY written the exact build spec: read `findings/HANDOFF.md` in your working folder FIRST — it names every edit site (with line numbers), the fallback behaviour, and the per-item test. Execute it; it is authoritative. Do the items in the planner's build order and run `npm test` after each of items 1–4.

SCOPE OVERRIDE (important): although your working folder for findings/scratch is the phase dir above, your DELIVERABLE TREE is the console-kit repo source — you MAY edit `src/`, `docs/`, `CHANGELOG.md`, `README.md`, and `package.json` at the repo root. Do NOT touch the NES / Game Boy / Game Gear kits, and do NOT edit anything under `node_modules/`. Keep `findings/HANDOFF.md` + scratch inside the phase folder.

The seven items (full detail in HANDOFF.md):
1. GAP-6 — `define-kit.mjs` romCheck guard: also accept `presses: null`. Message `presses?: string | null`.
2. GAP-2 (M9/#1009) — optional `texts.licenceSentenceKit({harnessVersion})` + `licenceSentenceEmulator({emulatorLabel})`. ORCHESTRATOR DECISION (adopt it): `texts.licenceSentence` is required ONLY when the split pair is absent; if one half is given without the other, error. Render split in `notices.mjs:164-169`, each half gated by its own credit flag; fall back to today's combined behaviour when the pair is absent. Do NOT edit the fixture kit's `licenceSentence` — add the split pair as a test-side spread override so the fallback path stays proven.
3. GAP-3 — add `pad.touch` / `init` / `init.icon`-file-exists checks to `verifyKit` ONLY (never `defineKit`, so existing kits don't fail at load). Each check runs only when the field is present.
4. GAP-7 — `electron test` gains `--sample` (mutually exclusive with `--game`, else usage error); the spec defaults to `paths.game`, using `example/` only under `--sample` or the SDK's own fixture run. This is a BREAKING change for kits that leaned on the `example/` default — it goes in the CHANGELOG "Breaking" list. Extract the default-selection to a pure, unit-testable function (the Electron spec itself can't be unit-tested).
5. GAP-4 — add `strangerEnv({ kitDir, command, filesList, projectRoot })` to `src/tests/stranger/lib/stranger-env.mjs`; keep the existing fixture exports as thin wrappers; refactor the SDK's fixture-kit stranger test onto it; confirm 11/11. (Check `df -h /System/Volumes/Data` > 3 GB before the stranger suite; it's ~480 MB / ~66 s.)
6. CHANGELOG — add `"CHANGELOG.md"` to `package.json` `files` (confirm with `npm pack --dry-run`); rewrite the intro + §14/README to "kits track `main` HEAD, NO tag" (M7 reinterpreted — Jason's call); keep the Stage-A entry (dated heading, no `v` tag) and add a dated "Core patch for the first kit (2026-12-17)" entry, newest first.
7. GAP-1 is DEFERRED (not built) — leave a one-line note that the documentarian will record; document `--game <dir>` as legacy-`build-config.json`-only where `--game` is described. Do NOT attempt the config-rung change.

Write inline tests for items 1–5 where trivial; the test-writer fills the full matrix next, so note in HANDOFF.md which assertions you added vs left. Everything is console-neutral — no NES/GB/GG words in `src/` outside `src/tests/`. Keep every suite green; record exact `npm test` / `npm run test:*` commands + results in `findings/HANDOFF.md` (never invent counts). Per CLAUDE.md, keep docs in step with behaviour as you change it (the documentarian does the deep doc pass, but don't leave a doc actively contradicting your code).

Constraints: deliverable tree = the console-kit repo (src/, docs/, CHANGELOG.md, README.md, package.json) as granted above; findings + scratch stay in the phase working folder; no git, no rm (trash → `tmp/safe-to-delete/`); scratch → `tmp/builder-r1/` or `$TMPDIR/itch-io-console-kit/...`; zero runtime deps; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
