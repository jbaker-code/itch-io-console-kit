You are a BUG-FIXER subagent — 09-stranger-test-docs, round r1 (kickback from verifier r1-v1, which PASSED but named fixes to land before the push gate).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/09-stranger-test-docs" role="bug-fixer" -->

HARD RULE: fix EXACTLY the five items below, nothing beyond them. Do not redesign anything. These are the stranger-test-surfaced consumer defects + two trivial wording nits.

Working folder (notes/scratch ONLY inside here; you also edit the product source named below):
`dev/20261216-kit-polish/09-stranger-test-docs`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/09-stranger-test-docs/tmp/subagent.env' && set +a
```

Read, in order:
1. The verdict that defines your scope: `findings/verifier-r1-v1-verdict.md` — findings #2, #4, #5 (fix-now) and the two trivial nits.
2. Your charter: `charter-bug-fixer.md`.
3. Context: `findings/HANDOFF.md` (the Phase-09 build + the stranger suite), `../02-config-foundation/findings/HANDOFF.md` (the resolver strips leading-underscore keys on READ; the embed already drops some keys), `../03-placeholders-credits/findings/HANDOFF.md` (the `isSet` helper + the M4 doctor warnings), `../07-init-sample-listing/findings/HANDOFF.md` (the `_comment` key init writes). Spec: `../01-design/findings/build-plan.md` §per-item M4.
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

The five fixes (and ONLY these):
1. **#2 `config set` chokes on `_comment`.** After `init`, `config set title=X` (no `--game`) fails with `unknown key "_comment"` and writes nothing. The resolver already ignores leading-underscore keys on READ; make the `config set`/write-validate path (in `src/tools/config/config-router.mjs`, and `src/build/kit-config.mjs` `setLayer` if that is where validation happens) ALSO ignore/preserve a leading-underscore key (`_comment`) instead of rejecting it — so `config set` on an init-created project succeeds and leaves `_comment` intact. Add a test: `init` then `config set` in a temp project succeeds and the build still works.
2. **#4 placeholder title has no doctor warning.** Add a `title-set` check to `src/build/doctor.mjs` that WARNS when `title` is unset/null or a placeholder (e.g. `<Product Name>`), using the shared `isSet`/placeholder helper the M4 work introduced — consistent with the existing `copyright-set`/`share-url-set` warnings. Add a test.
3. **#5 placeholder metadata leaks into the shipped page config.** A built single-file's embedded `console-kit-config` block carries placeholder/unset metadata verbatim (`<itch-user>`, `<year>, <company>`, `<contact-email>`). Strip placeholder-valued AND null metadata keys from the config that gets EMBEDDED in the page (the single-file build's config-embedding step — find where the page config JSON is assembled; Phase 02 already drops paths/romBuild/icon/verify/itch/electron/desktop there), using the same `isSet`/placeholder notion, so a stranger's shipped HTML contains no `<placeholder>` and no placeholder email. Do NOT change what the about screen reads at runtime beyond this (M4's on-screen omission already holds via `isSet`). THEN narrow the stranger test's step-4 search: remove the broad "exclude all code" and instead scan the embedded config too (it is now clean), keeping only a minimal, justified exclusion if one is still truly needed; note the change in `CHANGELOG.md`. Add/retain a test that a built page with placeholder metadata has no `<...>` in its embedded config.
4. **electron-router stale usage text:** `src/tools/electron/electron-router.mjs:283` prints "game/ or example/", now false — reword to the current `paths.game` reality (text only, no logic).
5. **CHANGELOG voice nit:** the `CHANGELOG.md` line that says "Jason's habits" in an otherwise first-person voice — reword to neutral first-person (e.g. "developer-specific habits" / "my own habits"), consistent with Jason's voice.

Re-run and prove green: `npm test` (unit + browser + electron; baseline unit 608 / browser 50 / electron 7+3, your new tests add to unit) AND `npm run test:stranger` (it must still pass, now with the narrowed step-4 scan — this proves #5). Check `df -h /System/Volumes/Data` before the stranger run; it needs ~1 GB headroom and cleans up (move-aside, no rm). If free space is under 4 GB, say so and run the targeted single-file grep for #5 instead of the full stranger suite, and flag that test:stranger was not re-run.

Write boundary: product source — ONLY `src/tools/config/config-router.mjs`, `src/build/kit-config.mjs` (only if the write-validate ignore belongs there), `src/build/doctor.mjs` (the `title-set` check), the single-file config-embedding module (find it — likely `src/build/single-file.mjs` or the page-config assembler), `src/tools/electron/electron-router.mjs` (line 283 text only), `src/tests/stranger/` (narrow step 4), other test files under `src/tests/`, `CHANGELOG.md`, and any doc line that states the embed now strips placeholders. Do NOT touch the shell, itch-scenes/verify, build-all/release logic, init's writing logic (only config set's read of the file), touch, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-09-fix/`.

Hard rules: no `git`; no `rm` (trash/move-aside → `tmp/safe-to-delete/` or `$TMPDIR`); Markdown one unwrapped line per paragraph; `df -h` before the stranger run, stop under 3 GB; do not spawn subagents; console-neutral; do not present an unchecked claim as verified.

Return-shape: your deliverable = the five fixes, `npm test` + `test:stranger` green (or the #5 grep if disk forced skipping the full stranger run). Write `findings/HANDOFF-r1-fix.md` and return a terse report: what changed for each fix, proof that `config set` works after `init` and that a placeholder-title build now warns, a grep showing the shipped page config has no `<placeholder>`, the step-4 narrowing, and the suite results (counts, 0 fail).

(Model for this spawn: sonnet — set it on the Agent call.)
