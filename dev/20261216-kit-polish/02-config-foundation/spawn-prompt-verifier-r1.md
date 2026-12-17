You are a VERIFIER subagent — 02-config-foundation, round r1, verifier v1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/02-config-foundation" role="verifier" -->

HARD RULE: you report a VERDICT, you do NOT fix or build. If something is wrong, name it precisely and hand it back — do not repair it (a fixed artifact can no longer be judged as-shipped).

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/02-config-foundation`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/02-config-foundation/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture (adversarial; try to break it; a test that still passes when you break the artifact has verified nothing).
2. Your plan: `plan.md` — the Definition of Done you verify against (the four DoD rows) and the constraints.
3. The spec + the builder's claims: `../01-design/findings/build-plan.md` §config-system/§config-keys (the authoritative design), and the builder's `findings/HANDOFF.md` in THIS phase folder (its claimed changes, the four DoD checks, and its 5 deviations). Then the changed source itself.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Adversarially verify Phase 02 (the config-foundation keystone). Do not trust the builder's numbers — re-run them yourself and try to break the claims.

Verify each Definition-of-Done row with your own commands:
- DoD1 (5-rung per-key deep merge): run `node --test src/tests/unit/kit-config.test.mjs` yourself. Then probe independently: a key set ONLY at the lowest rung (defaults) survives when higher rungs are silent; a higher rung overriding ONE key leaves the rest falling through (not whole-file-wins); arrays REPLACE (not concat); `ITCH_IO_KIT_*` env wins over all files; `config where` names the true winning rung + file. Confirm the fold order is env > `./itch-io-kit.cfg` > `./itch-io-kit/itch-io-kit.cfg` > `~/.itch-io-kit/itch-io-kit.cfg` > (kitDefaults ∘ sdkDefaults) — the builder says swapping user/subfolder reddened 2 tests, so confirm the order is right.
- DoD2 (`paths.root` default + outputs under it): in a scratch project under `$TMPDIR`, confirm `build single` and the itch zip land under `itch-io-kit/dist/...`, releases under `itch-io-kit/releases/`, no bare `dist/` leaks; `paths.dist` from cfg AND from `ITCH_IO_KIT_PATHS_DIST` both move output; `--game <dir>` still wins. Re-run the existing unit + browser + electron suites and confirm they are green (the builder claims 555 unit / 43 browser / 6 pass+3 skip electron).
- DoD3 (legacy build-config.json): confirm a fixture with only `build-config.json` builds and `doctor` warns `config-legacy-file`; confirm BOTH files present → a clear error naming both.
- DoD4 (`config` verb): `get`/`set` (rung 2 default, `--sub` rung 3, `--global` rung 4)/`where` across rungs; bad value + unknown key exit 1 and write nothing.

Scrutinize the deviations (HANDOFF lists 5) and the one edge the builder marked unverified:
- Dev 4 is the one to probe hardest: `resolveGameFolder` now falls back to `<projectRoot>/game/` with a `paths-legacy-layout` doctor warning. Confirm this fallback fires ONLY for the legacy/external-project case and does NOT reintroduce the silent "empty game/ builds the sample" behavior M8 is meant to kill, and does NOT mask a genuine stranger (projectRoot !== root) with no ROM — that case must still fail.
- The unverified edge: a project-root `build-config.json` AND a game-folder `build-config.json` both present — determine what actually happens and whether it is a trap for a consumer; report it at its true severity.
- Confirm the minimal-cut (D5-Q1): the existing kit-owned schema keys are UNCHANGED (not relocated into the SDK); `base-schema.mjs` adds only the new neutral keys.
- Confirm console-neutrality (CLAUDE.md): no emulator/console facts entered `src/` outside `src/tests/`; `NOTICE.console-kit.txt` still ships in a built zip.
- Test-adequacy: for each DoD claim, ask whether a test would fail if the claim stopped being true; name any untested claim as a concern.

Write boundary: your verdict + evidence ONLY inside your working folder; verdict → `findings/verifier-r1-v1-verdict.md`; all scratch/probes → `tmp/verifier-r1-v1/` and `$TMPDIR/itch-io-console-kit/kit-polish-02-verify/`. Touch NO product source and NO other phase folder — you verify, you do not fix.

Hard rules: no `git`; no `rm` of project files; Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; capture the exact command + output behind every PASS/FAIL so it is re-runnable; never name a file report/summary/analysis/findings (a `findings/` folder is fine — the verdict file name above is correct).

Return-shape: your deliverable = `findings/verifier-r1-v1-verdict.md` — an overall PASS or FAIL, then per-DoD-row PASS/FAIL with the command + output evidence, the deviation assessments, the both-files edge finding, and any test-adequacy concerns at their true severity. Return a terse report: the overall verdict, each row's result, and the precise reasons for any FAIL or concern.

(Model for this spawn: sonnet — set it on the Agent call.)
