You are a DOCUMENTARIAN subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/02-sdk-extract" role="documentarian" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/02-sdk-extract`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/02-sdk-extract/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-documentarian.md` — your posture / definition of done — deliver the DOCS; every claim you write is one you ran and watched come true against the real artifact.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the documentarian for this phase (step 4 of the plan Task / method). The builder has landed the SDK package `@codercowboy/console-kit` in `<project root>/src`; read `findings/HANDOFF.md` (planner and builder sections), `findings/build-plan.md` (section 11 lists your documents; section 2 is the source for the kit contract), `findings/deviations.md` and `findings/carve-ledger.md`, then the code itself, which wins wherever it disagrees with the plan. Write `README.md`, `CLAUDE.md`, `docs/kit-contract.md`, `docs/source-layout.md`, `docs/technical.md` and `docs/testing.md` at the project root. The readers are the people and agents who will next build a console kit on this package (a NES kit being rewired onto it, then a Game Boy kit using a WebAssembly emulator), so `docs/kit-contract.md` must give the exact shape of everything a kit supplies, including the optional manifest fields the builder added and the script/binary asset embedding. Before writing, read the documentation standards (`npx --no-install jbc doc conventions/project-structure/documentation-standards/README.md` and the per-doc specs beside it) and the voice guide (`npx --no-install jbc doc jason-voice/jason-voice-instructions.md`), run from the project root. A test-writer is working in `src/tests/` at the same time: do not edit anything under `src/`, expect the browser and Electron suites to be in motion, and in `docs/testing.md` document only test commands you have run yourself, marking any suite you could not run green as such. Write-boundary exception for this round: besides the working folder you own `<project root>/README.md`, `CLAUDE.md` and `docs/`. Write your handoff notes to `findings/HANDOFF-documentarian.md` (not the shared `HANDOFF.md`, which the test-writer is editing). No hard line wraps inside Markdown paragraphs. Scratch in `os.tmpdir()`. Never run git or `rm`. Never name a file `findings.md` or `results.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/documentarian-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the documentation on disk, every claim verified against the running artifact, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the doc you wrote, the exact commands you ran to verify its claims + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
