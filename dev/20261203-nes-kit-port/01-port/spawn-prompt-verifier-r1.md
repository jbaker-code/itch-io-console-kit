You are a VERIFIER subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-nes-kit-port/01-port" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-nes-kit-port/01-port`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-nes-kit-port/01-port/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

Task for this round:
Verify the port of the rewired NES kit copy (`tmp/nes-kit-copy`) into the real NES kit (`../itch-io-nes-kit`, absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-nes-kit`). The builder's notes are in `findings/` (`HANDOFF.md`, `port-diff.md`, `inventory.md`); read them, but check every Definition-of-Done row in `plan.md` yourself by running it: the diff against the copy, the moved-aside files, the builds and the same-game checks (ROM byte-identical, frame hash against a build of the copy), the unit, browser and Electron suites (all four zips present; run the Electron suite yourself), the scratch paths (grep `src`, `scripts`, `bin`, and look at `$TMPDIR` after your runs), the docs (links, the README "Try it" commands as written). Look in particular for files the copy dropped that are still in the kit, kit-specific behaviour the copy lost, and stale `console-kit/` scratch paths.

Write boundary: your verdict and notes in the working folder; your scratch in `$TMPDIR/itch-io-console-kit/verifier-r1/`. Running the kit's builds and suites writes to its `dist/` and scratch: that is expected. Do not edit any source, test or doc in the kit, the copy or the SDK.

Jason's conventions, which you do not inherit, so read these before designing, writing or judging (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `npx --no-install jbc doc conventions/project-structure/test-design.md`, `npx --no-install jbc doc conventions/project-structure/testing.md`, `npx --no-install jbc doc conventions/project-structure/repo-layout.md`, `npx --no-install jbc doc conventions/build-and-ship/electron.md`, `npx --no-install jbc doc conventions/build-and-ship/itch-io.md`. For docs: `npx --no-install jbc doc jason-voice/jason-voice-instructions.md`, scanned against `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md`. Also read the SDK's `CLAUDE.md` and the NES kit's `CLAUDE.md` (`../itch-io-nes-kit/CLAUDE.md`) in full: their rules and Preferences bind you inside each project.

Hard rules: no `git`; no `rm` of project files (move them to that project's `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before each browser run, each Electron build and each Electron run, and stop if under 3 GB free; never run two Playwright suites at once; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/verifier-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your verdict to `findings/verifier-r1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: opus — set it on the Agent call.)
