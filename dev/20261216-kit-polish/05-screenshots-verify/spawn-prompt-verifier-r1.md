You are a VERIFIER subagent — 05-screenshots-verify, round r1, verifier v1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/05-screenshots-verify" role="verifier" -->

HARD RULE: you report a VERDICT, you do NOT fix or build. If something is wrong, name it precisely and hand it back — do not repair it. Never leave product source mutated.

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/05-screenshots-verify`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/05-screenshots-verify/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — adversarial posture.
2. Your plan: `plan.md` — the five-row Definition of Done.
3. The spec + the builder's claims: `../01-design/findings/build-plan.md` §per-item M2/M3 + §collisions C1, and the builder's `findings/HANDOFF.md` here (changes, 5 DoD checks, 4 deviations, 4 known gaps, Stage-B notes).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Adversarially verify M2 and M3. Re-run, do not trust the numbers.
- DoD1 (config shots drive images/listing/release): run the unit suites; confirm `config.itch.screenshots[]` → kit scene → default precedence; confirm ≥2 configured shots render byte-different images and captions feed the listing; confirm all THREE callers migrated (images, listing, and the real `release` caller `output-set.mjs` — check there is no half-migrated path).
- DoD2 (console-neutral validation): confirm the SDK validates only tuple shape and that button names are checked ONLY when `kit.schema.BUTTONS` is supplied (no console fact in the SDK). Bad `wait`/`tap`/unknown-kind rejected with shot/step index.
- DoD3 (per-game presses/titleFrame override): confirm `rom check` resolves `--presses` > `config.verify.romCheck.presses` > `kit.romCheck.presses` > default, and `itch verify` prefers `config.verify.titleFrame`; env `ITCH_IO_KIT_VERIFY_*` works.
- DoD4 ("nothing after Start" is a note): confirm a slow-start/ignore-Start condition gives check-3 PASS with a note and exit 0; confirm a boot/console/page/network error STILL FAILs check 3 (this is the critical safety property — a genuinely broken game must still fail). Mutation-check without leaving source mutated.
- DoD5 (no regression): re-run unit + browser AND the electron suite (the builder skipped electron — you run it) and confirm the baseline (unit 584, browser 43, electron 6+3).

Rule on the known gaps at true severity (these may warrant a bug-fix — say so clearly if any is more than cosmetic):
- A SINGLE configured shot makes listing row 3 repeat shot 2's filename — is this a real output bug a one-shot game would ship with?
- A caption containing `<…>` could be mangled by the template placeholder pass — can a realistic caption trigger it?
- `itch.screenshots` not settable whole from env, and run-time (not load-time) shot validation — acceptable or concern?
Assess the 4 deviations (output-set.mjs as the real caller; doctor.mjs left unchanged; `sourceFor` added vs changing `sceneFor`; rom check reads only the project stack not a legacy game-folder build-config.json) at true severity. Console-neutrality: no console facts entered `src/` outside tests.

Write boundary: verdict + evidence ONLY inside your working folder; verdict → `findings/verifier-r1-v1-verdict.md`; scratch → `tmp/verifier-r1-v1/` and `$TMPDIR/itch-io-console-kit/kit-polish-05-verify/`. Touch NO product source and no other phase folder.

Hard rules: no `git`; no `rm`; Markdown one unwrapped line per paragraph; `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; capture the exact command + output behind every PASS/FAIL; never leave product source mutated; never name a file report/summary/analysis/findings (the verdict file name above is correct).

Return-shape: your deliverable = `findings/verifier-r1-v1-verdict.md` — overall PASS/FAIL, per-DoD-row result with command+output evidence, the known-gap and deviation rulings at true severity (flag any that should be a bug-fix now), and concerns. Return a terse report: overall verdict, each row, precise reasons for any FAIL/concern.

(Model for this spawn: sonnet — set it on the Agent call.)
