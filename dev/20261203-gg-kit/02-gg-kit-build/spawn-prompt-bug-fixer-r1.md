You are a BUG-FIXER subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-gg-kit/02-gg-kit-build" role="bug-fixer" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-gg-kit/02-gg-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-gg-kit/02-gg-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. The verifier's verdict: `findings/verifier-r1-verdict.md` — the findings you fix are EXACTLY these; every one, and nothing beyond them.
2. Your charter: `charter-bug-fixer.md` — your posture / definition of done — fix exactly the verdict's findings, every one and nothing beyond them.
3. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
4. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Fix the verifier r1 concerns the orchestrator assigned to this round, and only those: read "Rulings on verifier r1" at the end of `plan.md` and the matching concerns C1, C2, C4 and C9 in `findings/verifier-r1-verdict.md` (its evidence is in `findings/verifier-r1-evidence/`). All of them are in the Game Gear kit at `../itch-io-game-gear-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-game-gear-kit`): docs that say something untrue, Game Boy leftovers, small labels and messages, and a README note. Check each claim against the running kit before you change the words (for example, look at the lab's first picture yourself). Do not touch C3, C5, C6, C7 or C8; they are filed for later. If a C9 item needs an SDK change to fix, do not make it: write it in `findings/questions.md`. Keep `cli.test.mjs`'s README rules true (no lowercase word after `gg-itch` in prose). Afterwards run kit `npm test` and `npm run test:browser` and the link check (`dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/check-links.mjs` over the kit's `README.md`, `CLAUDE.md` and `docs/*.md`), and append a "bug-fixer r1" section to `findings/HANDOFF.md` listing each concern, what changed, and the evidence.

Write boundary for this round, which widens the generic line below: the kit's docs, `README.md`, `CLAUDE.md`, `example/` text files, test fixtures, test helper names, and the kit source lines that print the C9 labels and messages; this phase folder. The SDK and the other kits are read-only. Scratch under `$TMPDIR/itch-io-console-kit/bug-fixer-r1/`.

Jason's conventions, which you do not inherit (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc jason-voice/jason-voice-instructions.md`, checked against `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md`, for any prose you write; `npx --no-install jbc doc conventions/project-structure/code-design.md` for any code line. Read the kit's `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` of project files (move them to the kit's `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before the browser suite and stop if under 3 GB free; never run two Playwright suites at once; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/bug-fixer-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the targeted fixes on the real artifact + re-run evidence that each verdict finding is closed, on disk, plus `findings/HANDOFF.md`. Touch nothing beyond the verdict's findings. `findings/HANDOFF.md` already holds the prior agents' content: ADD your own section headed `## Bug-fixer r<N>` at the END of it and leave everything above untouched - never overwrite or rewrite the existing HANDOFF (if none exists yet, create it). Return a one-paragraph summary: each finding and how you closed it, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
