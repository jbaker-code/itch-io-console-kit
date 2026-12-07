You are a PLANNING subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/05-gb-kit-build" role="planning" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/05-gb-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-planning.md` — your posture / definition of done — do NOT build; deliver a plan proposal + risk map. Read the plan below for scope, not as work to execute.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the planner for phase 05: design the Game Boy kit at `../itch-io-gb-kit` on the SDK at the project root, emulator binjgb. Do step 1 of the plan's "Task / method" and write `findings/build-plan.md` plus your section of `findings/HANDOFF.md`. You design and run small experiments; you do not build the kit (leave `../itch-io-gb-kit` empty). The build plan must be concrete enough that a builder who has not read the SDK source could follow it: the kit's full file list with a line on each file, the adapter design member by member against binjgb's real API (read the pinned glue and the working probe `../04-gb-emulator-research/tools/probe-binjgb.mjs`, do not guess), how the wasm reaches the adapter in the page (the SDK's `shell.assets` embedding) and in Node (the SDK calls `createAdapter` with no assets there), the Game Boy header rules for `rom.mjs` with the exact byte offsets, the manifest field by field with the values you propose, the theme and pad geometry, the test list per suite, a numbered list of every SDK change you expect with the reason and the test that would pin it, and the build order with a check after each step. Settle by experiment, in scratch under `os.tmpdir()`, the four questions in step 1: (a) whether Chromium lets this wasm be compiled synchronously or the adapter must be created async (try the real binjgb wasm in a Playwright page from `file://` and from the SDK's single-file shape), (b) whether the SDK's Electron content security policy allows WebAssembly (read the policy in `src/electron/` first; an actual Electron launch is optional and only if `pgrep -fl Electron` shows no Electron running, because a verifier for phase 03 is running Electron suites on this VM right now and two must never run at once), (c) whether a sandboxed iframe like itch's allows it, (d) how Node gets the wasm. Where you could not settle something, say so and name the command that would. A verifier is also running Playwright and builds in `tmp/nes-kit-copy` and the SDK right now: do not edit the SDK, the NES copy or their `node_modules`, and do not run their test suites; read only. The phase 03 verdict (`../03-nes-copy-consume/findings/verifier-r1-v1-verdict.md`) may not exist yet; read it if it does. Obtain binjgb's files by downloading the pinned commit into `os.tmpdir()` scratch (phase 04 left a copy under the OS temp dir in `gbres/`, see its HANDOFF; reuse it if still there). Never run git or `rm`. Never touch `../itch-io-nes-kit` or `../../squares-workspace` beyond reading the ROMs. Never name a file `findings.md` or `results.md`. Markdown paragraphs are one unwrapped line each. Check `df -h /System/Volumes/Data` first; under 3 GB free, stop and say so. Do not start background commands that outlive your final reply, and report once.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/planning-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = a plan proposal + risk map written to `findings/` (NOT a built artifact, NOT passing checks), plus `findings/HANDOFF.md`. Return a one-paragraph summary: the plan you propose, the key risks / open questions, the `findings/` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
