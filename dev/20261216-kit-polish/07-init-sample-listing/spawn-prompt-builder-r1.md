You are a BUILDER subagent — 07-init-sample-listing, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/07-init-sample-listing" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-07 product source named below):
`dev/20261216-kit-polish/07-init-sample-listing`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/07-init-sample-listing/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the five-row Definition of Done, the method, the reading list, the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` §commands (init, sample) and §per-item M8/N5 (cited files + lines). The seam you build on: `../02-config-foundation/findings/HANDOFF.md` (the resolver, `paths`, `config init`, and the current `resolveGameFolder` state — Phase 02 already removed the `example/` auto-fallback; confirm and do NOT re-add it).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Implement M10, M8 and N5 per the build-plan. M10 — `npx <kit> init` (npx-only per D2): build `src/build/init.mjs` (pure scaffolder) + `src/tools/init/init-router.mjs`, wired into `src/tools/dispatcher.mjs` `SUITE_TABLE`. In the consumer project it writes `itch-io-kit.cfg` (seeded from the resolver defaults with the metadata keys as commented placeholders), the `./itch-io-kit/` skeleton (`game/` with a ROM-goes-here note, a starter about + privacy + listing text using the N5-cleaned template, and a placeholder icon), and appends `.gitignore` lines; it does NOT edit `package.json` by default; `--with-scripts` adds the npm scripts (creating `package.json` if needed, never overwriting a file/command); it NEVER overwrites, is idempotent (re-run skips + says so), has `--dry-run` (writes nothing), and never runs during `npm install`; it prints the ROM-missing note and `npx <command> <verb>`. The kit supplies the starter about/privacy/listing + placeholder icon via the kit-contract — for THIS phase use the Fixture Pocket kit's (or the SDK fallback cartridge icon in `src/assets/`) and RECORD the kit-contract addition for Stage B. M8 — add the explicit `sample` verb building the kit's `example/` into its OWN folder (e.g. `<kit.root>/sample/dist/`), never the consumer `paths.dist`; confirm no silent empty-`game/`→`example/` fallback remains (gate it if any path does). N5 — clean `src/itch/listing.template.md`: remove Jason's habits ("Mine usually…", "the build I'd hand to anyone"), stop pre-answering itch's AI question, replace `npm run build:itch` with `npx <command> itch listing` (thread `kit.command` through `src/build/itch-listing.mjs` so it is right per kit), remove references to Jason's private conventions paths, and stop listing `privacy-policy.txt` when there is none; reword the doctor private-path hint (`doctor.mjs` ~line 427) to a neutral instruction. Add tests on the Fixture Pocket kit for each DoD row (init idempotency/dry-run/with-scripts; sample folder; listing content) and re-run the suites to hold the Phase 06 baseline (unit 587 / browser 43 / electron 6+3, plus new tests). Follow the build-plan; record deviations + justification in `findings/HANDOFF.md`.

Write boundary: product source — ONLY new `src/build/init.mjs` + `src/tools/init/init-router.mjs`, `src/tools/dispatcher.mjs` (wire the verbs), the `sample` verb files (a new small module/router, or `build sample` in the build router — your choice, justify), `src/build/game-folder.mjs` (only to confirm/close the fallback), `src/itch/listing.template.md`, `src/build/itch-listing.mjs`, `src/build/doctor.mjs` (the hint reword only), the Fixture Pocket kit under `src/tests/fixtures/console/` (starter templates/icon for the fixture), relevant test files under `src/tests/`, and the docs `src/tools/README.md` + `docs/kit-contract.md` + `docs/source-layout.md`. Do NOT touch the resolver `kit-config.mjs`/`base-schema.mjs`, placeholders/credits (about-screen/notices/shell-texts), build-all/release/output-set, itch-scenes/itch-verify, touch, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-07/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `repo-layout.md` (new tool/file placement), `conventions/build-and-ship/itch-io.md`, `conventions/build-and-ship/templates/` (listing/privacy/build-config templates), `test-design.md`. Read the SDK `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; console-neutral (no console facts in `src/` outside tests; starter templates/icon are kit-supplied — use the fixture/SDK fallback here); do not present an unchecked claim as verified.

Constraints: Phase 07 ONLY (M10 + M8 + N5); init NEVER edits package.json by default, NEVER overwrites, idempotent, `--dry-run`, never on install; the sample never writes into a consumer project; never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = init + sample + cleaned listing implemented and tested, suites green. Write `findings/HANDOFF.md` and return a terse report: files added/changed, the DoD checks each with command output proving pass/fail, deviations with justification, and the Stage-B kit-contract note (the kit supplies init starter about/privacy/listing + placeholder icon; bin name).

(Model for this spawn: sonnet — set it on the Agent call.)
