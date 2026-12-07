# Plan — 04-gb-emulator-research

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names — never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` unless they start with `/` or `..`. This phase folder is `dev/20261202-sdk-extract-gb-kit/04-gb-emulator-research`.

## Scope / motivation

The NES kit wraps a homebrew ROM in a JavaScript emulator (jsnes) and ships it as one self-contained HTML file for itch.io, plus Electron desktop apps. A Game Boy kit is being built the same way, for both original Game Boy (DMG) and Game Boy Color ROMs. It needs an emulator to sit behind the same adapter interface jsnes sits behind today. Which emulator is picked decides the kit's licence, how the build inlines it, and how well the game plays, so Jason will choose from this research. Nothing is to be vendored or built into a kit in this phase.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The realistic candidates are covered | `findings/emulator-survey.md` | at least five candidates, including binjgb, WasmBoy and at least one pure-JavaScript core; any well-known candidate left out is named with the reason |
| Every licence is verified from source | the survey, a "licence evidence" section | for each candidate: the licence name, the path and URL of the LICENSE file or manifest it was read from, the version or commit, and a quoted line; licences of bundled third-party parts (boot ROMs, audio libs) noted |
| Each candidate is judged against the adapter | the survey, one row per candidate | for each of `load`, `reset`, `frame`, `pixels`, `audioSamples`, `button`, `constants`: how the emulator's API would provide it, or that it cannot |
| The top candidates are proven, not just read about | `tools/` probe scripts and `findings/probe-log.md` | for at least the top two: a Node script loads `squares.gbc` and `squares.gb` headless, runs a few hundred frames, and reports a non-blank framebuffer (pixel hash, distinct colour count) and non-silent audio samples; exact commands and output recorded |
| The inlining question is answered | the survey | for each top candidate: is it ES modules, a UMD bundle, or WASM; can it be folded into a single HTML file with no network fetch (WASM as base64 is acceptable; say what size); does it need SharedArrayBuffer, workers or cross-origin isolation, which itch.io's iframe may not allow |
| There is a recommendation Jason can act on | top of the survey | one recommended emulator, a runner-up, the licence tier each puts the kit in (A permissive, B copyleft), and the conditions under which the runner-up would be the better pick |

## Task / method

1. Read the adapter interface and the jsnes implementation of it so the judging criteria are concrete: `../itch-io-nes-kit/src/emulator/adapter.mjs`, `jsnes-adapter.mjs`, `nes.mjs`, and the kit's `docs/emulators.md` and `docs/licensing.md` (the model for how an emulator choice and its licence tier are written up). Also read how the single-file build folds modules: `../itch-io-nes-kit/src/build/inline.mjs` header comment, and `dev/20261202-initial-version/plan.md` sections 3b and 4.
2. Survey candidates on npm and GitHub. Consider accuracy for DMG and CGB, maintenance state, size, API shape (can it be stepped one frame at a time and expose a framebuffer and audio samples synchronously, the way the adapter needs), and whether it runs in Node without a DOM.
3. Verify licences from the actual files. Install candidates into `os.tmpdir()` scratch, not into this repo.
4. Write probe scripts for the top candidates against the two ROMs at `../../squares-workspace/squares-gb/dist/squares.gbc` and `squares.gb` (read-only; copy them into scratch).
5. Check whether `../gb-sounds` or `../console-ai-toolkit` (sibling projects) already use a Game Boy emulator from JavaScript; if one does, note which and how it has behaved.
6. Write the survey with the recommendation first.

## Tools & MCP

- Node, npm, and web search/fetch for reading upstream repos and LICENSE files. Read the real page or file; do not state a licence from memory.
- Playwright only if a candidate cannot run headless in Node and must be probed in a browser.
- No git. No `rm`; move unwanted files to `tmp/safe-to-delete/` at the project root.

## Context — folders to read

- This folder, and `../00-epic-plan/epic-plan.md` (standing rules).
- `../../../../itch-io-nes-kit/src/emulator/`, `docs/emulators.md`, `docs/licensing.md`. Read-only.
- `../../20261202-initial-version/plan.md` sections 3b, 4 and 5.

## Deliverables

- `findings/emulator-survey.md`, `findings/probe-log.md`, `findings/HANDOFF.md`, probe scripts in `tools/`.
- Standing: a short TLDR at the top of `findings/HANDOFF.md`; tool feedback if any tool got in the way.

## Constraints

- Write only inside this phase folder, plus `os.tmpdir()` scratch. Do not create or change anything in `../itch-io-gb-kit`, `src/` here, or any sibling project.
- Keep scratch under 1 GB and say in the handoff where it is so it can be cleared.
- Nothing here is legal advice; the survey reports what the licence files say.

## Time budget

2 hours.

## When done

Reply with: the recommendation and runner-up, each one's licence and tier, whether both ROMs ran headless on each, and the main risk with the recommended choice. Point at `findings/emulator-survey.md` for the rest.
