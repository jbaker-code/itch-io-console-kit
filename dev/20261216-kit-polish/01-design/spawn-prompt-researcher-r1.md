You are a RESEARCHER subagent — 01-design, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/01-design" role="researcher" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/01-design`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/01-design/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-researcher.md` — your posture / definition of done — do NOT build; deliver a plan/knowledge. Read the plan below as the questions to answer and the design to produce, not as work to execute in code.
2. Your plan: `plan.md` — the task, the Definition of Done, the method, the full reading list under "Context — folders to read", and the constraints.
3. The curated context the plan's "Context" section names, plus the epic summary `../00-epic-plan/epic-plan.md`. This is phase 01, so there are no prior phase `findings/HANDOFF.md`s.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Produce the Stage-A build-plan for the `kit-polish` epic: the design the later build rounds implement without re-deciding anything. Stage A is this repo (`itch-io-console-kit`, the console-agnostic SDK). The hard rule (`CLAUDE.md`): no emulator and no console facts in `src/` outside `src/tests/` — every recommendation stays console-neutral, and anything that needs a console fact becomes a kit-contract addition you enumerate, never an SDK edit. The in-scope Stage-A items (core parts): M2, M3, M4, M5, M6, M7, M8, M9, M10, M12, N4, N5, N8, TOUCH (on-screen touch controls in the web shell, web-only), and the automated "stranger" test. FOUNDATIONAL: Jason locked a layered config system on 2026-12-16 — a single `itch-io-kit.cfg` resolved through a 5-rung precedence stack (per-key deep merge) by a shared resolver, exposed via a `config` verb, with `paths.root` defaulting to `./itch-io-kit/` so the consumer gets one folder, not a bare `game/`/`dist/`. It subsumes today's `build-config.json` and is the foundation M2/M3/M4/M5/M9/M10/M12 resolve through. The model is LOCKED (do not re-decide it) — you design its implementation. The full model is in `plan.md` under "Config system (locked design input)" and recorded in `../00-epic-plan/decisions.md` (D1/D2/D3). `plan.md` also has the full Definition of Done, the per-item method, and every file to read; the feedback doc and the scope-and-tasks doc it names are the source of the asks. Deliver: the config-system implementation design (resolver, verb, key surface with SDK-default vs kit-schema ownership per key, the `build-config.json` migration, the `paths.root` change cited against real source), a per-item file touch-list citing real `src/` paths, concrete behavior specs for `init` (npx-only)/`sample`/touch-controls, an enumerated list of kit-contract additions, and an ordered Stage-A build-phase map with per-phase acceptance triples. Flag anything that would bake a console fact into the SDK, or move the deferred/in-scope line, as an open question rather than guessing.

Write boundary: your plan, notes and any scratch scripts in the working folder (`dev/20261216-kit-polish/01-design/`); scratch under `$TMPDIR/itch-io-console-kit/kit-polish-design/` if you need any, not in any project folder (the project folders are a VirtioFS share and give EIO under load). Every source file — this SDK's `src/`, the kits, everything else — is READ-ONLY this round; you modify nothing but your own working folder.

Jason's conventions, which you do not inherit (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md` and `repo-layout.md` before proposing module boundaries or new file locations; `test-design.md` and `testing.md` before proposing the test phases (including the stranger test); `conventions/html-single-file/web-craft.md` and `ethos.md` before designing touch controls; `conventions/build-and-ship/layout-and-artifact.md`, `itch-io.md`, `electron.md`, `privacy-and-about.md` and `templates/build-config.json` for M5/M4/M9/N5/M12 and the build-config shape. Also read the SDK's `CLAUDE.md` in full, and `docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`.

Hard rules: no `git`; no `rm` of project files (trash → `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; do not present an unchecked assumption as fact — mark it unverified and name the command that would settle it; do not spawn subagents; do not modify any source file (this round is a plan, not a build).

Constraints: write ONLY inside the working folder above; this is a reading-and-design round — no build runs, no Playwright, no web needed; never name a file report/summary/analysis/findings (server-side blocked) — the deliverable is `findings/build-plan.md` and a `findings/` folder is fine.

Return-shape: your deliverable = `findings/build-plan.md` (the Stage-A build-plan meeting every row of the plan's Definition of Done), plus `findings/HANDOFF.md`. Return a short report: the proposed phase map (one line per phase), the config-key placement decisions in brief, and the open questions needing the orchestrator or Jason. Keep it terse — the detail lives in `build-plan.md`.

(Model for this spawn: opus — set it on the Agent call.)
