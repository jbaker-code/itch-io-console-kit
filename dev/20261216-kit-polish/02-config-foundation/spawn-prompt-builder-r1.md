You are a BUILDER subagent — 02-config-foundation, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/02-config-foundation" role="builder" -->

Working folder (write your notes/scratch ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/02-config-foundation`

You ALSO edit product source under `src/` for this phase (you are a builder, not a researcher) — that is expected; the write boundary below says exactly what is in scope.

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/02-config-foundation/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the Definition of Done, the method, the reading list, and the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` (§config-system, §config-keys, §phase-map Phase 02, §risks R1, §collisions C3) and the locked decisions `../00-epic-plan/decisions.md` (D3, D5). This is phase 02; the only prior phase HANDOFF is `../01-design/findings/HANDOFF.md`.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Implement Phase 02 — the keystone — exactly as `build-plan.md` §config-system specifies: build the pure, zero-dep resolver `src/build/kit-config.mjs` (`deepMerge`, `resolveRawConfig` for the 5 rungs with per-key deep merge, `resolvePaths`, `getResolved`, `whereResolves`, `setLayer`) + `src/build/kit-config-defaults.json`; add an SDK base schema/defaults for the NEW neutral keys ONLY (minimal cut per D5-Q1 — do NOT relocate the existing kit-owned keys); thread the resolved config + `paths` through `routerKit()` into `game-folder.mjs`, `names.mjs`, `build-all.mjs`, `release.mjs`, `doctor.mjs` so outputs land under `paths.dist` (default `./itch-io-kit/dist/`); refactor `config.mjs` `loadConfig` to take the resolved raw; add the legacy `build-config.json` read (same rung, error if both) + a `config-legacy-file` doctor warning; add the `ITCH_IO_KIT_*` per-key env layer (leaving `CONSOLE_KIT_PROJECT`/`CONSOLE_KIT_ROOT` untouched); extend `config-router.mjs` with the resolver-backed `get`/`set`/new `where`. Write `src/tests/unit/kit-config.test.mjs` on the Fixture Pocket kit covering every Definition-of-Done row, and run the existing suites + a fixture build to prove no regression. The file is `itch-io-kit.cfg` (JSON, strip `_comment`/`$comment`). This is Phase 02 ONLY: add the later phases' keys to the schema/defaults, but implement NONE of their behavior (no credits gating, no placeholder-omission, no screenshot reading) — the only behavioral change is routing outputs under `paths.dist`. Follow the build-plan; if reality forces a deviation, make it and record it with its justification in `findings/HANDOFF.md`.

Write boundary: product source you may edit for this phase — `src/build/kit-config.mjs` (new), `src/build/kit-config-defaults.json` (new), the new SDK base-schema/defaults module, `src/build/config.mjs`, `src/build/game-folder.mjs`, `src/build/names.mjs`, `src/build/build-all.mjs`, `src/build/release.mjs`, `src/build/doctor.mjs`, `src/tools/lib/router-kit.mjs`, `src/tools/config/config-router.mjs`, `src/kit/define-kit.mjs` (only if the new keys need declaring), `src/tests/unit/kit-config.test.mjs` (new), and the Phase-02 sections of `docs/source-layout.md` + `docs/kit-contract.md`. Do NOT touch the shell screens, notices behavior, itch-scenes, the electron app, or any kit repo — those are later phases or Stage B. Your notes/HANDOFF go in your working folder; scratch (builds, temp projects) under `$TMPDIR/itch-io-console-kit/kit-polish-02/`, never on the project share.

Jason's conventions, which you do not inherit (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md` before writing modules (pure factories, DI, no side effects at import), and `test-design.md` + `testing.md` before writing the test. Read the SDK's `CLAUDE.md` in full (console-neutrality + keep-docs-current).

Hard rules: no `git`; no `rm` of project files (trash → `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before any heavy build and stop if under 3 GB free; keep scratch under `$TMPDIR`, minimal (the share gives EIO under load); do not spawn subagents; do not present an unchecked claim as verified — run the check or mark it (unverified) with the command that settles it.

Constraints: Phase 02 ONLY (foundation + paths threading + migration + verb; no later-phase behavior); console-neutral (no emulator/console facts in `src/` outside `src/tests/`); minimal schema cut (do not relocate existing kit keys); keep the legacy-read layer so the three kits still build; `NOTICE.console-kit.txt` must still ship; never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = the built + tested Phase-02 code and `src/tests/unit/kit-config.test.mjs`, with the existing suites still green. Write `findings/HANDOFF.md` and return a terse report: files added/changed, the four Definition-of-Done checks each with the command output that proves pass/fail, any deviations from the build-plan with justification, and the resolver API + `paths` seam the later phases inherit.

(Model for this spawn: sonnet — set it on the Agent call.)
