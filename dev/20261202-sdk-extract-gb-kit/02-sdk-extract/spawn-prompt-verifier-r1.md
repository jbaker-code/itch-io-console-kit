You are a VERIFIER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/02-sdk-extract" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/02-sdk-extract`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/02-sdk-extract/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

Task for this round:
Verify the phase deliverable, the SDK package `@codercowboy/console-kit` at the project root (`package.json`, `src/`, `README.md`, `CLAUDE.md`, `docs/`), against every row of the plan Definition of Done, using the corrected naming check in `findings/build-plan.md` section 5.3. Start from `findings/HANDOFF.md` (planner, builder and test-writer sections), `findings/HANDOFF-documentarian.md`, `findings/deviations.md`, `findings/carve-ledger.md` and `findings/test-ledger.md`, and treat every claim in them as unproven until you have run it. Points to press on: (a) the test-writer reports `npm test` at 501 of 502 with the one failure fixed but the full suite not re-run; run the full suite; (b) run `npm run test:browser` and `npm run test:electron` yourself (the Electron suite takes about 4 minutes because this VM screen is locked and the first animation frame arrives about 30 s after a window opens; do not run two Electron suites at once); (c) the test ledger flags narrowed assertions (audio control, licence text tab stop, player-2 tests) and a changed Electron `links` test and timeout; judge whether each still proves what the original proved, comparing against the originals in `<project root>/tmp/nes-kit-copy/src/tests`; (d) walk the carve ledger against `dev/20261202-initial-research/carve-map.md` row by row and spot-check that files marked done are real, not stubs; (e) from a clean scratch project under `os.tmpdir()`, depend on this repo by `file:` path and import through the `exports` map; (f) hunt for NES leftovers the naming grep cannot see: hard-coded 256, 240, 8:7, 4:3, 60 fps, eight buttons, `.nes`, mapper wording, in `src/` outside test fixtures; (g) confirm the SDK imports no schema, rom module, theme, pad geometry, console facts or emulator of its own; (h) confirm `tmp/nes-kit-copy` source is unchanged since phase 01 (`../01-nes-copy-baseline/tools/compare-copy.mjs`) and `../itch-io-nes-kit` matches its manifest (`../01-nes-copy-baseline/tools/manifest.mjs` against `../01-nes-copy-baseline/findings/nes-kit-original-manifest.txt`). A documentarian is refreshing `docs/testing.md` and adding `docs/alternatives.md` while you work: check the docs LAST, and re-read them fresh when you do. You may run anything; you may not edit `src/`, the docs or the tests. Scratch in `os.tmpdir()`, kept small. Never run git or `rm`. Never name a file `findings.md` or `results.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/verifier-r1-v1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your verdict to `findings/verifier-r1-v1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: sonnet — set it on the Agent call.)
