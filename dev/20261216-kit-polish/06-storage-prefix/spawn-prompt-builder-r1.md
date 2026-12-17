You are a BUILDER subagent — 06-storage-prefix, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/06-storage-prefix" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-06 product source named below):
`dev/20261216-kit-polish/06-storage-prefix`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/06-storage-prefix/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the four-row Definition of Done, the method, the reading list, the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` §per-item M6. CRITICAL context: `../02-config-foundation/findings/HANDOFF.md` — Phase 02 already added `shell.storagePrefix` to the SDK base defaults / resolved config (default `console-kit`), and `boot.mjs` already takes `storagePrefix`. FIRST assess what M6 still needs so you do not redo Phase 02 work.
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Finish M6 so the core Electron save-test uses the kit's real storage key. The prefix must be a kit MANIFEST field that both the page (`src/shell/boot.mjs`) and the core `src/tests/electron/electron.spec.mjs` read, with the SDK default `console-kit`. Concretely: (a) make `shell.storagePrefix` a first-class manifest field in `src/kit/define-kit.mjs` (default `console-kit`, accepted by `defineKit`/`verifyKit`), reconciling with whatever Phase 02 already added so there is ONE source of truth the page and the test both read from the kit manifest — do not leave two competing sources; (b) change `electron.spec.mjs` so its UI key is `${kit.shell.storagePrefix}:${config.slug}:ui:v1` instead of a hard-coded `console-kit`; (c) confirm `boot.mjs` reads the same prefix. Prove it by setting the Fixture Pocket kit's manifest prefix to a NON-`console-kit` value (the fixture is under `src/tests/`, allowed) or adding a test variant, and running `npm run test:electron` so the save test passes rather than failing 6/6. Re-run unit + browser + electron to hold the Phase 05 baseline (unit 586 / browser 43 / electron 6+3). Follow the build-plan; record any deviation + justification in `findings/HANDOFF.md`.

Write boundary: product source — ONLY `src/kit/define-kit.mjs`, `src/tests/electron/electron.spec.mjs`, `src/shell/boot.mjs` (only if a change is actually needed), the Fixture Pocket kit manifest/entry under `src/tests/fixtures/console/`, any relevant test file under `src/tests/`, and `docs/kit-contract.md` §1/§9. Do NOT touch the config resolver core, placeholders/credits, build/release, itch-scenes/verify, init/sample, touch, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-06/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `conventions/build-and-ship/electron.md`, `test-design.md`. Read the SDK `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before the electron build, stop under 3 GB; do not spawn subagents; console-neutral (the real prefix is a kit fact supplied via the manifest; the SDK default is `console-kit` — do not bake a kit's prefix into the SDK); do not present an unchecked claim as verified.

Constraints: Phase 06 ONLY (M6); one source of truth for the prefix (kit manifest), page and test must read the same value; never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = M6 finished and tested, suites green. Write `findings/HANDOFF.md` and return a terse report: what M6 still needed after Phase 02, files changed, the DoD checks each with command output proving pass/fail, deviations, and the Stage-B note (each kit declares `shell.storagePrefix` in its manifest + its page entry reads it; kits can drop their private electron-test copy).

(Model for this spawn: sonnet — set it on the Agent call.)
