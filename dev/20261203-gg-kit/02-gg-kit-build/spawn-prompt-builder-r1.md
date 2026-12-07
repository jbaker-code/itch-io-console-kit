You are a BUILDER subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-gg-kit/02-gg-kit-build" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-gg-kit/02-gg-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-gg-kit/02-gg-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the builder for phase 02 of the Game Gear kit epic: do step 2 of `plan.md`'s "Task / method". Build the Game Gear kit at `../itch-io-game-gear-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-game-gear-kit`, empty now) to `findings/build-plan.md` (planner r1, accepted), with the decisions in `findings/decisions.md` and the orchestrator's rulings at the end of `plan.md` (they win where they differ). Read `findings/HANDOFF.md` (planner section) and `findings/questions.md` first; the planner's experiment scripts are in `tmp/planning-r1/`. Make the SDK change S1 as the rulings describe, with its tests. Write the kit-side tests that prove your own work as you go; a test-writer deepens them after you. Run, at the end: kit `npm test`, `npm run test:browser`, `npm run build:electron:mac` then `npm run test:electron`; SDK `npm test` and `npm run test:browser` (and `npm run test:electron` if you changed anything the Electron app uses); and, after your last SDK change, `npm test` and `npm run test:browser` in `../itch-io-nes-kit` and `../itch-io-gb-kit` (run only). Append a "builder" section to `findings/HANDOFF.md` that lists what you left for the test-writer, and record SDK changes in `findings/sdk-changes.md`.

Write boundary for this round, which widens the generic line below: `../itch-io-game-gear-kit` (all of it except `node_modules/` other than through `npm install`), the SDK's `src/`, `docs/`, `README.md`, `CLAUDE.md`, `package.json` and lockfile (S1 and any other SDK gap, each recorded), and this phase folder. `../itch-io-nes-kit` and `../itch-io-gb-kit`: run their suites only. `../../squares-workspace/` is read-only (copy the ROMs out). Your scratch goes under `$TMPDIR/itch-io-console-kit/builder-r1/` or, for the kit's own tools and tests, wherever the SDK's `scratchDir(kit root, ...)` puts it (`$TMPDIR/itch-io-game-gear-kit/`).

Jason's conventions, which you do not inherit, so read these before designing or writing (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `.../test-design.md`, `.../testing.md`, `.../repo-layout.md`, `conventions/build-and-ship/README.md`, `conventions/build-and-ship/layout-and-artifact.md`, `conventions/build-and-ship/itch-io.md`, `conventions/build-and-ship/electron.md`. Also read the SDK's `CLAUDE.md` and the Game Boy kit's `CLAUDE.md` in full: the SDK rules (neutral names, no console facts in `src/`, the exports map, two roots, scratch rule) bind you.

Hard rules: no `git`; no `rm` of project files (move them to that project's `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before each heavy run (browser suite, Electron build, Electron suite) and stop if under 3 GB free; never run two Playwright or Electron suites at once; do not leave Electron zips in any project folder; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/builder-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: opus — set it on the Agent call.)
