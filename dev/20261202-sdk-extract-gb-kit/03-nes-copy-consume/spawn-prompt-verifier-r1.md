You are a VERIFIER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

Task for this round:
Verify phase 03: the NES kit copy at `<project root>/tmp/nes-kit-copy` rewired onto the SDK at the project root, plus the SDK changes the builder made. Walk every row of the plan Definition of Done. Start from `findings/HANDOFF.md`, `findings/sdk-changes.md`, `findings/test-reconciliation.md`, `findings/output-diff.md`, `findings/kit-inventory.md` and `findings/questions.md`, and treat every claim as unproven until you have run it. Points to press on: (a) run the copy's suites yourself: `npm test`, `npm run test:browser`, `npm run test:electron` in `tmp/nes-kit-copy` (claimed 108 / 37 / 9), and the SDK's at the project root (claimed 508 / 41 / 6 passed + 3 skipped). The builder did NOT re-run the SDK Electron suite after its last SDK edits: you run it. Each Electron suite takes about 4 minutes because this VM screen is locked (first animation frame about 30 s after a window opens); never run two Electron suites at once, and check the zips in `dist/electron/` are the rebuilt ones, not stale. (b) Rebuild the single file and confirm the sha256 the HANDOFF states, twice; re-run `tools/frame-parity.mjs` against the phase 01 baseline artifact (`../01-nes-copy-baseline/findings/baseline-artifacts/one-hundred-squares.html`) and judge whether 24 checkpoints through test hooks is a fair proof of the same game; re-run `tools/output-diff.mjs` and read all 13 "other" segments yourself: is each reason true, and does any hide a behaviour change? (c) Sample the reconciliation: pick at least 25 of the 392 "covered by an SDK test" rows across different files and check the named SDK test exists and asserts what the original asserted (originals are in `tmp/safe-to-delete/nes-kit-copy-removed/`); judge the 11 dropped tests. (d) Confirm the copy keeps only NES-specific source: no file in the copy's `src/` duplicates an SDK file, every SDK import goes through the `exports` map, and the storage prefix is still `nes-itch`. (e) Judge each SDK change (C1, C5, G1 to G6): is it console-neutral, tested, documented in `docs/kit-contract.md` where it changes the contract, and does the SDK still hold its own rules in the project `CLAUDE.md` (no console facts in `src/` outside tests, neutral names)? Press on G6 `itch.titleFrame` (no SDK test pins that check 3 uses it) and G5 (`page.mjs` without Playwright). Try the C1 allow-list with a scratch bad import outside the project tree or in a copy under `os.tmpdir()`, not by editing `src/`. (f) Confirm `docs/testing.md` counts match what you observe and the doc links resolve. (g) Confirm `../itch-io-nes-kit` is untouched: `../01-nes-copy-baseline/tools/manifest.mjs` against `../01-nes-copy-baseline/findings/nes-kit-original-manifest.txt`. (h) Read the HANDOFF section "What a new console kit needs" as the next phase's input (a Game Boy kit on a WebAssembly emulator) and list anything in it that is wrong or missing against the SDK code. You may run anything; you may not edit the SDK, the copy, the docs or the tests. Scratch in `os.tmpdir()`, kept small (about 115 MB per Electron run; say what you left there). Never run git or `rm`. Never touch `../itch-io-nes-kit` or `../../squares-workspace`. Never name a file `findings.md` or `results.md`. Markdown paragraphs are one unwrapped line each. Do not start background commands that outlive your final reply, and report once.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/verifier-r1-v1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your verdict to `findings/verifier-r1-v1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: sonnet — set it on the Agent call.)
