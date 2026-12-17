You are a BUILDER subagent — 05-screenshots-verify, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/05-screenshots-verify" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-05 product source named below):
`dev/20261216-kit-polish/05-screenshots-verify`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/05-screenshots-verify/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the five-row Definition of Done, the method, the reading list, the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` §per-item M2 and M3 (cited files + lines) and §collisions C1 (itch-scenes is read by images, listing AND release — update ALL callers together). The seam you build on: `../02-config-foundation/findings/HANDOFF.md` (the loaded config carries `itch.screenshots[]` and `verify.{romCheck.presses,titleFrame}`).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Implement M2 and M3 exactly as `build-plan.md` specifies. M2: give `src/build/itch-scenes.mjs` `sceneFor`/`sceneNames` a `config` source with precedence `config.itch.screenshots[]` → `kit.itch.scenes[slug]` → `DEFAULT_SCENE`; update ALL three callers together (`src/build/itch-images.mjs` `renderImages`, `src/build/release.mjs` `planSnapshot`, `src/build/itch-listing.mjs` `fillTemplate`) so there is no half-migrated state (collision C1); allow any number of shots each `{name,steps,caption}` with the caption feeding the listing; the SDK validates only the step-tuple SHAPE (`['wait',n]`/`['hold',b]`/`['release',b]`/`['tap',b,hold,after]`) and checks button names against `kit.schema.BUTTONS` (kit-owned) so NO console fact enters the SDK. M3: resolve `rom check` presses as `config.verify.romCheck.presses ?? kit.romCheck.presses ?? DEFAULT_PRESSES` (in `src/tools/rom/rom-router.mjs` and `src/build/doctor.mjs`), and make `src/build/itch-verify.mjs` `runVerify` prefer `config.verify.titleFrame`; refactor `check3` so the "picture did not change after Start" case ALWAYS produces a note (PASS-with-note, like the existing `flat` branch) and FAIL is reserved for boot/console/page errors (keep the console-error collection as the only behavioral FAIL source). N7 (ONLY if a line or two): hide the dim Menu button in gameplay screenshots — skip if not trivial. Add tests on the Fixture Pocket kit for each DoD row (incl. a ROM/condition that ignores Start) and re-run the suites to prove the Phase 04 baseline stays green (unit 576 / browser 43 / electron 6+3, plus your new tests). Follow the build-plan; record any deviation + justification in `findings/HANDOFF.md`.

Write boundary: product source — ONLY `src/build/itch-scenes.mjs`, `src/build/itch-images.mjs`, `src/build/itch-listing.mjs`, `src/build/release.mjs` (the `sceneNames` caller only), `src/build/rom-check.mjs`, `src/build/itch-verify.mjs`, `src/tools/rom/rom-router.mjs`, `src/build/doctor.mjs`, `src/itch/frame.html` (N7 only), the relevant test files under `src/tests/`, and the Phase-05 sections of `docs/kit-contract.md` (§10/§12) + `docs/technical.md`. Do NOT touch the config resolver core, placeholders/credits (about-screen/notices/shell-texts), build-all/output ownership, init/sample, touch, the electron app, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-05/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `conventions/build-and-ship/itch-io.md` (screenshots/verify/titleFrame), `test-design.md`. Read the SDK `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; console-neutral (no console facts in `src/` outside tests — validate tuple shape only, buttons stay kit-validated); do not present an unchecked claim as verified.

Constraints: Phase 05 ONLY (M2 + M3, N7 if trivial); "nothing changed after Start" must be a note, never a FAIL; update all three itch-scenes callers together (C1); never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = M2 + M3 implemented and tested, suites green. Write `findings/HANDOFF.md` and return a terse report: files changed, the DoD checks each with the command output proving pass/fail, any deviations with justification, and the Stage-B kit-contract notes (neutral romCheck/titleFrame defaults; per-console default scene).

(Model for this spawn: sonnet — set it on the Agent call.)
