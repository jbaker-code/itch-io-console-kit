# Plan — 05-gb-kit-build

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names — never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` unless they start with `/` or `..`. This phase folder is `dev/20261202-sdk-extract-gb-kit/05-gb-kit-build`. The kit being built is `../itch-io-gb-kit` (absolute: `/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit`), which exists and is empty.

## Scope / motivation

This repo holds `@codercowboy/console-kit`, the console-agnostic core of the itch.io emulator kits. It has been run against a made-up fixture console and against a copy of the NES kit (`tmp/nes-kit-copy`). This phase builds the first kit that was never part of the original code: a Game Boy kit, for both the original Game Boy (DMG) and Game Boy Color, at `../itch-io-gb-kit`. It wraps one game ROM into a single self-contained HTML file, an itch.io zip and unsigned desktop apps, exactly as the NES kit does, with all shared behaviour coming from the SDK.

It is the SDK's real test. The Game Boy differs from the NES in every fact the SDK was supposed to leave to the kit: a 160 x 144 picture at 10:9, about 59.73 frames per second, a different ROM header, a different look, and an emulator that is WebAssembly rather than plain JavaScript. Where the SDK turns out to assume something NES-shaped, the fix goes into the SDK, with a test, in this phase. Do not work around an SDK gap inside the kit.

The emulator is decided: **binjgb** (MIT), approved by the owner after the phase 04 survey. boytacean is the fallback only if binjgb cannot run the Color ROM correctly; switching needs the orchestrator's agreement, so stop and say so in `findings/questions.md` rather than switching.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The kit is a complete kit folder | `../itch-io-gb-kit/` | the layout in `docs/kit-contract.md` "The kit, at a glance": `package.json` (SDK as a `file:../itch-io-console-kit` dependency, command `gb-itch`), `LICENSE`, `NOTICE`, `bin/gb-itch`, `example/`, `game/`, `src/kit.mjs`, console facts, `src/build/schema.mjs`, `src/build/rom.mjs`, the adapter, `src/shell/entry.mjs`, a Game Boy theme, pad geometry, `src/vendor/binjgb/`. `npm install` exits 0 |
| The kit follows the contract | `../itch-io-gb-kit/src/kit.mjs` | `verifyKit` returns `[]`; `gb-itch doctor` passes on the example; every SDK import goes through the SDK's `exports` map; no file in the kit duplicates an SDK file |
| The emulator is vendored honestly | `../itch-io-gb-kit/src/vendor/binjgb/` | the wasm and glue come from one pinned binjgb commit (666cb0c or later), with the upstream `LICENSE` copied verbatim, a `VERSION` file naming the commit and upstream URL, and a sha256 for each vendored file. How the files were obtained is written down so it can be repeated. Nothing is fetched from the network at build or run time |
| Console facts are the Game Boy's | the adapter constants and the schema | 160 x 144, aspect 10:9 (pixel-exact; add others only if there is a real reason), frame rate about 59.73, the eight buttons (up, down, left, right, a, b, select, start), ROM extensions `.gb` and `.gbc`, one pad |
| The ROM module reads Game Boy headers | `../itch-io-gb-kit/src/build/rom.mjs` | parses title, cartridge type, ROM and RAM size, the Color flag and the header checksum; rejects a file with a bad header checksum or an unsupported cartridge type with a plain message; exports everything in `ROM_EXPORTS`. Unit tests with good and bad fixtures |
| Both ROMs build and play | the built single files | `squares.gbc` (Color) and `squares.gb` (DMG) each build to a single HTML file. In Playwright each boots to the start screen, starts, shows a non-blank picture that changes over time, and responds to a button press (the picture after a press differs from the picture without it). The picture at fixed frame counts matches the adapter run headless in Node on the same ROM and input |
| The single file is self-contained | the built single file | opened from `file://` with the network blocked it makes no requests and plays; the wasm is embedded through the SDK's asset embedding (`shell.assets`), not fetched |
| Sound works | adapter and page | the squares ROMs are silent in every emulator (phase 04 found this), so sound is proven on a ROM that makes sound (phase 04 used `gb-sounds.gbc`, see `../04-gb-emulator-research/findings/probe-log.md` for where it is): non-zero samples from the adapter in Node, and audio reaching the page's audio path in the browser spec, the way the NES copy's probe-ROM audio test does it. If no such ROM may be copied into the kit, generate a tiny test ROM or read it from its source path in the test and skip by name when absent |
| The build is deterministic | the kit | two `build:single` runs give the same sha256; `build:check` says fresh |
| The itch.io package works | the itch zip | `build:itch` exits 0, `gb-itch itch verify` passes all its checks, two builds give the same zip hash. The game also plays when the page is loaded inside an iframe with the sandbox and headers itch uses (a local Playwright test; see the jbc itch.io convention). The picture sits correctly in the itch frame: if the SDK's fixed frame boxes (384 x 360 and 512 x 480, sized for the NES) letterbox or distort a 10:9 picture, fix that in the SDK so the kit supplies or derives its sizes |
| The desktop app works | Electron | `build:electron:mac` builds, and `npm run test:electron` passes on the host zip with the others skipped by name. WebAssembly must instantiate under the Electron app's content security policy; if the policy blocks it, change the SDK's policy in the narrowest way that works and say what changed |
| The kit has its own tests | `../itch-io-gb-kit/src/tests/` | unit, browser and Electron suites modelled on the NES copy's kit-side tests (not the fixture's), green, counts verbatim. Includes the storage prefix `gb-itch` pinned by a test |
| The kit is documented | `../itch-io-gb-kit/README.md`, `CLAUDE.md`, `docs/` | a reader can install, drop a ROM in `game/`, build and publish from the README alone; the licence statement names binjgb and its licence; `docs/config-guide.md` is the generated one; commands in the README run as written |
| SDK gaps found here are fixed in the SDK | project root `src/`, `findings/sdk-changes.md` | each SDK change is console-neutral, has a test in the SDK suite, and is reflected in `docs/kit-contract.md` where it changes the contract. SDK `npm test`, `test:browser`, `test:electron` green afterwards |
| The NES copy still works | `tmp/nes-kit-copy` | after the last SDK change: `npm test` and `npm run test:browser` green in the copy, and `build:single` there still gives a working build (say whether the sha256 changed from `661b3c7d…9ece` and why) |
| Nothing else was touched | `../itch-io-nes-kit`, `../../squares-workspace` | the NES kit matches `../01-nes-copy-baseline/findings/nes-kit-original-manifest.txt` (`../01-nes-copy-baseline/tools/manifest.mjs`); the squares folders are only read |

