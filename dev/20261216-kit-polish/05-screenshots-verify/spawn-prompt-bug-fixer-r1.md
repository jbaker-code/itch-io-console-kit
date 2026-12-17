You are a BUG-FIXER subagent — 05-screenshots-verify, round r1 (kickback from verifier r1-v1).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/05-screenshots-verify" role="bug-fixer" -->

HARD RULE: fix EXACTLY the findings named below, nothing beyond them. The verifier PASSED the five DoD rows — you are fixing one real bug plus two small hardenings, not rebuilding the phase.

Working folder (notes/scratch ONLY inside here; you also edit the Phase-05 product source named below):
`dev/20261216-kit-polish/05-screenshots-verify`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/05-screenshots-verify/tmp/subagent.env' && set +a
```

Read, in order:
1. The verdict that defines your scope: `findings/verifier-r1-v1-verdict.md` — the "Known gaps" section.
2. Your charter: `charter-bug-fixer.md`.
3. The builder's `findings/HANDOFF.md` and `plan.md` (the DoD to keep green). Spec: `../01-design/findings/build-plan.md` §per-item M2.
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

The exact fixes (and ONLY these):
1. **The real bug — single configured shot (fix now).** In `src/build/itch-listing.mjs`, `shot3?.name ?? shot2.name` makes a game with ONE configured screenshot emit a listing row 3 that points at a filename `itch images` never produced. Fix it so the listing only ever references shots that actually exist/were rendered: for N configured shots, emit exactly N picture rows (drop the fixed row-2/row-3 assumption), or keep the generic placeholder when a shot is absent — whichever matches how the template consumes rows. The outcome: a one-shot game's listing references only the one produced file; a two-or-more-shot game is unchanged.
2. **Caption placeholder safety (cheap hardening).** Captions for shot 4+ are pasted into the template BEFORE the placeholder pass, so a caption containing `<...>`-style text could be mangled. Make caption insertion safe (escape/neutralize `<...>` in captions, or insert captions AFTER the placeholder pass) so no realistic caption is substituted. If this turns out non-trivial, leave it and note it instead of expanding scope.
3. **Cosmetic comment.** `src/tools/rom/rom-router.mjs:51` comment names the env var wrongly (`…ROMCHECK…`); correct it to the real name (`ITCH_IO_KIT_VERIFY_ROM_CHECK_PRESSES`).

Add a test for fix 1 (a one-shot-config listing references only the produced file) and, if you do fix 2, a test for a caption with `<...>`. Re-run the suites and prove still-green: unit (baseline 584 + your new tests), browser 43; electron only if you touch anything it exercises (you should not). `df -h` before heavy builds, stop under 3 GB.

Write boundary: product source — ONLY `src/build/itch-listing.mjs`, `src/tools/rom/rom-router.mjs` (comment only), and the relevant test file under `src/tests/`. Do NOT touch itch-scenes/itch-images, itch-verify, the config resolver, or any other phase/kit. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-05-fix/`.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; do not spawn subagents; console-neutral; do not present an unchecked claim as verified.

Return-shape: your deliverable = the one bug fixed (+ the two hardenings), suites green. Write `findings/HANDOFF.md` and return a terse report: what you changed for each fix, whether you did fix 2 or deferred it, and the suite results (command + counts) proving green.

(Model for this spawn: sonnet — set it on the Agent call.)
