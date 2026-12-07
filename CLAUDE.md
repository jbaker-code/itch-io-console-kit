# CLAUDE.md

`@jbaker-code/itch-io-console-kit` is the console-agnostic core of the itch.io emulator kits: the browser shell, the single-file build, the itch.io zip, the unsigned Electron apps, the doctor and a CLI factory. It has no emulator. A kit for one console depends on it and supplies the console-specific pieces. See `README.md` for the overview, `docs/kit-contract.md` for everything a kit supplies (the exact shapes), `docs/source-layout.md` for the tree, `docs/technical.md` for how it works and `docs/testing.md` for the suites.

**Status (2026-12-03):** version 0.1.0, extracted from the NES kit in the `02-sdk-extract` phase. The `03-nes-copy-consume` phase rewired a copy of the NES kit (`tmp/nes-kit-copy`) onto this package and found and fixed four gaps (see its `findings/sdk-changes.md`); the `05-gb-kit-build` phase built the Game Boy kit (`../itch-io-gameboy-kit`, binjgb as WebAssembly, the second kit and the first with a non-JavaScript emulator) against it and made three SDK changes, all console-neutral and tested: S1 (a test that the Electron app sets no Content-Security-Policy or allows `wasm-unsafe-eval`), S7 (`startCrossOrigin({ sandbox, gameHeaders })` in the test helper) and S8 (the start screen no longer focuses its Start button in a framed page with no user activation). The `02-gg-kit-build` phase of the Game Gear epic (`dev/20261203-gg-kit/`) built the third kit (`../itch-io-game-gear-kit`, mastersystem, a plain-JavaScript emulator with no npm package, vendored as one esbuild bundle) and made one SDK change, console-neutral and tested: its S1 (change numbers restart each phase, so it is not the Game Boy phase's S1), `src/tests/lib/source-audit.mjs`, which exports the delete audit and a new scratch-rule audit that the SDK's `cleanup-guards.test.mjs` and a kit's own test both run (`docs/kit-contract.md` section 17). Not published to a registry: kits depend on it by `file:` path. The Game Boy kit is the worked example for a WebAssembly emulator (`docs/kit-contract.md` section 16) and the Game Gear kit for a JavaScript emulator with no npm package (section 18).

**Layout** (the full tree and the rules for adding a file are in `docs/source-layout.md`, read it first): `src/shell/` page code (only `boot.mjs` touches the document), `src/kit/` the kit manifest seam (`defineKit`, `loadKit`, `verifyKit`), `src/build/` the Node libraries, `src/tools/` the CLI factory and the suite routers (ledger in `src/tools/README.md`), `src/electron/` and `src/itch/` files copied into the desktop app and the itch page, `src/assets/` the font and the fallback icon, `src/tests/` the unit, browser and Electron suites with a fake console called Fixture Pocket in `src/tests/fixtures/console/`.

**The rules that keep it an SDK:**

- No emulator, and no console facts, in `src/` outside `src/tests/`. Widths, button names, ROM extensions, header formats, themes and legal wording come from the kit manifest. The kit owns its config schema and ROM module (tier B, on purpose: do not generalise them into the SDK).
- `src/shell/` imports no emulator or adapter implementation. A test holds that line (`src/tests/unit/shell-boundary.test.mjs`).
- Neutral names only: the prefix is `console-kit` (`#console-kit-config`, `window.__consoleKit`, `--console-kit-background`, `<<console-kit:css>>`, `CONSOLE_KIT_*`). The one place `NES` appears in `src/` is `src/tests/fixtures/nes-pad.mjs`.
- "harness" in an API name (`harnessRoot`, `config.harness`, `harnessVersion`) means the kit. That stayed on purpose (deviation D15 in the phase folder), do not rename it casually.
- A file a kit's entry imports must be reachable through the `exports` map in `package.json`, because the inliner resolves bare specifiers through that same map.
- Two roots: SDK files are found from `import.meta.dirname` (`src/kit/sdk-paths.mjs`, `src/build/layout.mjs`), kit files from `kit.root`. Never walk `node_modules`.
- Where a kit hits an SDK gap, the fix goes in the SDK with a test, never a workaround in the kit (that is how S7 and S8 happened). Keep the SDK free of Game Boy, Game Gear and NES facts. The one place `NES` appears in `src/` is `src/tests/fixtures/nes-pad.mjs`, and the only Game Boy word in `src/` outside the tests is the example command name `gb-itch` in a comment and an error message in `src/tools/dispatcher.mjs` (not a fact, recorded in the phase 05 `questions.md`).

**Where the design and the decisions are:** the phase folder `dev/20261202-sdk-extract-gb-kit/02-sdk-extract/`, read `findings/HANDOFF.md`, `findings/build-plan.md`, `findings/deviations.md` (D1 to D23), `findings/carve-ledger.md` and `findings/test-ledger.md`. The code wins wherever it disagrees with the plan. For the Game Boy kit: `dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/` (`build-plan.md`, `sdk-changes.md`, `HANDOFF.md`, `questions.md`), and the emulator research in `04-gb-emulator-research/findings/`.

**Conventions are Jason's, read them before designing or writing:** `npx --no-install jbc doc <path>` from the project root (`jbc` is not on PATH). Code: `conventions/project-structure/code-design.md`. Tests: `conventions/project-structure/test-design.md` and `testing.md`. Layout: `repo-layout.md`. Build and ship: `conventions/build-and-ship/README.md`. Docs: `conventions/project-structure/documentation-standards/README.md` and the spec for the doc being written. Prose in README and project docs is in Jason's voice: `jason-voice/jason-voice-instructions.md`, scanned against `jason-voice/jason-voice-antipatterns.md`. Paragraphs are one unwrapped line each. Subagents don't inherit any of this, so a spawn prompt names the docs the worker has to read.

**Licence:** Apache-2.0 for everything in this repo. The SDK's `NOTICE` ships in every kit's build as `NOTICE.console-kit.txt`, so do not rename or drop it.

**Session notes, handoff and to-dos live in claude-tpm** (`/tpm-session`, `/tpm-task`). Development runs as `/tpm-workflow` trains with their folders under `dev/`.

## Keep the docs up to date (required)

Whenever behaviour, layout, dependencies or setup change, update the docs in the same change:

- `docs/kit-contract.md`: any change to what a kit supplies (a manifest field, a schema or ROM export, the adapter, the pad, `boot` options, the dispatcher options, the theme properties). Also `SDK_REQUIRED_KEYS`, `SCHEMA_EXPORTS` and `ROM_EXPORTS` in `src/kit/define-kit.mjs`, which the doc quotes.
- `docs/source-layout.md`: a file or folder added, moved or removed.
- `docs/technical.md`: the fold, the boot sequence, the process boundary or the licence trail.
- `docs/testing.md`: a suite, a command or a count that changed.
- `src/tools/README.md`: a verb added, removed or renamed.
- `README.md`: the commands in "Try it" must still run as written.
- Mark anything not confirmed on this machine as **(unverified)**, with the command that would settle it. Never present an unchecked assumption as fact.

## Preferences

- **No `git`, no `rm`** (Claude and subagents). To get rid of something in the project, move it into `tmp/safe-to-delete/` and Jason clears it. Build scripts never delete outside their own scratch under `os.tmpdir()`, and they move old outputs aside rather than deleting them.
- **Scratch goes to the OS temp dir** (`os.tmpdir()`), in a folder named after the project folder, e.g. `<tmpdir>/itch-io-console-kit/<tool>/<run-id>/`. Every script, tool, build library and test gets that folder from `scratchRoot(projectRoot)` / `scratchDir(projectRoot, ...parts)` in `src/build/scratch-root.mjs`, so the name is derived and written nowhere: an SDK test passes the SDK root, a kit's tool passes `kit.root` and lands under the kit's own folder name. Nothing writes directly into the temp dir. The shared project folder is VirtioFS and gives EIO and stale reads under load. Only small durable things live in the project. Tests must not copy the whole project per test.
- **Disk** (VM, limited headroom): check `df -h /System/Volumes/Data` before heavy runs. Under 3 GB free, start nothing new and tell Jason. No Electron desktop packages are committed anywhere, build them in `os.tmpdir()` only.
- Build and tooling go through Node (`npm run ...`), no Makefiles. Zero runtime dependencies. Dev dependencies pinned exactly (`@playwright/test` 1.65.0, `electron` 45.0.0, `electron-builder` 25.1.8). Keep the two `file:` devDependencies (`@codercowboy/claude-tpm`, `jason-code`): the project's tooling depends on them.
- Web testing uses Playwright, not a Chrome or Safari MCP.
- Avoid file names `findings.md` and `results.md` (the harness refuses them), and the claude-tpm blocked patterns `report`, `summary`, `analysis`, `findings` in a file name. A folder called `findings/` is fine. Use names like `verdict.md`, `notes.md`, `HANDOFF.md`.
