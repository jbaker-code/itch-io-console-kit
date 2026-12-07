# Plan — 02-gg-kit-build

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names, never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` (the SDK, `@codercowboy/console-kit`) unless they start with `/` or `..`. This phase folder is `dev/20261203-gg-kit/02-gg-kit-build`. The kit being built is `../itch-io-game-gear-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-game-gear-kit`), which exists and is empty.

## Scope / motivation

The SDK holds the console-agnostic core of the itch.io emulator kits. Two kits stand on it: the NES kit (`../itch-io-nes-kit`, jsnes, pure JavaScript, ported onto the SDK today) and the Game Boy kit (`../itch-io-gb-kit`, binjgb as WebAssembly). This phase builds the third: a Game Gear kit at `../itch-io-game-gear-kit` that wraps one Game Gear ROM into a single self-contained HTML file, an itch.io zip and unsigned desktop apps, with all shared behaviour from the SDK. The example game is the squares Game Gear ROM.

The emulator is decided (orchestrator decision d4, from phase 01): **mohrt/mastersystem** at commit `f283b3cfc37afc6e748dc8a203c0c04dc46c27fb`, MIT, pure TypeScript bundled by esbuild into one ES module (87,935 bytes). Sandopolis (MIT, about 6 MB wasm) is the fallback only if mastersystem cannot play these ROMs correctly; switching needs the orchestrator, so stop and write it in `findings/questions.md` rather than switching. Phase 01's `findings/HANDOFF.md` section "What the build phase must know" is binding input (vendoring recipe, ROM validation, the 160 x 144 window, power cycle, audio draining, pad bits, constants, title frame and presses).

Where the SDK turns out to assume something NES- or Game Boy-shaped, the fix goes into the SDK, with a test, in this phase. Do not work around an SDK gap inside the kit, and keep the SDK free of Game Gear facts.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The kit is a complete kit folder | `../itch-io-game-gear-kit/` | the layout in the SDK's `docs/kit-contract.md` "The kit, at a glance", matching the Game Boy kit's shape: `package.json` (SDK as `file:../itch-io-console-kit`, command `gg-itch`, licence Apache-2.0 like the other kits), `LICENSE`, `NOTICE`, `bin/gg-itch`, `example/`, `game/`, `src/kit.mjs`, console facts, `src/build/schema.mjs`, `src/build/rom.mjs`, the adapter under `src/emulator/`, `src/shell/entry.mjs`, a Game Gear theme, pad geometry, `src/vendor/mastersystem/`. `npm install` exits 0 |
| The kit follows the contract | `src/kit.mjs` | `verifyKit` returns `[]`; `gg-itch doctor` passes on the example; every SDK import goes through the SDK's `exports` map; no kit file duplicates an SDK file |
| The emulator is vendored honestly and repeatably | `src/vendor/mastersystem/` and a vendor script | the bundle is built from the pinned commit with a pinned esbuild version, with the upstream `LICENSE` verbatim, a `VERSION` file (commit, upstream URL, esbuild version, why it is a bundle), and a sha256 per vendored file. A script under `scripts/` (like the Game Boy kit's `scripts/vendor-binjgb.mjs`, with its scratch through the SDK's `scratchDir`) repeats it: fetches the source tarball by `curl`, runs esbuild in scratch (not a kit dependency), checks the sha256, moves old files aside. Nothing is fetched at build or run time |
| Console facts are the Game Gear's | adapter constants, schema | 160 x 144, a display aspect chosen with evidence (decision recorded), frame rate 59.9227, the seven buttons (up, down, left, right, 1, 2, start; key names that work as config keys), ROM extension `.gg`, one pad |
| The ROM module reads Game Gear ROMs | `src/build/rom.mjs` | validates the file before `load` (mastersystem accepts anything): size rules, the `TMR SEGA` header at its standard offsets, the region code saying Game Gear, the header checksum where the header declares one; rejects bad files with a plain message; exports everything in `ROM_EXPORTS`. Unit tests with good and bad fixtures |
| Both ROMs build and play | the built single files | `100-squares.gg` (the example, copied into `example/`) and `square-lab.gg` (buildable as a test fixture or second example) each build to a single HTML file. In Playwright each boots, starts, shows a non-blank picture that changes over time, and responds to a press (picture after a press differs from without). The picture at fixed frame counts matches the adapter run headless in Node on the same ROM and input |
| The single file is self-contained | the built single file | from `file://` with the network blocked it makes no requests and plays |
| Sound works | adapter and page | the squares ROMs are silent, so sound is proven on a generated tone ROM (phase 01's `tools/` has the generator): non-zero samples from the adapter in Node, stereo panning as the ROM asks, and audio reaching the page's audio path in the browser spec |
| The build is deterministic | the kit | two `build:single` runs give the same sha256; `build:check` says fresh |
| The itch.io package works | the itch zip | `build:itch` exits 0, `gg-itch itch verify` passes all its checks (with the kit's own `itch.titleFrame` and `romCheck.presses`: phase 01 found the game ignores early presses), two builds give the same zip hash; the game plays inside an iframe with itch's sandbox and headers (`startCrossOrigin`); the picture sits correctly in the itch frame boxes |
| The desktop app works | Electron | `build:electron:mac` builds and `npm run test:electron` passes on the host zip, others skipped by name |
| The kit has its own tests | `src/tests/` | unit, browser and Electron suites modelled on the Game Boy kit's kit-side tests, green, counts verbatim; the storage prefix `gg-itch` pinned by a test; the scratch rule held by a test (the verifier of the NES port found no kit test catches a scratch path written straight to the temp dir or a `path.resolve(os.tmpdir())` cleanup guard; if the right home is an SDK-exported check, add it to the SDK with a test and use it here) |
| The kit is documented | `README.md`, `CLAUDE.md`, `docs/` | a reader can install, drop a ROM in `game/`, build and publish from the README alone; the licence statement names mastersystem and MIT; `docs/config-guide.md` generated; README commands run as written; the README says the SDK folder must sit beside the kit; unverified things marked **(unverified)** with the command that settles them |
| SDK gaps are fixed in the SDK | project root `src/`, `findings/sdk-changes.md` | each change console-neutral, tested in the SDK suite, reflected in `docs/kit-contract.md` where it changes the contract; SDK `npm test`, `test:browser`, `test:electron` green afterwards |
| The other kits still work | `../itch-io-nes-kit`, `../itch-io-gb-kit` | after the last SDK change: `npm test` and `npm run test:browser` green in both (run only, no edits unless an SDK contract change forces one, recorded); counts against NES 109 / 37 and GB 150 / 54 |
| Nothing else was touched | `../../squares-workspace` | only read |

## Task / method

Roles run in order: planner, builder, test-writer, documentarian, verifier. Each appends its own section to `findings/HANDOFF.md` (the documentarian may use `findings/HANDOFF-documentarian.md`).

1. **Planner.** Read the SDK contract (`docs/kit-contract.md`, section 16 too, `docs/technical.md`, `docs/source-layout.md`), the Game Boy kit (`../itch-io-gb-kit`, the closest model: file shapes, tests, docs, vendor script) and its build phase findings (`dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/`: `build-plan.md`, `HANDOFF.md` and its "What the Game Gear kit should expect", `sdk-changes.md`, `verifier-r1-v1-verdict.md`), the NES kit (pure-JavaScript emulator, the closest model for how a JS core is folded), and phase 01 of this epic (`../01-gg-emulator-research/findings/`: `emulator-survey.md`, `probe-log.md`, `HANDOFF.md`, `questions.md`, and `tools/`). Write `findings/build-plan.md`: the kit's file list, the adapter design (each adapter member mapped to mastersystem's API), the `rom.mjs` header rules, the theme and pad (Game Gear shape: d-pad left, 1 and 2 right, Start), the vendor script, the test list, and every expected SDK change. Decide and record, with evidence, in `findings/decisions.md` (one entry per decision, a line each on what and why, for the owner to review): the display aspect (square versus about 8:7, phase 01 question 3), the button key names (`1`/`2` versus names like `one`/`two`), the scope (battery saves, Master System ROMs, the Gear-to-Gear link: in or out), the repo URL guess, and anything else the owner would want to see. Settle cheap questions by experiment before the builder starts.
2. **Builder.** Build the kit to the plan, in checkable order: vendor script and vendored bundle with a Node smoke run, `rom.mjs` and schema, the adapter (Node, then page), manifest and entry, theme and pad, `doctor`, `build:single`, itch, Electron. Copy `100-squares.gg` into `example/` (a kit cannot depend on a path outside itself) and make `square-lab.gg` buildable. Write the tests that prove your own work as you go. SDK changes with tests, recorded in `findings/sdk-changes.md`.
3. **Test-writer.** Bring the kit's suites up to the Game Boy kit's, adapted to the Game Gear; add the DoD tests the builder did not write (scratch-rule guard included); SDK tests for any SDK change lacking one; show each new test fails without what it guards (in a scratch copy, not by editing the source).
4. **Documentarian.** The kit's README, `CLAUDE.md` and `docs/` (modelled on the Game Boy kit's, in the owner's voice); SDK docs for any contract change, plus anything a third kit author needed and did not find; the SDK `CLAUDE.md` status line mentions the Game Gear kit.
5. **Verifier.** Walk the Definition of Done row by row against the built kit, running every check itself.

## Tools & MCP

- Node, npm, Playwright (`@playwright/test` 1.65.0), Electron 45.0.0, electron-builder 25.1.8. Web testing is Playwright only, no Chrome or Safari MCP.
- The SDK CLI through the kit's bin: `node bin/gg-itch <suite> <verb>`.
- esbuild for the vendor bundle: run with `npx --yes esbuild@<pinned>` inside scratch, never added to a project's dependencies.
- Phase 01 probe scripts in `../01-gg-emulator-research/tools/` (copy into this phase's `tools/` to change one).
- The owner's conventions, read before designing or writing (from the SDK root; `jbc` is not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `.../test-design.md`, `.../testing.md`, `.../repo-layout.md`, `conventions/build-and-ship/README.md`, `conventions/build-and-ship/itch-io.md`, `conventions/build-and-ship/electron.md`, `conventions/project-structure/documentation-standards/README.md`; prose in `jason-voice/jason-voice-instructions.md`, checked against `jason-voice/jason-voice-antipatterns.md`.

## Context — folders to read

- This folder and `../00-epic-plan/` (`epic-plan.md` standing rules, `decisions.md`).
- `../01-gg-emulator-research/findings/` and `tools/`.
- SDK: `README.md`, `CLAUDE.md`, `docs/`, `src/tests/fixtures/console/`.
- `../itch-io-gb-kit/` (model kit) and `dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/`.
- `../itch-io-nes-kit/` (pure-JavaScript emulator model) and `dev/20261203-nes-kit-port/01-port/findings/verifier-r1-verdict.md` (the scratch-rule test gap).
- ROMs, read-only: `../../squares-workspace/squares-game-gear/dist/100-squares.gg`, `square-lab.gg`; their README for how the game behaves.

## Deliverables

- The kit at `../itch-io-game-gear-kit/`, complete as the Definition of Done describes, built outputs reproducible by its npm scripts (no desktop zips left in the kit: Electron packages are built under the OS temp dir as the SDK does).
- SDK changes with tests and doc updates at the project root.
- In this phase folder: `findings/build-plan.md`, `findings/decisions.md`, `findings/sdk-changes.md`, `findings/HANDOFF.md`, `findings/questions.md`, the verifier's `findings/verifier-r1-verdict.md`, tools in `tools/`.
- In `findings/HANDOFF.md`, a section "What the next kit should expect".

## Constraints

- Write boundary: this phase folder; `../itch-io-game-gear-kit/`; the SDK's `src/`, `docs/`, `README.md`, `CLAUDE.md`, `package.json` and lockfile (SDK gaps only, each in `findings/sdk-changes.md`); `../itch-io-nes-kit` and `../itch-io-gb-kit` only where an SDK contract change forces a matching edit, recorded (running their suites is fine); scratch under `$TMPDIR/<project folder>/`.
- `../../squares-workspace/**` strictly read-only.
- The SDK stays console-neutral: no Game Gear facts in its `src/` outside `src/tests/`; the rules in the SDK `CLAUDE.md` hold. Do not copy SDK source into the kit.
- Licence: the kit's own code Apache-2.0 like the other kits; mastersystem's MIT text kept with the vendored bundle and in what ships. If the bundle turns out to contain anything not covered by that licence, stop and write it in `findings/questions.md`.
- No `git`. No `rm` of project files: move to that project's `tmp/safe-to-delete/`.
- Do not weaken a test to make it pass.
- This VM: the screen is locked, so the first frame can take about 30 s; give first-frame waits long timeouts as the other kits do. An Electron suite takes about 4 minutes and needs the host zip built first; never run two Playwright or Electron suites at once. Check `df -h /System/Volumes/Data` before heavy runs; under 3 GB free, stop and say so.
- The shared volume is flaky under heavy churn: builds and test scratch go under the OS temp dir; tests do not copy the whole kit per test.
- Markdown paragraphs are one unwrapped line each. Never name a file `findings.md` or `results.md`, or put `report`, `summary`, `analysis`, `findings` in a file name.
- Do not spawn subagents. Do not start background commands that outlive your final reply; report once.

## Time budget

Planner 1 hour. Builder 4 hours. Test-writer 2 hours. Documentarian 1.5 hours. Verifier 2 hours. Builder retries 5.

## When done

Reply with: what you built or checked, the suite counts in the kit, the SDK, the NES kit and the Game Boy kit (verbatim, with commands), whether both ROMs build and play, the state of sound, itch and Electron, each SDK change and why, each decision recorded in `findings/decisions.md`, anything not met or not verified, and open questions. Point at `findings/HANDOFF.md` for the rest.

## Rulings on the build plan (orchestrator, 2026-12-03)

`findings/build-plan.md` (planner r1) is accepted as the design. Where it and this plan disagree, this plan's Definition of Done wins. The planner's decisions D1 to D18 stand as written in `findings/decisions.md` (mirrored for the owner in tpm task #1000). On `findings/questions.md`, the train proceeds on every default: (1) the example ROM is stated as MIT with the linked parts listed in NOTICE; (2) aspect `10:9` default with `4:3` offered; (3) repo URL `jbaker-code/itch-io-game-gear-kit`, flagged as a guess in the kit's docs; (4) Master System ROMs, battery saves and the link stay out, Codemasters and Korean mappers refused; (5) a copier-header ROM is refused.

SDK changes: S1 (exported `src/tests/lib/source-audit.mjs` with the delete audit and a new scratch-rule audit, the SDK's `cleanup-guards.test.mjs` using it, the kit calling it from its own test) is approved and required: it must fail on the NES port verifier's mutations M3 and M4 (a scratch path straight to the temp dir; a `path.resolve(os.tmpdir())` cleanup guard), shown in a scratch copy. The NES and GB kits may adopt it later; do not edit them for it in this phase. S2 is skipped (not needed for this kit). S3 (`itch.titleButton`) only if `itch.titleFrame: 100` cannot be made to pass `itch verify` check 3 in the page; record which happened.

The vendored bundle is rebuilt by the kit's script with esbuild 0.28.2 and the repo root as the working folder (D15); pin the resulting sha256 and say in `VERSION` that a different esbuild version may change the bytes.

## Rulings on builder r1 (orchestrator, 2026-12-03)

Builder r1 is accepted (`findings/HANDOFF.md` builder section). Its decisions B1 to B5 stand. On `findings/questions.md`: (6) change `itch.titleFrame` to 80 and its pin in `kit.test.mjs` (owner-review subtask d15), then show `itch verify` check 3 passes and that its Start press lands while the intro is still without input (re-run `tools/r1-check3-window.mjs` or equivalent); (7) no change, the lab starts white by design until button 2; (8) leave `../itch-io-gb-kit` alone, filed for later. The SDK comment-only edits the builder made after its suite runs must be covered by a fresh full SDK `npm test` in the test-writer's final runs.

## Rulings on documentarian r1 (orchestrator, 2026-12-03)

Accepted. Question 9: no separate example-ROM licence file in this phase; NOTICE covers it (owner-review subtask d19). Question 10 is d18 (stereo in the page stays unverified, no SDK change here). The stale `titleFrame: 100` mentions in `findings/sdk-changes.md` S3 and builder question 6 are the builder's record; the manifest and tests say 80 (d15).

## Rulings on verifier r1 (orchestrator, 2026-12-03)

Verifier r1: PASS with concerns (`findings/verifier-r1-verdict.md`). One bug-fixer round (sonnet) fixes the cheap, kit-only concerns: C1 (four untrue doc statements: the lab's first picture, the Electron test's press, the first-frame wait, the README timings, which should be stated as rough and measured on this VM or dropped), C2 (Game Boy leftovers: the lab fixture's `itch-listing.md` text and script pointer, the `gb(...)` helper name in `itch-package.spec.mjs`, the "Menu button" in the example privacy text), C9 (the checksum warning's doctor label, the `vendor verify` message if the kit can say it differently without an SDK change, the `tmp/safe-to-delete` folder named in the kit `CLAUDE.md`), and C4 as a README note (the two `file:` tooling devDependencies dangle for a stranger; install still exits 0). Not in this round, filed as follow-ups (owner-review subtasks in task #1000): C3 (scratch audit spellings not caught), C5 (the kit's modified copy of the SDK's browser `page.mjs` helper and the no-copy test's blind spot), C6 (SDK Electron `save` launch flake), C8 (test gaps: canvas-level parity in `boot.spec`, a no-press control for check 3, itch headers). C7 is d19.
