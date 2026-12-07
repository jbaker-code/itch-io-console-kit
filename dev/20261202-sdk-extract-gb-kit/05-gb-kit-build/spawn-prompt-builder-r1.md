You are a BUILDER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/05-gb-kit-build" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/05-gb-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the builder for phase 05: build the Game Boy kit at `../itch-io-gb-kit` (empty now) on the SDK at the project root, emulator binjgb. Do step 2 of the plan's "Task / method". The design is `findings/build-plan.md` (planner r1): follow its file list, adapter design, header rules, manifest values and its 12-step build order, running the check after each step. Read first, in this order: `plan.md` including its last section "Rulings on the build plan" (those rulings override the build plan), `findings/build-plan.md`, `findings/HANDOFF.md`, `findings/questions.md`, then `../03-nes-copy-consume/findings/verifier-r1-v1-verdict.md` (its closing section lists what the phase 03 "What a new console kit needs" list is missing for a WebAssembly kit: `boot`'s `assetsPrefix` and `win` options, the manifest's `shell.assets`, no SDK helper for reading the wasm in Node, `itch.titleFrame` defaulting to 64). The planner's experiment scripts are in `tools/planning-r1/` and its scratch (binjgb files, about 1.5 MB) may still be under the OS temp dir in `gb-plan-r1/`; phase 04's is in `gbres/`. The real kit at `tmp/nes-kit-copy` is your template for file shapes and kit-side tests. Known traps the planner observed, do not rediscover them: binjgb frees the ROM buffer it is given, so copy the ROM into a fresh malloc on every power-on; the frame buffer has alpha 0 until the first finished frame; binjgb does not validate headers, so all validation is in the kit's `rom.mjs`; both squares ROMs ignore Start until about frame 390 (`itch.titleFrame` 500); the page must never import `node:fs` (three adapter files: pure core, page factory, Node factory). Nobody has yet launched this wasm in Electron: you do, via `build:electron:mac` then `test:electron` in the kit. SDK changes: only for real gaps, console-neutral, each with an SDK test and recorded in `findings/sdk-changes.md`; after your last SDK change re-run the SDK's `npm test` and `npm run test:browser`, and the NES copy's `npm test` and `npm run test:browser` (and say whether the copy's single-file sha256 changed). Write the kit-side tests that prove your own work; a test-writer follows you to deepen them and a documentarian writes the full docs, so give the kit a short accurate README and CLAUDE.md and leave the rest. Append a builder section to `findings/HANDOFF.md` with every count verbatim, every command, what is not done and not verified. Installing the kit's `node_modules` puts Playwright and Electron on the shared volume: install once, do not reinstall in loops. Electron zips are built under `os.tmpdir()` only. Check `df -h /System/Volumes/Data` before heavy runs; under 3 GB free, stop and say so. Never run git or `rm` (move unwanted files to `<project root>/tmp/safe-to-delete/`). Never touch `../itch-io-nes-kit`; read only the two ROM files in `../../squares-workspace/squares-gb/dist/`. Never name a file `findings.md` or `results.md`. Markdown paragraphs are one unwrapped line each. Do not start background commands that outlive your final reply, and report once.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/builder-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
