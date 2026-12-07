You are a PLANNING subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-gg-kit/02-gg-kit-build" role="planning" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-gg-kit/02-gg-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-gg-kit/02-gg-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-planning.md` — your posture / definition of done — do NOT build; deliver a plan proposal + risk map. Read the plan below for scope, not as work to execute.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the planner for phase 02 of the Game Gear kit epic: do step 1 of `plan.md`'s "Task / method". The kit at `../itch-io-game-gear-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-game-gear-kit`) is empty; the emulator is decided (mohrt/mastersystem at f283b3c, MIT, decision d4 in `../00-epic-plan/decisions.md`). Write `findings/build-plan.md` (file list, adapter design mapped member by member to mastersystem's API, `rom.mjs` header rules, theme and pad, vendor script, test list, expected SDK changes) and `findings/decisions.md` (each decision the owner should review: display aspect with evidence, button key names, scope of battery saves / Master System ROMs / Gear-to-Gear link, repo URL guess, and anything else; one entry each with what and why). Settle cheap questions by experiment in scratch (for example fold the phase 01 bundle into a page and run it in Chromium through the SDK's `startCrossOrigin` helper, which phase 01 left unverified). Anything only the owner can answer goes in `findings/questions.md` with your recommended default, and the plan proceeds on that default. Append a "planner" section to `findings/HANDOFF.md`.

Write boundary: this phase folder only; experiments in `$TMPDIR/itch-io-console-kit/gg-planner/`. Do not write the kit or the SDK yet: the builder does.

Jason's conventions, which you do not inherit (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `.../test-design.md`, `.../testing.md`, `.../repo-layout.md`, `conventions/build-and-ship/README.md`, `conventions/build-and-ship/itch-io.md`, `conventions/build-and-ship/electron.md`. Also read the SDK's `CLAUDE.md` and the Game Boy kit's `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` of project files; Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before heavy runs and stop if under 3 GB free; never run two Playwright suites at once; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/planning-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = a plan proposal + risk map written to `findings/` (NOT a built artifact, NOT passing checks), plus `findings/HANDOFF.md`. Return a one-paragraph summary: the plan you propose, the key risks / open questions, the `findings/` path, and any caveat.

(Model for this spawn: opus — set it on the Agent call.)