## Task / method

The roles run in this order: planner, builder, test-writer, documentarian, verifier.

1. **Planner.** Read the SDK contract (`docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`), the fixture console (`src/tests/fixtures/console/`), the rewired NES copy (`tmp/nes-kit-copy`) and the section "What a new console kit needs" in `../03-nes-copy-consume/findings/HANDOFF.md` (and that phase's verifier verdict, if present, for corrections to it). Read the emulator evidence in `../04-gb-emulator-research/findings/emulator-survey.md` and `probe-log.md`, and the working probe `../04-gb-emulator-research/tools/probe-binjgb.mjs`. Write `findings/build-plan.md`: the kit's file list, the adapter design (how binjgb's API maps to each adapter member, how the wasm is instantiated in the page from an embedded asset and in Node from disk, how frames, audio and input cross the boundary), the header rules for `rom.mjs`, the theme and pad, the test list, and every place you expect the SDK to need a change. Settle these before the builder starts, by experiment where an experiment is cheap: (a) does a browser allow this wasm to be compiled the way the adapter needs (size limits on synchronous compile, so whether `createAdapter` must be async, which `boot()` already tolerates); (b) does the SDK's Electron content security policy allow WebAssembly; (c) does itch's iframe; (d) how Node gets the wasm, given the SDK calls `createAdapter` with no assets there.
2. **Builder.** Build the kit to the plan. Get the files in this order so each step is checkable: vendored emulator and a Node smoke run, `rom.mjs` and schema, the adapter (Node first, then the page), manifest and entry, theme and pad, `doctor`, `build:single`, then itch, then Electron. Use `squares.gbc` as the example game in `example/` (copy the ROM in; a kit cannot depend on a path outside itself), and make `squares.gb` buildable too (a second example folder or a test fixture). Write the kit-side tests that prove your own work as you go; the test-writer deepens them.
3. **Test-writer.** Bring the kit's suites up to what the NES copy has, adapted to the Game Boy: read `../03-nes-copy-consume/findings/test-reconciliation.md` for which tests belong to a kit. Add the tests in the Definition of Done that the builder did not write, and SDK tests for any SDK change that lacks one.
4. **Documentarian.** Write the kit's README, `CLAUDE.md` and `docs/` (model them on the NES copy's, in the owner's voice), update the SDK docs for any contract change, and add to the SDK's `docs/kit-contract.md` whatever a second kit author would have needed and did not find.
5. **Verifier.** Walk the Definition of Done row by row against the built kit.

Each role appends its own section to `findings/HANDOFF.md` (the documentarian may use `findings/HANDOFF-documentarian.md` if it runs alongside another role).

## Tools & MCP

- Node (the VM has it), `npm`, Playwright (`@playwright/test` 1.65.0, pinned in the SDK and in the kit), Electron 45.0.0 and electron-builder 25.1.8 for the desktop build. Web testing is Playwright only, not a Chrome or Safari MCP.
- The SDK CLI through the kit's own bin: `node bin/gb-itch <suite> <verb>` in `../itch-io-gb-kit`.
- The owner's conventions, read before designing or writing: from the project root, `npx --no-install jbc doc conventions/project-structure/code-design.md`, `.../test-design.md`, `.../testing.md`, `.../repo-layout.md`, `conventions/build-and-ship/README.md` and `conventions/build-and-ship/itch-io.md` and `electron.md`, `conventions/project-structure/documentation-standards/README.md`. Prose in README and docs: `jason-voice/jason-voice-instructions.md`, checked against `jason-voice/jason-voice-antipatterns.md`.
- `../01-nes-copy-baseline/tools/manifest.mjs` for the untouched-NES-kit check.
- No git. No `rm`: move unwanted files to `tmp/safe-to-delete/` at the project root.

## Context — folders to read

- This folder, and `../00-epic-plan/epic-plan.md` (standing rules) and `../00-epic-plan/decisions.md`.
- Project root `README.md`, `CLAUDE.md`, `docs/`, `src/tests/fixtures/console/`.
- `tmp/nes-kit-copy/`: the one real kit that exists. The best template for file shapes, tests and docs.
- `../03-nes-copy-consume/findings/HANDOFF.md`, `sdk-changes.md`, `kit-inventory.md`, and `verifier-r1-v1-verdict.md` if present.
- `../04-gb-emulator-research/findings/` and `tools/`.
- The ROMs, read-only: `../../squares-workspace/squares-gb/dist/squares.gbc` and `squares.gb`.
- Known open points this phase is expected to hit (from phases 02 and 03): `createAdapter` gets no assets in Node; the doctor's check ids and `constants.mappers` keep NES-flavoured words (leave the names, fill `mappers` with supported cartridge-type values, do not rename SDK API in this phase); the itch frame boxes are NES-sized; a one-pad console and the `keymap.player2` config; `romCheck.presses` and `skipColumns` defaults; `itch.titleFrame`.

## Deliverables

- The kit at `../itch-io-gb-kit/`, complete as the Definition of Done describes, with built outputs reproducible by its npm scripts (no desktop zips left in the kit: Electron packages are built under `os.tmpdir()` only, as the SDK does).
- SDK changes with tests and doc updates at the project root.
- In this phase folder: `findings/build-plan.md` (planner), `findings/sdk-changes.md`, `findings/HANDOFF.md`, `findings/questions.md`, the verifier's `findings/verifier-r1-v1-verdict.md`, and any comparison tools in `tools/`.
- In `findings/HANDOFF.md`, a section "What the Game Gear kit should expect": what was harder than the docs suggested, for whoever builds the next kit.

## Constraints

- Write boundary: this phase folder; `../itch-io-gb-kit/`; the project root's `src/`, `docs/`, `README.md`, `CLAUDE.md`, `package.json` and lockfile (SDK gaps only, each recorded in `findings/sdk-changes.md`); `tmp/nes-kit-copy/` only where an SDK contract change forces a matching edit, recorded; `tmp/safe-to-delete/`; `os.tmpdir()` scratch.
- `../itch-io-nes-kit` and `../../squares-workspace/**` are strictly read-only: no install, build, test or write there.
- The SDK stays console-neutral: no Game Boy facts in the SDK's `src/` outside `src/tests/`, and the rules in the project `CLAUDE.md` hold. Do not copy SDK source into the kit.
- The kit is in the permissive licence tier, like the NES kit: use the same licence for the kit's own code as `tmp/nes-kit-copy/LICENSE`, and keep binjgb's MIT text with the vendored files and in what ships. If a vendored file turns out to contain anything not covered by binjgb's licence (a boot ROM, third-party code), stop and write it in `findings/questions.md`.
- Do not weaken a test to make it pass.
- This VM: the screen is locked, so the first animation frame arrives up to about 30 s after a window or page opens; give waits on first frames a long timeout as the NES copy's specs do. An Electron suite takes about 4 minutes and needs the host zip built first; never run two Electron suites at once. Check `df -h /System/Volumes/Data` before heavy runs; under 3 GB free, stop and say so. Keep scratch small and say what you left in `os.tmpdir()`.
- The shared volume is slow and flaky under heavy file churn: builds and test scratch go under `os.tmpdir()`, and tests must not copy the whole kit per test.
- Markdown paragraphs are one unwrapped line each. Never name a file `findings.md` or `results.md`.
- Do not start background commands that outlive your final reply, and report once.

## Time budget

Planner 1 hour. Builder 4 hours. Test-writer 2 hours. Documentarian 1.5 hours. Verifier 2 hours.

## When done

Reply with: what you built or checked, the suite counts in the kit, in the SDK and in the NES copy (verbatim, with the commands), whether both ROMs build and play, the state of sound, itch and Electron, each SDK change made and why, anything in the Definition of Done not met or not verified, and open questions. Point at `findings/HANDOFF.md` for the rest.

## Rulings on the build plan (orchestrator, 2026-12-02)

`findings/build-plan.md` (planner r1) is accepted as the design. Where it and this plan disagree, this plan's Definition of Done wins. Rulings on `findings/questions.md`:

1. Vendor the prebuilt `docs/binjgb.wasm` from the pinned commit and swap left and right in the adapter. Pin the swap with the hard-panned generated ROM test, and state in `VERSION` that the wasm was built at f7af6ea and why the swap exists, so a later rebuild knows to remove it. No Emscripten rebuild in this phase.
2. One display aspect, `10:9`.
3. Battery saves and the MBC3 clock are out of scope. Say so plainly in the kit's README and docs (a game that saves to cartridge RAM loses the save on reload), and record it in `findings/HANDOFF.md` as a future SDK feature with the binjgb functions that would back it.
4. No copy of `gb-sounds.gbc`; tests generate the tone ROM.
5. Repo URL: use the planner's guess, modelled on the NES kit's, and list it in `findings/questions.md` as needing the owner's confirmation.
6. HuC1 stays unsupported until a test passes.
7. The first real Electron launch of a WebAssembly kit happens in this phase: the builder runs `build:electron:mac` and `test:electron` in the kit.
8. Read `../03-nes-copy-consume/findings/verifier-r1-v1-verdict.md` before starting; anything it says is wrong in the SDK or in "What a new console kit needs" overrides the build plan.

SDK changes S1 (Electron CSP test), S3 (docs) and S7 (sandbox argument on the cross-origin helper) are approved. S2 (integer scale in the itch frame): look at the generated itch images first; make the change only if the 2.4x picture is visibly uneven, and keep it console-neutral. S4 is skipped. S5 and S6 are checks.
