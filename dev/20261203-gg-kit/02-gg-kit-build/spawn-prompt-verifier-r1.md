You are a VERIFIER subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-gg-kit/02-gg-kit-build" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-gg-kit/02-gg-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-gg-kit/02-gg-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

Task for this round:
Verify phase 02 of the Game Gear kit epic: the kit at `../itch-io-game-gear-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-game-gear-kit`) and the SDK change S1, against the Definition of Done in `plan.md` (with the rulings at its end; they win where the build plan differs). The builder, test-writer and documentarian notes are in `findings/` (`HANDOFF.md`, `HANDOFF-documentarian.md`, `build-plan.md`, `decisions.md`, `sdk-changes.md`, `questions.md`); read them, but check every row yourself by running it. In particular: the vendor script reproduces the pinned bundle hash; `rom.mjs` refuses what D4 says and only warns on a bad checksum; both ROMs build, play offline from `file://`, respond to input, and match the Node adapter at fixed frames; sound reaches the page; two builds give identical bytes; `itch verify` passes (check 3 with `titleFrame: 80`, and say whether its Start press really lands while the intro is still); the game plays in itch's sandboxed iframe; Electron: build the host zip with `npm run build:electron:mac` and run `npm run test:electron` yourself, then move the zips out of the kit; the kit's scratch-rule test goes red on a scratch path straight to the temp dir and on a `path.resolve(os.tmpdir())` guard (try it in a scratch copy); the SDK stays console-neutral (no Game Gear facts in its `src/` outside `src/tests/`) and its suites are green (`npm test`, `npm run test:browser`, and `npm run test:electron`); the NES and Game Boy kits' `npm test` and `npm run test:browser` are still green (run only: NES 109/37, GB 150/54); the README works for a stranger (run its commands as written from a fresh copy of the kit with the SDK beside it, under the OS temp dir); licence files and NOTICE match what ships. Attack the claims: look for anything the docs say that is not true, tests that would stay green if the thing they guard broke, Game Boy leftovers copied into the kit, and files the kit duplicates from the SDK.

Write boundary: your verdict and notes in the working folder; your scratch in `$TMPDIR/itch-io-console-kit/verifier-r1/`. Running the kits' and SDK's builds and suites writes to their `dist/` and scratch: that is expected. Do not edit any source, test or doc in the kit, the SDK, or the other kits.

Jason's conventions, which you do not inherit, so read these before judging (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `.../test-design.md`, `.../testing.md`, `conventions/build-and-ship/itch-io.md`, `conventions/build-and-ship/electron.md`; docs against `npx --no-install jbc doc jason-voice/jason-voice-instructions.md` and `jason-voice/jason-voice-antipatterns.md`. Also read the SDK's `CLAUDE.md` and the kit's `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` of project files (move them to that project's `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before each heavy run and stop if under 3 GB free; never run two Playwright or Electron suites at once; do not leave Electron zips in any project folder; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/verifier-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your verdict to `findings/verifier-r1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: opus — set it on the Agent call.)
