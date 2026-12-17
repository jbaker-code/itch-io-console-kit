You are a VERIFIER subagent — 07-init-sample-listing, round r1, verifier v1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/07-init-sample-listing" role="verifier" -->

HARD RULE: you report a VERDICT, you do NOT fix or build. Name problems precisely and hand them back; never leave product source mutated.

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/07-init-sample-listing`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/07-init-sample-listing/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — adversarial posture.
2. Your plan: `plan.md` — the five-row Definition of Done.
3. The spec + the builder's claims: `../01-design/findings/build-plan.md` §commands + §per-item M8/N5, and the builder's `findings/HANDOFF.md` here (changes, 5 DoD checks, 7 deviations, Stage-B note, 2 unverified items).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Adversarially verify M10 (init), M8 (sample) and N5 (listing). Re-run, do not trust the numbers.
- DoD1 (init scaffolds, npx-only): in a fresh temp project (via the fixture bin + `--project`), confirm `init` writes `itch-io-kit.cfg` + the `./itch-io-kit/` skeleton (game README, about, privacy, listing, icon) + `.gitignore` lines, does NOT create/edit `package.json`, and prints the ROM note + `npx <command> <verb>`.
- DoD2 (init is safe): confirm idempotent re-run (byte-identical, "nothing changed"), `--dry-run` writes nothing, `--with-scripts` adds the 8 scripts without clobbering an existing `dist` script / other fields and exits 1 untouched on an unparseable package.json, an existing privacy/icon counts as present, a legacy `build-config.json` makes init skip the cfg with a reason, and there is NO npm install hook in the SDK or kit package.json. Try to make it overwrite something — it must refuse.
- DoD3 (sample explicit, no silent fallback): confirm `sample` in the kit repo writes `sample/dist/...` and NOT `itch-io-kit/dist`; run-from-a-project exits 1; an empty `game/` in a project FAILS `build single` (no silent sample). The builder says it removed the in-repo `projectRoot === root` fallback that Phase 02 missed — confirm that is truly gone and that no path still auto-builds `example/`.
- DoD4 (clean listing): confirm `init` and `itch listing --init` output has none of "Mine usually"/"I'd hand to anyone"/`build:itch`/`npm run`/`conventions/`/`itch-io.md`, uses `npx <command> itch listing`, leaves the AI question for the author (not pre-answered), and does not promise `privacy-policy.txt` when absent.
- DoD5 (no regression): re-run unit + browser + electron; confirm the baseline (unit 597, browser 43, electron 6+3). The fallback closure forced test-plumbing changes across browser/electron fixtures and `dev shots` — confirm those are sound and that `dev serve`/`dev shots` no longer defaulting to `example/` is intended + documented, not a silent capability loss.

Rule at true severity on: deviation 4 (the `kit.init` manifest field passes through `define-kit` UNVALIDATED — is pass-through-with-a-(unverified)-note acceptable for Stage A, or should define-kit validate it now?); deviation 7 (stale "game/ or example/" wording left in `electron-router.mjs:283`, `doctor.mjs` sourceText, `config-guide.mjs` for the Phase 09 sweep — acceptable to defer?); and the 2 unverified items (sample only on the fixture; init via `--project` not a real `npx` install). Console-neutrality: no console facts entered `src/` outside tests; the starter templates/icon used here are the fixture's or the SDK fallback.

Write boundary: verdict + evidence ONLY inside your working folder; verdict → `findings/verifier-r1-v1-verdict.md`; scratch → `tmp/verifier-r1-v1/` and `$TMPDIR/itch-io-console-kit/kit-polish-07-verify/`. Touch NO product source and no other phase folder.

Hard rules: no `git`; no `rm`; Markdown one unwrapped line per paragraph; `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; capture the exact command + output behind every PASS/FAIL; never leave product source mutated; never name a file report/summary/analysis/findings (the verdict file name above is correct).

Return-shape: your deliverable = `findings/verifier-r1-v1-verdict.md` — overall PASS/FAIL, per-DoD-row result with command+output evidence, the deviation/unverified rulings at true severity (flag any that should be a bug-fix now), and concerns. Return a terse report: overall verdict, each row, precise reasons for any FAIL/concern.

(Model for this spawn: sonnet — set it on the Agent call.)
