# Plan — 01-gg-emulator-research

> Structure only. The charter (posture / definition of done) lives in the separate `charter-researcher.md` the spawn-prompt names, never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` (the SDK) unless they start with `/` or `..`. This phase folder is `dev/20261203-gg-kit/01-gg-emulator-research`.

## Scope / motivation

The SDK (`@codercowboy/console-kit`) wraps a homebrew ROM in a browser emulator and ships it as one self-contained HTML file for itch.io, plus Electron desktop apps. Two kits stand on it: the NES kit (`../itch-io-nes-kit`, jsnes, pure JavaScript) and the Game Boy kit (`../itch-io-gb-kit`, binjgb, WebAssembly inlined as base64). A Game Gear kit is next, at `../itch-io-game-gear-kit` (empty), for the homebrew ROMs `../../squares-workspace/squares-game-gear/dist/100-squares.gg` and `square-lab.gg` (read-only; 64 KB each; C plus Z80 built with SDCC and devkitSMS; the game has no sound and no saving; so far they have run only in Gearsystem, which is GPL-3). It needs an emulator behind the same adapter interface. The choice decides the kit's licence, how the build inlines it, and how well the game plays. The orchestrator will pick from this research on Jason's behalf, under a fixed rule: a permissive licence (MIT, BSD, Apache-2.0, zlib, ISC, or similar) lets the train carry on; if only copyleft cores (GPL, LGPL, MPL, or a non-commercial licence) are workable, the train stops for Jason. So the licence evidence must be exact. Nothing is vendored or built into a kit in this phase.

The Game Gear is Sega Master System hardware with a 160 x 144 window onto the 256 x 192 frame, a 12-bit palette, a Start button and buttons 1 and 2. Many emulators are SMS-first with a GG mode.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The realistic candidates are covered | `findings/emulator-survey.md` | at least five candidates, including at least one pure-JavaScript core (for example jsSMS or a fork of it) and at least one C or C++ core that builds to WebAssembly (for example Gearsystem, SMS Plus GX, Genesis Plus GX, a libretro core, MAME's SMS driver, or a Rust core); any well-known candidate left out is named with the reason |
| Every licence is verified from source | the survey, a "licence evidence" section | for each candidate: the licence name, the path and URL of the LICENSE file or manifest it was read from, the version or commit, and a quoted line; licences of bundled parts (BIOS or boot ROMs, sound cores such as a YM2413 or SN76489 implementation, any third-party code in the tree) noted; a non-commercial clause is called out as such |
| Each candidate is judged against the adapter | the survey, one row per candidate | for each of `load`, `reset`, `frame`, `pixels`, `audioSamples`, `button`, `constants`: how the emulator's API would provide it, or that it cannot; Game Gear mode (not just SMS) confirmed |
| The top candidates are proven, not just read about | `tools/` probe scripts and `findings/probe-log.md` | for at least the top two: a Node script loads `100-squares.gg` and `square-lab.gg` headless in Game Gear mode, runs a few hundred frames, presses Start and buttons, and reports a non-blank framebuffer at 160 x 144 (pixel hash, distinct colour count) and that input changes the picture; exact commands and output recorded. Audio: the ROMs are silent, so say how sample output was checked (a generated tone ROM, or the emulator's own test) or mark it **(unverified)** |
| The inlining question is answered | the survey | for each top candidate: ES modules, a UMD bundle, or WASM (prebuilt or built here, with what toolchain); can it fold into a single HTML file with no network fetch (base64 WASM is fine; give the size); does it need SharedArrayBuffer, workers or cross-origin isolation (itch.io's iframe may not allow them). The Game Boy kit (`../itch-io-gb-kit`, binjgb) is the worked example of a WASM core and its notes say what the SDK needed |
| There is a recommendation the orchestrator can act on | top of the survey | one recommended emulator, a runner-up, the licence tier of each (A permissive, B copyleft), and the conditions under which the runner-up would be the better pick; if no permissive core is workable, say so plainly |

## Task / method

1. Read the adapter interface and two implementations so the judging criteria are concrete: the SDK's `src/emulator/adapter.mjs` and `docs/kit-contract.md` (section 16 is the WebAssembly example); the NES kit's `src/emulator/` and `docs/emulators.md`; the Game Boy kit's adapter and `docs/emulators.md` and `docs/licensing.md`. Also the Game Boy research this repeats for a new console: `dev/20261202-sdk-extract-gb-kit/04-gb-emulator-research/plan.md` and `findings/emulator-survey.md` (the model for the survey's shape).
2. Survey candidates on npm and GitHub. Consider Game Gear accuracy, maintenance state, size, API shape (can it be stepped one frame at a time and expose a framebuffer and audio samples synchronously), and whether it runs in Node without a DOM.
3. Verify licences from the actual files. Install or clone candidates into `$TMPDIR/itch-io-console-kit/gg-research/`, never into a project folder.
4. Write probe scripts (in `tools/`) for the top candidates against copies of the two ROMs (copied into scratch). If a C core needs building to WASM and no toolchain is on the machine, say what it would take (emsdk size and time) and probe a prebuilt build if one exists; do not install a large toolchain without noting the disk cost first (stop under 3 GB free).
5. Check `../console-ai-toolkit/game-gear/` and `../../squares-workspace/squares-game-gear/` (read-only) for how they drive Gearsystem and any notes on emulator accuracy for these ROMs (for example the renderer's timing).
6. Write the survey with the recommendation first, then `findings/probe-log.md` and `findings/HANDOFF.md`.

## Tools & MCP

- Node, npm (installs into scratch only). `git clone` is not allowed (no `git`): fetch source archives with `curl` (GitHub tarball URLs) or `npm pack` into scratch instead.
- No Chrome or Safari MCP; Playwright is available if a browser check helps.
- `npx --no-install jbc doc <path>` from the SDK root for the conventions.

## Context — folders to read

- SDK: `CLAUDE.md`, `docs/kit-contract.md`, `src/emulator/adapter.mjs`.
- NES kit: `../itch-io-nes-kit/docs/emulators.md`, `docs/licensing.md`, `src/emulator/`.
- GB kit: `../itch-io-gb-kit/docs/emulators.md`, `docs/licensing.md`, its adapter under `src/`.
- GB research: `dev/20261202-sdk-extract-gb-kit/04-gb-emulator-research/` (plan and findings).
- ROMs and their project: `../../squares-workspace/squares-game-gear/README.md` and `dist/` (read-only).

## Deliverables

- `findings/emulator-survey.md` (recommendation first, candidate table, licence evidence, adapter fit, inlining).
- `findings/probe-log.md` and the probe scripts in `tools/`.
- `findings/HANDOFF.md`: what was done, what is unverified, what the build phase must know.
- `findings/questions.md` only for something only Jason can answer.

## Constraints

- Write only in this phase folder and your scratch under `$TMPDIR/itch-io-console-kit/gg-research/`. `../itch-io-game-gear-kit`, the other kits, the SDK and `../../squares-workspace/` are read-only.
- No `git`. No `rm` of project files (move to `tmp/safe-to-delete/`). Removing your own scratch under the temp dir is fine.
- Keep scratch small; say what you left and its size. Check `df -h /System/Volumes/Data` before any large download or toolchain install; under 3 GB free, stop and say so.
- Markdown paragraphs are one unwrapped line each. Avoid the file names `findings.md` and `results.md`, and `report`, `summary`, `analysis`, `findings` in a file name.
- Do not spawn subagents.

## Time budget

2 hours.

## When done

Return a short message: the recommendation and runner-up with their licences and tiers, whether the top two probed green on both ROMs, the inlining answer for each, anything unverified, and the path to `findings/emulator-survey.md`.
