You are a BUILDER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Move every scratch path this project's scripts, tools, build libraries and tests create so it lives under the project-named folder in the OS temp dir (`<os tmpdir>/itch-io-console-kit/` for this project) instead of directly in the temp dir or under `<tmpdir>/console-kit/`. `plan.md` has the method, the one design decision already made (a single `scratchRoot(projectRoot)` helper that derives the folder name from the project root's folder name) and the Definition of Done.

Write boundary for this round, which widens the generic line below: the deliverable is a change to the project itself, so you may edit `src/`, `docs/`, `CLAUDE.md`, `README.md`, `package.json` scripts and `src/tools/README.md` in the project root. Your notes (`findings/inventory.md`, `findings/HANDOFF.md`, `findings/questions.md`) go in the working folder. Nothing outside this project. Your own scratch goes in `$TMPDIR/itch-io-console-kit/builder-r1/`, not in the project's `tmp/` (the project folder is a VirtioFS share and gives EIO under load).

Jason's conventions, which you do not inherit, so read these before designing or writing (run from the project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `npx --no-install jbc doc conventions/project-structure/test-design.md`, `npx --no-install jbc doc conventions/project-structure/testing.md`, `npx --no-install jbc doc conventions/project-structure/repo-layout.md`. For the doc edits: `npx --no-install jbc doc jason-voice/jason-voice-instructions.md` and scan your prose against `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md`. Also read the project's `CLAUDE.md` in full: its SDK rules (neutral names, no console facts in `src/`, two roots) and its Preferences bind you.

Hard rules: no `git`; no `rm` of project files (move them to `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before the browser suite and stop if under 3 GB free; do not run the Electron suite; never run two Playwright suites at once; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/builder-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
