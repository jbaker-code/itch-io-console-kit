You are a BUILDER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-scratch-under-project-tmpdir/02-kits-scratch" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-scratch-under-project-tmpdir/02-kits-scratch`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-scratch-under-project-tmpdir/02-kits-scratch/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Bring the Game Boy kit under the scratch rule (punchlist #3.6, GB half): route every scratch path in `../itch-io-gb-kit` (tests, scripts, Playwright configs) through the SDK's `scratchRoot` / `scratchDir` (`@codercowboy/console-kit/build/scratch-root.mjs`), so its scratch lands under `<tmpdir>/itch-io-gb-kit/`. The NES kit is out of scope (a separate train ports it). And fix the SDK leak (#3.7): `src/tests/unit/itch-own-playwright.test.mjs` never removes its `own-playwright-<pid>` output folder. `plan.md` has the method, the Definition of Done and the write boundary. Phase 01 of this epic did the same move in the SDK; its `findings/HANDOFF.md` and `inventory.md` show the pattern.

Write boundary for this round, which widens the generic line below: the deliverable is a change to the GB kit and to one SDK test, so you may edit, outside `node_modules/`: everything in `../itch-io-gb-kit` (the path from the project root; absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit`), the SDK file `src/tests/unit/itch-own-playwright.test.mjs`, and SDK docs that describe that test. Do not touch `../itch-io-nes-kit`, `tmp/nes-kit-copy` or any other SDK source. Your notes (`findings/inventory.md`, `findings/HANDOFF.md`, `findings/questions.md`) go in the working folder. Your own scratch goes in `$TMPDIR/itch-io-console-kit/builder-r1/`, not in a project's `tmp/` (the project folders are a VirtioFS share and give EIO under load).

Jason's conventions, which you do not inherit, so read these before designing or writing (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `npx --no-install jbc doc conventions/project-structure/test-design.md`, `npx --no-install jbc doc conventions/project-structure/testing.md`, `npx --no-install jbc doc conventions/project-structure/repo-layout.md`. For the doc edits: `npx --no-install jbc doc jason-voice/jason-voice-instructions.md` and scan your prose against `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md`. Also read the SDK's `CLAUDE.md` and the GB kit's `CLAUDE.md` in full: their rules and Preferences bind you inside each project.

Hard rules: no `git`; no `rm` of project files (move them to that project's `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before each browser suite and stop if under 3 GB free; do not run any Electron suite; never run two Playwright suites at once; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/builder-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
