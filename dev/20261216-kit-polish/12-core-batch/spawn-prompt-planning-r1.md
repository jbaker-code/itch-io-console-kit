You are a PLANNING subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/12-core-batch" role="planning" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/12-core-batch`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/12-core-batch/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-planning.md` — your posture / definition of done — do NOT build; deliver a plan proposal + risk map. Read the plan below for scope, not as work to execute.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:

You are the PLANNER for the batched core-fix round in `@jbaker-code/itch-io-console-kit` (the console-neutral SDK). The three Stage-B kits (NES, Game Boy, Game Gear) are done and verified; they accumulated a set of SDK gaps you now plan the single consolidated fix for. Produce the build spec the builder will follow — do NOT write code. Deliver an item-by-item breakdown in `findings/HANDOFF.md`, a `findings/risk-map.md` (the blast radius is the headline), and the build order.

THE GAP LIST is in `plan.md`'s DoD table and `00-epic-plan/pretask-12.md`, with authoritative per-gap root causes + asks in the three kits' notes (paths in plan.md's Context): GAP-8/12/12b (core docblock comments leak into every built page/asar — ROOT CAUSE: the single-file inliner keeps JS comments), GAP-9 (electron spec ignores the layered cfg's `paths.game`), GAP-10 (`rom check` ignores a `--game` folder's legacy `verify.romCheck.presses`), GAP-11 (touch pad overhang at 390px portrait — reproduces on NES/GB, not GG), GAP-13 (`rom check`/`build all` write scratch under the project `tmp/` not `os.tmpdir()`), GAP-14 (default `rom check` presses hard-code button `a`, which Game Gear lacks), and the string/display drift #7.35/#7.40 (config-guide + error strings say `build-config.json`/`game/`; `config where paths.dist` prints raw `{root}`; CHANGELOG says 33 doctor checks vs the real 34).

YOUR HIGHEST-VALUE WORK is the BLAST RADIUS of the inliner comment-strip (the root-cause fix that clears GAP-8/12/12b at once). Recon, running it: WHICH core tests grep a built page/zip for a comment or pin an exact byte count (search the suites + `docs/technical.md` for the single-file size — the first core-patch round cited 301263; it WILL change when comments are stripped); whether any shipped source relies on a surviving comment (sourceURL/sourceMappingURL pragmas, `@license` banners that MUST stay, `<<console-kit:css>>`-style inline markers, conditional-comment hacks); and the safest MECHANISM — a true comment-strip in the inline step vs. rewording the two offending docblocks. Prefer the general root-cause fix, but if a safe comment-strip risks dropping a `@license`/sourceURL banner, say so and propose the scoped alternative. Name exactly which files/tests the fix touches and what each must assert after.

For the OTHER gaps, give files / seam / change / accept per item as the first core-patch round's HANDOFF did (`dev/20261216-kit-polish/11-sdk-gaps/findings/` — read it for the pattern and the verifier's checks). Flag any gap that turns out to be a bigger redesign than a point fix (e.g. if GAP-11's layout needs real responsive rework) and recommend defer-vs-do. Confirm the current core baseline: run `npm test` and the stranger/browser suites and record counts so the builder has a before/after.

CONSOLE-NEUTRAL (CLAUDE.md): every fix serves all kits; no NES/GB/GG facts in `src/` outside `src/tests/`. For GAP-14 the default must derive from the adapter (`start` + first non-direction/non-start button, or `pad.readmeOrder`), tested against the fixture console, NOT special-cased per console. Do NOT plan to touch the three kits (they adapt in a separate later round) and do NOT plan a git/push (Jason's).

Constraints: write ONLY inside your phase working folder (`findings/`, `tmp/planning-r1/`) — you do NOT edit core source or tests (you plan them); zero external deps; portable `node <file>`; NO git; NO rm (trash → `tmp/safe-to-delete/`); scratch under `$TMPDIR/itch-io-console-kit/...` or your phase `tmp/planning-r1/` for tiny probes; check `df -h /System/Volumes/Data` before any heavy run; never name a file report/summary/analysis/findings (server-side blocked) — use `HANDOFF.md`/`risk-map.md`/`notes-<topic>.md`.

Return-shape: your deliverable = a plan proposal + risk map written to `findings/` (NOT a built artifact, NOT passing checks), plus `findings/HANDOFF.md`. Return a one-paragraph summary: the plan you propose, the key risks / open questions, the `findings/` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
