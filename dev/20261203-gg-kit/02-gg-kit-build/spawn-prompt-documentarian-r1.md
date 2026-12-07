You are a DOCUMENTARIAN subagent.
<!-- tpm-workflow-spawn phase="dev/20261203-gg-kit/02-gg-kit-build" role="documentarian" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261203-gg-kit/02-gg-kit-build`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261203-gg-kit/02-gg-kit-build/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-documentarian.md` — your posture / definition of done — deliver the DOCS; every claim you write is one you ran and watched come true against the real artifact.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the documentarian for phase 02 of the Game Gear kit epic: do step 4 of `plan.md`'s "Task / method". The kit at `../itch-io-game-gear-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-game-gear-kit`) is built and tested (test-writer r1: kit unit 129, browser 60, Electron 8 passed + 2 skipped; SDK 528 / 43 / 6 + 3 skipped). The builder left draft `README.md` and `docs/source-layout.md` (read by `cli.test.mjs`, so keep what it checks true) and no `CLAUDE.md`. Read `plan.md` with its rulings, `findings/HANDOFF.md` (planner, builder and test-writer sections; the test-writer lists what the docs must say about tests, counts, `titleFrame: 80` and why, the two ROM facts, the mutation tools, and the stereo-in-Node-only limit), `findings/build-plan.md`, `findings/decisions.md`, `findings/sdk-changes.md`, `findings/questions.md`, the kit itself, and the Game Boy kit's docs (`../itch-io-gb-kit/README.md`, `CLAUDE.md`, `docs/`) as the model for what a kit documents.

Deliver, in the kit: a README a stranger can follow from install to a published itch page (every command run by you as written, from a fresh shell; say the SDK folder must sit beside the kit); `CLAUDE.md`; `docs/` matching the Game Boy kit's set where each applies (source layout, technical, testing, licensing, emulators, publishing, the generated config guide), each stating this kit's truth: mastersystem at f283b3c, MIT, the bundle built by `scripts/vendor-mastersystem.mjs` with esbuild 0.28.2 and its sha256, 160 x 144, `10:9` default with `4:3` offered, `.gg` only, the supported mappers, no battery saves or Master System ROMs or link, the button names `one`/`two` and why, `titleFrame: 80` and why; what is unverified (pixel shape on a real unit, small-ROM checksum ranges on hardware, sound by ear, stereo in the page, Safari, Firefox, Windows zips, esbuild output on another OS) marked **(unverified)** with the command or procedure that would settle it; the repo URL marked as a guess; `LICENSE` and `NOTICE` checked against what ships (unzip an itch zip and a mac zip built under the OS temp dir and compare; NOTICE states the example ROM as MIT with SMSlib, devkitSMS startup code and m5x7 tiles per decision D10). In the SDK: `docs/kit-contract.md` (section 17 for S1 is there; check it, and add anything a third kit author needed and did not find, e.g. a pure-JavaScript emulator vendored as a bundle with no npm package), `docs/testing.md`, `docs/source-layout.md`, `README.md`, and the status line in the SDK `CLAUDE.md` (mention the Game Gear kit and S1). Do `docs/testing.md` (kit and SDK) last with counts from your own run of `npm test` and `npm run test:browser` at that moment; do not run any Electron suite (quote the test-writer's Electron counts with the date). Check every relative link in the docs you touched (`dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/check-links.mjs`). Do not edit source or tests; if a doc cannot be made true without a code change, write it in `findings/questions.md`. Write your hand-off to `findings/HANDOFF-documentarian.md`.

Write boundary for this round, which widens the generic line below: in the kit, `README.md`, `CLAUDE.md`, `docs/`, `NOTICE`, `LICENSE` and `game/README.md` or example notes if the model kit has them; in the SDK, `README.md`, `CLAUDE.md` and `docs/`; this phase folder. Running the kit's and SDK's builds and suites is fine. `../itch-io-nes-kit`, `../itch-io-gb-kit` and `../../squares-workspace/` are read-only. Scratch under `$TMPDIR/itch-io-console-kit/documentarian-r1/`.

Jason's conventions, which you do not inherit, so read these before writing (run from the SDK project root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/documentation-standards/README.md` and the spec for each doc you write (listed beside it), `npx --no-install jbc doc jason-voice/jason-voice-instructions.md`, and scan your prose against `npx --no-install jbc doc jason-voice/jason-voice-antipatterns.md`. Also `conventions/build-and-ship/itch-io.md` and `privacy-and-about.md` for the publishing doc. Read the SDK's `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` of project files (move them to that project's `tmp/safe-to-delete/`); Markdown paragraphs are one unwrapped line each; check `df -h /System/Volumes/Data` before heavy runs and stop if under 3 GB free; never run two Playwright suites at once; do not leave Electron zips in any project folder; do not spawn subagents.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/documentarian-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the documentation on disk, every claim verified against the running artifact, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the doc you wrote, the exact commands you ran to verify its claims + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
