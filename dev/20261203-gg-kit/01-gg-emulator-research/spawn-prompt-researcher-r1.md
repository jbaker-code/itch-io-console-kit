You are a RESEARCHER subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-gg-kit/01-gg-emulator-research" role="researcher" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-gg-kit/01-gg-emulator-research`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-gg-kit/01-gg-emulator-research/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-researcher.md` — your posture / definition of done — do NOT build; deliver knowledge. Read the plan below for the questions to answer, not as work to execute.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Research which emulator a new Game Gear kit (`../itch-io-game-gear-kit`, built on this SDK) should wrap, for the homebrew ROMs `../../squares-workspace/squares-game-gear/dist/100-squares.gg` and `square-lab.gg`. Licences verified from the actual source files, each candidate judged against the SDK's adapter interface, the top two probed headless in Node against both ROMs in Game Gear mode, and the single-file inlining question answered. `plan.md` has the scope, the Definition of Done and the method; the Game Boy research (`dev/20261202-sdk-extract-gb-kit/04-gb-emulator-research/`) is the model for the survey's shape. The licence tier matters most: a permissive core lets the train continue, copyleft-only stops it for Jason, so quote the evidence exactly.

Write boundary: your notes, survey and probe scripts in the working folder; your scratch (installs, downloads, ROM copies) under `$TMPDIR/itch-io-console-kit/gg-research/`, not in any project folder (the project folders are a VirtioFS share and give EIO under load). Every other project, including the SDK, the kits and `../../squares-workspace/`, is read-only.

Jason's conventions, which you do not inherit (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md` before writing probe scripts, and `npx --no-install jbc doc jason-voice/jason-voice-instructions.md` for the survey's prose (scan it against `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md`). Also read the SDK's `CLAUDE.md` in full.

Hard rules: no `git` (fetch source with `curl` or `npm pack`); no `rm` of project files; Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before any large download or toolchain install and stop if under 3 GB free; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/researcher-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = your findings written to `findings/` (knowledge, NOT a built artifact), plus `findings/HANDOFF.md`. Return a one-paragraph summary: what you found, the evidence behind it, the `findings/` path, and any caveat.

(Model for this spawn: opus — set it on the Agent call.)
