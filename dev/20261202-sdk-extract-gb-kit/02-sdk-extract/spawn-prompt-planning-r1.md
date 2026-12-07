You are a PLANNING subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/02-sdk-extract" role="planning" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/02-sdk-extract`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/02-sdk-extract/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-planning.md` — your posture / definition of done — do NOT build; deliver a plan proposal + risk map. Read the plan below for scope, not as work to execute.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the planner for this phase (step 1 of the plan Task / method). Read the design docs and the real NES-kit code in `<project root>/tmp/nes-kit-copy/src`, then write `findings/build-plan.md`: the concrete, ordered build plan the builder, test-writer and documentarian will follow to extract the console-agnostic SDK into this repo. Decide every open design point the plan lists (fixture console, how kit-owned files are found from `node_modules`, async adapter factory, embedding non-module assets) and give exact signatures and a full rename table. Write only inside the working folder. Build nothing. Never run git or `rm`. Never name a file `findings.md` or `results.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/planning-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = a plan proposal + risk map written to `findings/` (NOT a built artifact, NOT passing checks), plus `findings/HANDOFF.md`. Return a one-paragraph summary: the plan you propose, the key risks / open questions, the `findings/` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
