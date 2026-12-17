You are a BUG-FIXER subagent — 06-storage-prefix, round r1 (kickback from verifier r1-v1).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/06-storage-prefix" role="bug-fixer" -->

HARD RULE: fix EXACTLY the one finding below, nothing beyond it. The verifier PASSED the four DoD rows — you are removing a dead config key that is a consumer trap, not rebuilding anything.

Working folder (notes/scratch ONLY inside here; you also edit the product source named below):
`dev/20261216-kit-polish/06-storage-prefix`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/06-storage-prefix/tmp/subagent.env' && set +a
```

Read, in order:
1. The verdict that defines your scope: `findings/verifier-r1-v1-verdict.md` — the "Two-sources ruling" names the exact files and lines.
2. Your charter: `charter-bug-fixer.md`.
3. Context: `findings/HANDOFF.md` (the Phase-06 change) and `../02-config-foundation/findings/HANDOFF.md` (why the config key existed). Spec: `../01-design/findings/build-plan.md` §per-item M6.
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

The one fix:
Make the storage prefix MANIFEST-ONLY by removing the dead `shell.storagePrefix` CONFIG key, so a consumer can no longer set a value in `itch-io-kit.cfg` (or via `ITCH_IO_KIT_SHELL_STORAGE_PREFIX`) that silently does nothing. The prefix stays a kit MANIFEST field (as Phase 06 made it) — that is the single source of truth. Remove the config key from the SDK base config surface and reconcile the Phase 02 tests + docs the verifier named:
- `src/build/base-schema.mjs` — remove the `shell.storagePrefix` schema row (and fix the header comment if it lists it).
- `src/build/kit-config-defaults.json` — remove the `shell.storagePrefix` default.
- `src/tests/unit/kit-config.test.mjs` — update the lines the verifier named (around 140, 197, 217, 233-234) so the tests reflect that `shell.storagePrefix` is no longer an SDK config key (the fixture has no `configDefaults`; the default surface no longer includes it).
- `docs/kit-contract.md` — §19 (the config-key list, ~line 506) and the §9 sentence (~line 278): state the prefix is a manifest field only, not a config key.
- `docs/source-layout.md` — line ~47 if it references the key.
Confirm NOTHING in `src/` reads `config.shell.storagePrefix` after the change (grep to be sure), and that the manifest path (`kit.shell.storagePrefix`) the page and the electron test use is untouched. Re-run unit + browser + electron and prove still-green (baseline unit 587 / browser 43 / electron 6+3 — your change may lower the unit count slightly if a test assertion is removed; that is fine, just report the new number and that 0 fail).

Write boundary: product source — ONLY `src/build/base-schema.mjs`, `src/build/kit-config-defaults.json`, `src/tests/unit/kit-config.test.mjs`, `docs/kit-contract.md`, `docs/source-layout.md`. Do NOT touch `define-kit.mjs`, `boot.mjs`, `electron.spec.mjs`, the resolver `kit-config.mjs`, or any other phase/kit. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-06-fix/`.

Hard rules: no `git`; no `rm` of project files (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; `df -h /System/Volumes/Data` before the electron build, stop under 3 GB; do not spawn subagents; console-neutral; do not present an unchecked claim as verified.

Return-shape: your deliverable = the config key removed (prefix manifest-only), suites green, docs/tests reconciled. Write `findings/HANDOFF.md` and return a terse report: files changed, a grep confirming nothing reads `config.shell.storagePrefix`, and the suite results (command + counts) proving 0 fail.

(Model for this spawn: sonnet — set it on the Agent call.)
