# Plan — 02-sdk-extract

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names — never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` unless they start with `/` or `..`. This phase folder is `dev/20261202-sdk-extract-gb-kit/02-sdk-extract`.

## Scope / motivation

The NES itch.io kit wraps a ROM in an emulator and builds a single HTML file, an itch.io zip and Electron apps. About five-sixths of it knows nothing about the NES. This phase lifts that part into this repo as an npm package, `@codercowboy/console-kit`, so that a Game Boy kit and later a Game Gear kit can depend on it and supply only their console-specific pieces. The design is already written: `dev/20261202-initial-version/plan.md` (who owns what, the four seams, licensing) and `dev/20261202-initial-research/carve-map.md` (every NES-kit file and where it goes). This phase implements that design. It does not redesign it; where the design turns out wrong against the real code, record the deviation and the reason in `findings/deviations.md`.

The source to copy from is `tmp/nes-kit-copy/src` (a verified copy of the NES kit; identical to `../itch-io-nes-kit/src`). Copy files out of it. Do not change anything in `tmp/nes-kit-copy` in this phase (the next phase rewires it), and never touch `../itch-io-nes-kit`.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The package exists and is importable | `package.json` (name `@codercowboy/console-kit`, `"type": "module"`, Apache-2.0, an `exports` map, `engines.node >=20.11`), `LICENSE`, `NOTICE` | from a scratch dir under `os.tmpdir()`, a project that depends on this repo by `file:` path can `import` the boot function, the adapter interface, the build library and the dispatcher factory through the `exports` map |
| Every carve-map row marked SDK or SDK (generalise) is carried out | `src/**`, `findings/carve-ledger.md` (one line per carve-map row: done, or deviated with reason) | the ledger has no row left open; every file it names exists |
| Seam 3a: the shell takes the adapter by injection | `src/shell/boot.mjs` | no file under `src/shell/` imports an emulator or adapter implementation; a boundary test enforces it |
| Seam 3b: the inliner folds across the package boundary | `src/build/inline.mjs` | a test folds an entry module that lives in a kit-shaped fixture directory and imports the SDK by its package name; any other bare specifier is still refused with a clear message |
| Seam 3c: the CLI is a factory | `src/tools/` dispatcher factory and suite routers | a fixture `bin` built with the factory prints help under its own command name and dispatches a real verb |
| Seam 3d: naming is neutral | all of `src/` | the two commands in `findings/build-plan.md` section 5.3 print nothing outside files the carve ledger lists as deliberate; DOM ids, storage prefix, CSS custom properties, globals and inliner tokens all use the one neutral prefix |
| Per-kit inputs come in by injection | config, doctor, rom-check, notices, controller diagram | the SDK imports no `schema.mjs`, `rom.mjs`, theme CSS, pad geometry, console facts or emulator of its own; each is passed in by the kit, and `docs/` states the contract for each |
| The SDK has no emulator and no runtime dependency on one | `package.json` | `dependencies` holds no emulator; `jsnes` appears nowhere in `package.json` or the lockfile |
| The SDK has its own regression suite | `src/tests/unit/`, `src/tests/browser/`, `src/tests/electron/`, a fixture console under `src/tests/fixtures/` | `npm test` green; `npm run test:browser` green against a single file built from the fixture console; Electron suite green or, if it cannot run here, the exact reason recorded. Counts reported verbatim |
| Tests carried over from the NES kit still test what they tested | `findings/test-ledger.md` | one line per NES-kit test file: moved to the SDK, left for the kit (console-specific), or dropped with reason. No assertion weakened to make it pass without a note saying so |
| The build still works end to end | fixture console | single file and itch zip build from the fixture console through the SDK's own CLI factory; the built single file is deterministic (two builds, same sha256) |
| The package is documented | `README.md`, `CLAUDE.md`, `docs/` | README says what the package is, the licence, and how a kit consumes it; `docs/kit-contract.md` lists everything a kit must supply, with the exact shape of each; `docs/source-layout.md` maps the tree. Every command shown has been run |

## Task / method

The team runs in this order, each handing on through `findings/HANDOFF.md` (one rolling file; add a dated section, never overwrite another role's section).

1. **Planner.** Read the design docs and the real code, then write `findings/build-plan.md`: the target directory tree for this repo; the `exports` map; the exact signature of each injection point (boot options, the inliner's allowed roots, the dispatcher factory, how the config, doctor and rom-check engines receive the kit's schema and rom module, how the controller diagram receives pad geometry, how a theme is selected); the neutral prefix and the full rename table (old name to new name, with every file each occurs in); the design of the fixture console the SDK's tests run against; the order of work for the builder in steps that each leave the tree runnable; and the split of the NES kit's tests into SDK and kit. Settle every question the builder would otherwise have to stop and ask. Things to decide and justify:
   - The fixture console. The SDK ships no emulator, so its tests need a stand-in: a small fake adapter (deterministic frames and audio, a few buttons) with its own tiny schema, rom module, theme and pad geometry, living under `src/tests/fixtures/`. It must be enough to build and boot a single file in a browser.
   - How the dev server, Electron shell and itch frame find kit-owned files once the SDK lives in `node_modules`.
   - Whether the adapter factory may be async. A WebAssembly emulator may need asynchronous setup; the Game Boy kit is expected to use one. If allowing `createAdapter` to return a promise is cheap, do it now.
   - Whether the inliner needs a way to embed a non-module asset (a classic script or a binary blob as base64) supplied by a kit. The Game Boy emulator under consideration ships as a script plus a `.wasm` file. If so, specify it; if it is better left to the kit phase, say why.
2. **Builder.** Carry out the build plan. Copy from `tmp/nes-kit-copy/src`, apply the seams, keep the tree runnable between steps, and keep `findings/carve-ledger.md` current. Bring the unit tests across with the code they cover so each step is checked as it lands.
3. **Test-writer.** Complete the suite: the fixture console, the seam tests named in the Definition of Done, the browser and Electron suites against the fixture build, and `findings/test-ledger.md`.
4. **Documentarian.** `README.md`, `CLAUDE.md`, `docs/kit-contract.md`, `docs/source-layout.md`, and anything the kit phases will need to follow. Read `npx --no-install jbc doc conventions/project-structure/documentation-standards/README.md` first.
5. **Verifier.** Walks the Definition of Done.

## Rulings on the build plan (2026-12-02, after the planner)

`findings/build-plan.md` is accepted as the working plan for the builder, test-writer, documentarian and verifier. Its open questions are settled as follows.

- Q1: the corrected naming check in its section 5.3 replaces the original grep (the original matched ordinary words such as "lines").
- Q2: the `harness*` API names stay as the build plan has them (D15).
- Q3: make the Playwright configs env-driven and exported as proposed. A shared conformance subset that kits run against their own ROM is not part of this phase.
- Q4: itch scene data is supplied by the kit; none stays in the SDK beyond what the fixture console needs.
- Q5: no SDK version line on the About screen.
- Q6: builder picks.
- Step S11 (embedding non-module assets) is wanted, not optional: the first real consumer after the NES copy uses a WebAssembly emulator shipped as a classic script plus a `.wasm` file. If time runs short, say so in the handoff rather than dropping it silently.

## Tools & MCP

- Node 20.11 or newer, npm. Playwright for browser and Electron tests (take the same versions the NES kit pins: `@playwright/test` 1.65.0, `electron` 45.0.0, `electron-builder` 25.1.8, as devDependencies). No Chrome or Safari tooling.
- Jason's conventions, read before designing code or tests (run from the project root): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `.../test-design.md`, `.../testing.md`, `.../repo-layout.md`, and `conventions/build-and-ship/README.md` with the docs it points to.
- The baseline from phase 01: `../01-nes-copy-baseline/findings/baseline.md` (suite counts and timings in this VM, including a note that one Electron test, `links`, is flaky here because animation frames are throttled; rerun it once before treating a failure as real).
- No git. No `rm`; move unwanted files to `tmp/safe-to-delete/` at the project root.

## Context — folders to read

- This folder, and `../00-epic-plan/epic-plan.md` (standing rules).
- `../../20261202-initial-version/plan.md` — the design. Sections 2, 3 and 4 are the contract.
- `../../20261202-initial-research/carve-map.md` — the file-by-file map. `notes.md` beside it has the seam analysis with path and line citations into the NES kit.
- `tmp/nes-kit-copy/` — the source: `src/`, `docs/source-layout.md`, `docs/prd.md`, `CLAUDE.md`, `README.md`, `package.json`.
- Stale or superseded points in the design docs, do not follow them: plan.md section 6 "Phase 1" says the NES kit itself is refactored and gated byte-for-byte; that is replaced by this epic (the real NES kit is untouched, the copy is rewired in the next phase, and built output will differ by the rename). notes.md may still mention an adapter `describe()` seam; that was ruled out (plan.md section 3e).

## Deliverables

- The SDK in this repo: `package.json`, `LICENSE`, `NOTICE`, `README.md`, `CLAUDE.md`, `docs/`, `src/`.
- In this phase folder: `findings/build-plan.md`, `findings/carve-ledger.md`, `findings/test-ledger.md`, `findings/deviations.md` (may be empty of entries), `findings/HANDOFF.md`.
- Standing: a short TLDR at the top of `findings/HANDOFF.md`; tool feedback if any tool got in the way.

## Constraints

- Write boundary for this phase: this phase folder, plus the project root's `package.json`, `package-lock.json`, `LICENSE`, `NOTICE`, `README.md`, `CLAUDE.md`, `docs/`, `src/`, `bin/` and `node_modules/` (through npm). The planner writes only inside the phase folder. Nobody writes to `dev/` outside this phase folder, to `.claude/`, to `tmp/nes-kit-copy/`, or to any sibling project.
- Keep the two existing devDependencies in `package.json` (`@codercowboy/claude-tpm` and `jason-code`, both `file:` paths); the project's tooling depends on them.
- Tier B stays out: do not generalise the config schema, the ROM-header module, the mapper vocabulary or the jsnes audio tuning into the SDK. They are kit-owned and arrive by injection.
- No Electron desktop packages are committed anywhere; build them only in `os.tmpdir()` when a test needs one, and keep scratch small (check `df -g /`; stop and report under 3 GB free).
- Tests must not copy the whole project per test or leave large scratch behind.

## Time budget

Planner 1 hour. Builder 3 hours. Test-writer 2 hours. Documentarian 1 hour. Verifier 2 hours.

## When done

Reply with what landed, the suite counts, the carve-ledger and test-ledger totals (done, deviated, left for the kit, dropped), any deviation from the design, and anything the next phase (rewiring the NES copy onto this package) needs to know. Point at `findings/HANDOFF.md` for the rest.
