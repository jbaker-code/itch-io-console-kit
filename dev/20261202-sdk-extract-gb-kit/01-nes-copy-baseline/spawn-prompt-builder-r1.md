You are a BUILDER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Make a runnable copy of the NES kit (`../itch-io-nes-kit`, strictly read-only) at `<project root>/tmp/nes-kit-copy`, get it installing, building and passing its own unit, browser and Electron suites, and record the baseline (suite counts, build-output hashes) that a later phase will compare against. The plan has the steps and the Definition of Done. Write-boundary exception for this round: besides the working folder you also own `<project root>/tmp/nes-kit-copy/` (the copy is the deliverable), and you may use `os.tmpdir()` for scratch and `<project root>/tmp/safe-to-delete/` for anything you would otherwise delete. npm dependencies inside the copy are expected (the "zero external deps" line below applies to the scripts you write in `tools/`). Never run git or `rm`. Never name a file `findings.md` or `results.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/builder-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
