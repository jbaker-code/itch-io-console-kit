You are a BUILDER subagent — 03-placeholders-credits, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/03-placeholders-credits" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-03 product source named below):
`dev/20261216-kit-polish/03-placeholders-credits`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/03-placeholders-credits/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the four-row Definition of Done, the method, the reading list, the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` §per-item M4 and M9 (they cite exact files + lines) and §config-keys. The config seam you build on: `../02-config-foundation/findings/HANDOFF.md` (every loaded config now carries `credits.{kit,emulator,claude}` default true, and the metadata keys default to null).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Implement M4 and M9 exactly as `build-plan.md` specifies. M4: unset (null) or `<placeholder>` metadata is OMITTED from the shipped output everywhere (the zip README/NOTICE via `src/build/notices.mjs`, and the about screen via `src/shell/screens/about-screen.mjs`) instead of rendering "No copyright line is set." to players; a section whose body is entirely empty renders no heading; fix the false privacy sentence that claims "The about screen inside the game says the same." when there is no policy; and warn the DEVELOPER in `src/build/doctor.mjs` about unset/placeholder `copyright` and `shareUrl`. Introduce ONE shared, console-neutral placeholder/`isSet` helper used by both about-screen and notices (do not duplicate the regex). M9: thread `config.credits` through `src/build/shell-texts.mjs` `collectTexts` and gate the credit TEXT in `about-screen.mjs` (the "Built with" kit line, the emulator credit mention, the "How this was made" Claude paragraph) and in `notices.mjs` (README) on `credits.kit`/`credits.emulator`/`credits.claude` — but leave the LICENSE file list and the license `<details>` expander untouched so every license file still ships (incl. `NOTICE.console-kit.txt` and the emulator license). Add tests on the Fixture Pocket kit for each DoD row, and re-run the suites (unit + browser; electron only if you touch about output) to prove the Phase 02 baseline stays green (unit 558 / browser 43 / electron 6+3). Follow the build-plan; record any deviation + justification in `findings/HANDOFF.md`.

Write boundary: product source — ONLY `src/shell/screens/about-screen.mjs`, `src/build/notices.mjs`, `src/build/shell-texts.mjs`, `src/build/doctor.mjs`, a new shared placeholder helper (small SDK module under `src/build/`), `src/build/itch-listing.mjs` only if the privacy/placeholder fix needs it, the relevant test files under `src/tests/`, and `docs/kit-contract.md` §7/§8 for the credits behavior. Do NOT touch the config resolver/paths, itch-scenes, verify, build-all/release, init/sample, touch, the electron app, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-03/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `conventions/build-and-ship/privacy-and-about.md` (about/credits/privacy wording), `test-design.md`. Read the SDK `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; console-neutral (no console facts in `src/` outside tests); do not present an unchecked claim as verified.

Constraints: Phase 03 ONLY (M4 + M9); license files ALWAYS ship (switches hide text only); never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = M4 + M9 implemented and tested, suites green. Write `findings/HANDOFF.md` and return a terse report: files changed, the four DoD checks each with the command output proving pass/fail, and any deviations with justification.

(Model for this spawn: sonnet — set it on the Agent call.)
