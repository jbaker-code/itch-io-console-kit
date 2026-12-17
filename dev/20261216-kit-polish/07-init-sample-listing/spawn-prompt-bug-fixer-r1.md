You are a BUG-FIXER subagent — 07-init-sample-listing, round r1 (kickback from verifier r1-v1, which returned FAIL).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/07-init-sample-listing" role="bug-fixer" -->

HARD RULE: fix EXACTLY the two findings below, nothing beyond them. Four of five DoD rows PASSED — do not touch them. The broader concerns the verdict lists (raw `build itch`/invalid-cfg stack traces, extra stale "example/" wording) are explicitly OUT of scope — the orchestrator tracked them for Phase 09.

Working folder (notes/scratch ONLY inside here; you also edit the Phase-07 product source named below):
`dev/20261216-kit-polish/07-init-sample-listing`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/07-init-sample-listing/tmp/subagent.env' && set +a
```

Read, in order:
1. The verdict that defines your scope: `findings/verifier-r1-v1-verdict.md` — the DoD2 FAIL and the "null title" concern.
2. Your charter: `charter-bug-fixer.md`.
3. Context: `findings/HANDOFF.md` (the Phase-07 build) and the init source. Spec: `../01-design/findings/build-plan.md` §commands.
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

The two fixes (and ONLY these):
1. **The DoD2 FAIL — legacy guard must cover the game folder.** Today `init`'s legacy-`build-config.json` guard (in `src/tools/init/init-router.mjs` and `src/build/init.mjs` `planInit`) only checks the PROJECT ROOT. So: (a) with a `build-config.json` in `itch-io-kit/game/`, `init` writes `itch-io-kit.cfg` and the next `config get` fails with the "both … exist" error — the same brick-the-build trap we fixed in Phase 02; and (b) with the old `game/build-config.json` layout, init creates `itch-io-kit/game/` and the legacy settings are silently ignored (`config get title` → null). Extend the guard to detect a legacy `build-config.json` in the GAME FOLDER too (wherever `resolveRawConfig`/the resolver looks for the legacy file), so `init` refuses-or-skips with a clear message pointing the developer to migrate, exactly as it does for the root case — never silently create a colliding cfg and never silently ignore an existing legacy file. Add a test covering the game-folder legacy case (the existing test only covers the root).
2. **The "null title" first-run defect.** The starter cfg `init` writes has `title: null`, so the starter `itch-listing.md` reads "for **null**". Make the starter cfg NOT emit a literal null that reaches the listing — write the title as a `<title>`-style commented placeholder (consistent with the other starter-cfg placeholders) rather than `null`, so the starter listing shows a placeholder a human fills, not "null". If the cleanest fix is instead to have the listing fill treat a null/absent title as an unfilled placeholder (consistent with Phase 03's omission behavior), do that — whichever is smaller; justify the choice. Add a test that the starter listing never contains the literal "null" for the title.

Re-run the suites and prove still-green: unit (baseline 597 + your new tests), browser 43, electron 6+3 (run electron only if you touch anything it exercises — you should not need to). `df -h /System/Volumes/Data` before any build; stop under 3 GB.

Write boundary: product source — ONLY `src/tools/init/init-router.mjs`, `src/build/init.mjs`, the starter-cfg/listing template bits init writes (`src/itch/listing.template.md` or the init starter cfg builder — whichever holds the title), and the relevant test file under `src/tests/`. Do NOT touch the resolver `kit-config.mjs`/`base-schema.mjs`, `sample`, `build-router`/`electron-router`, the doctor beyond what finding 2 strictly needs, or any kit/other phase. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-07-fix/`.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; do not spawn subagents; console-neutral; do not present an unchecked claim as verified.

Return-shape: your deliverable = the DoD2 FAIL fixed + the null-title fix, suites green. Write `findings/HANDOFF-r1-fix.md` and return a terse report: what you changed for each fix, the choice you made for finding 2, and the suite results (command + counts) proving 0 fail — including a demonstration that `init` then `config get` no longer errors in a game-folder-legacy layout.

(Model for this spawn: sonnet — set it on the Agent call.)
