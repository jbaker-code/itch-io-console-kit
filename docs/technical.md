# @jbaker-code/itch-io-console-kit: technical architecture

Back to [README](../README.md). Related docs: [kit-contract.md](kit-contract.md) (interface shapes), [source-layout.md](source-layout.md) (directory tree), [testing.md](testing.md) (test suites).

This document explains how the package boundaries are drawn and how its components interact. If you only want to implement a console kit, [kit-contract.md](kit-contract.md) is sufficient. Some structural quirks reflect conventions carried over from the original NES kit (authored with Claude). Statements marked **observed** were verified by running the code; statements marked **read** were verified by reading the source without executing that path.

## Overview

A console kit wraps a ROM and an emulator to produce three outputs from a single `build`: a standalone HTML file, an itch.io zip archive, and unsigned Electron desktop apps. Roughly five-sixths of that machinery is console-agnostic and lives in this package.

- **SDK responsibilities:** Browser shell, single-file bundler, CLI framework, doctor checks, packagers, and dev server.
- **Kit responsibilities:** Emulator and adapter, config schema, ROM header parser, theme stylesheet, controller diagram geometry, and legal/about text.

All console-specific data enters the SDK through two boundaries: an options object passed to `boot()` in the browser, or the kit manifest passed to Node build libraries.

```mermaid
flowchart LR
  subgraph kit[a kit repo]
    M[src/kit.mjs manifest]
    E[src/shell/entry.mjs]
    B[bin/command]
  end
  subgraph sdk[@jbaker-code/itch-io-console-kit]
    D[tools/dispatcher.mjs]
    R[tools/*/router]
    L[build/ libraries]
    S[shell/ page code]
  end
  B -->|createDispatcher| D
  D -->|child process + CONSOLE_KIT_KIT| R
  R -->|loadKit| M
  R --> L
  L -->|foldModules from entry| E
  E -->|boot options| S
```

## Components and roles

| Component | Runtime | Responsibility |
| --- | --- | --- |
| Kit manifest (`kit.mjs`) | Node | Plain object defining every console-specific fact; validated and frozen by `defineKit`. |
| Page entry (`shell/entry.mjs`) | Browser | Calls `boot()` with the adapter factory, display aspects, pad geometry, and default theme. |
| `boot.mjs` | Browser | Reads inlined config, texts, and ROM; instantiates the adapter; wires display, loop, audio, input, screens, fullscreen, and storage. Sole browser module touching the DOM and globals. |
| Module inliner (`build/inline.mjs`) | Node | Folds the entry's ES module import graph into a single script body and expands the HTML template. |
| Dispatcher (`tools/dispatcher.mjs`) | Node | Resolves a suite name and spawns its router as a child process. |
| Routers (`tools/<suite>/`) | Node | Parse CLI arguments, load the kit manifest, and invoke build libraries. |
| Build libraries (`build/`) | Node | Core operations: config engine, doctor, legal notices, itch.io zip/images, Electron apps, and dev server. |

**Design rule:** The SDK implements generic mechanisms while each kit supplies console-specific data. Whenever a module needs a dimension, button name, or file format, it reads it from the kit.

## Three roots

File resolution separates the SDK, the console kit, and the user's game project into three independent roots so a downstream kit can run either from a cloned kit repository or as an npm dependency installed inside an external ROM repository:

- **SDK root (`SDK_ROOT`):** SDK-owned assets (HTML template, base stylesheets, font, Electron wrapper, itch.io framing page, fallback cartridge icon) resolve relative to `SDK_ROOT = path.resolve(import.meta.dirname, '../..')` in `src/kit/sdk-paths.mjs`. The SDK never walks `node_modules`. **Observed:** In a scratch project depending on `"@jbaker-code/itch-io-console-kit": "file:<repo>"`, `npm install` (npm 11.20.0) created a symlink and both `sdkVersion()` and `SDK_ROOT` resolved to the repository's real path, so symlinks, registry installs, and local runs behave identically.
- **Kit root (`kit.root`):** Kit-owned code and metadata (`src/shell/entry.mjs`, kit stylesheets, non-module assets, `src/vendor/`, `LICENSE`, `NOTICE`, `package.json`, `example/`) resolve from `kit.root`, supplied by the manifest.
- **Project root (`projectRoot`):** The user's game workspace: the game folder (`paths.game`, `itch-io-kit/game/` by default, or `--game <dir>`), the outputs (`paths.dist`, `itch-io-kit/dist/`; `paths.releases`), `tmp/`, and scratch root naming via `scratchRoot(projectRoot)`. When developing inside a cloned kit repo, `projectRoot` equals `kit.root`. Neither case falls back to the kit's `example/` when the game folder has no ROM: the build says the ROM is missing. Building the example is its own command, `<command> sample`, which writes to `sample/dist/` and refuses to run from a consumer project, and a kit's own tests that want the example pass `--game example`. When a kit is installed as a dependency under `node_modules/` (either directly or through a `file:`-symlinked `node_modules/.bin/<command>`), `projectRoot` defaults to `process.cwd()` (or `--project <dir>` / `CONSOLE_KIT_PROJECT`) and nothing is written inside `node_modules/`.

## Config stack and paths

A game's settings are one layered JSON stack, resolved by `src/build/kit-config.mjs`, so a project sets only what it overrides and everything else falls through to the kit's defaults, then the SDK's. The five rungs, highest first, are the `ITCH_IO_KIT_*` environment variables, `<projectRoot>/itch-io-kit.cfg`, `<projectRoot>/itch-io-kit/itch-io-kit.cfg`, `~/.itch-io-kit/itch-io-kit.cfg`, and the defaults (the kit's `configDefaults` over `src/build/kit-config-defaults.json`). Objects merge key by key, scalars and arrays replace. The kit still owns the schema for its own keys (tier B, on purpose); the SDK adds only the console-neutral keys in `src/build/base-schema.mjs`. The old per-game `build-config.json` counts as rung 2 so a kit that has not moved still builds, and having both files is an error that names them. `<command> config get`, `set` and `where` read and write the stack. The full rules, the key list and the legacy handling are in [kit-contract.md](kit-contract.md) section 19.

Everything a project owns hangs off `paths.root` (`./itch-io-kit`): `game/`, `dist/`, `releases/`. A fresh consumer gets one new folder and never a bare `game/` or `dist/` in their repo root, and the build owns only its own files under `dist/` (`src/build/output-set.mjs`): an unrelated file there is left alone, never recorded, moved or released. What does not move: the layout inside `dist/` (`single-file/`, `itch-io/`, `electron/`), the storage-key scheme, and scratch, which always goes to the OS temp dir.

`<command> init` scaffolds a project and never overwrites anything (kit-contract section 20). It is a command you run with `npx`, not an install hook: nothing in this package or a kit runs on `npm install`, and `package.json` is left alone unless you pass `--with-scripts`.

Build engines read SDK paths through `src/build/layout.mjs` so path definitions live in one place. Optional tooling (`@playwright/test`, `electron`, `electron-builder`, `@electron/asar`) resolves via `src/kit/kit-require.mjs` from `projectRoot` first (picking up npm-hoisted dependencies in external ROM repos), then `kit.root`, then `SDK_ROOT`.

## Cross-process kit loading

Each CLI suite runs in its own child process (following the dispatcher-plus-router pattern from `claude-tpm`'s `tpm`). Because a JavaScript manifest object cannot cross a process boundary directly, the dispatcher passes environment variables and the child router imports the manifest via `loadKit()`:

```text
bin/fixture-itch  ->  createDispatcher({ command, tagline, kitFile, bin })
                      run(argv) -> spawnSync(node, [router, ...rest], env: CONSOLE_KIT_KIT, CONSOLE_KIT_COMMAND, CONSOLE_KIT_BIN[, CONSOLE_KIT_PROJECT])
router            ->  routerKit() -> loadKit({ env }) -> import(CONSOLE_KIT_KIT) -> defineKit(default export)
```

Two additional environment variables control root resolution:

- `CONSOLE_KIT_ROOT` overrides `kit.root` for the entire invocation (`loadKit()` writes this override onto the frozen kit object so every build engine uses the same kit root; tests use this to aim a router at a scratch copy).
- `CONSOLE_KIT_PROJECT` sets `projectRoot` explicitly. Passing `--project <dir>` to the CLI dispatcher sets `CONSOLE_KIT_PROJECT` and strips the flag before forwarding arguments to the suite router. When neither `CONSOLE_KIT_PROJECT` nor `CONSOLE_KIT_ROOT` is set and the kit lives under `node_modules/` (checked on both `kitFile` and `process.argv[1]`), the dispatcher sets `CONSOLE_KIT_PROJECT` to `process.cwd()`.

Routers that invoke other CLI verbs (for example, `build all` runs `doctor`, `icon`, `single`, `itch`, and `electron`) call `spawnCli`, which runs `node <CONSOLE_KIT_BIN> ...` and preserves `CONSOLE_KIT_PROJECT` in the child environment. If `CONSOLE_KIT_BIN` is unset, `spawnCli` throws an explicit error rather than guessing a binary path.

`build all` first runs `romBuild` (config key, a shell command, from the project root) when one is set, then copies an out-of-folder `rom` into `paths.game` (`src/build/rom-source.mjs`), then the doctor and the stages. A failing `romBuild` exits with its status and builds nothing. The build record (`build.json`, next to `build.log`, in `<os.tmpdir()>/<project folder>/builds/build-<time>/`; the last line of `build all` prints the full path) lists only the files this game's build made under `paths.dist`, not every file there, and `release snapshot` copies only those recognised outputs (`src/build/output-set.mjs`): unknown files are ignored and named in the output, never copied.

**Observed:** Running `--help` (exit 0), an unknown suite (exit 2 with `try <command> --help`), `doctor`, and `build single` through the fixture binary all matched the contract.

## Single-file module inliner

The single-file output is one standalone `index.html`. `foldModules({ entry, roots, packages, root, read })` converts the ES module graph into a single script body:

- Each module is wrapped in an arrow function returning a frozen namespace of getters, emitted in dependency order and evaluated once.
- Imports become `const` bindings reading from those namespaces.
- Module labels are normalized relative to `root`, or prefixed with `@jbaker-code/itch-io-console-kit/src/<path>` for SDK modules, keeping the output independent of `node_modules` layout.
- Comments are stripped. `stripJsComments(src, file)` runs on each folded body after the import and export edits and removes every `//` and `/* */` comment except a `/*!` banner and a block holding `@license` or `@preserve`. It reads only the gaps between tokens, so a string, a template, a regex literal and a `//` inside a URL are never touched, and it checks that the token stream before and after is the same (a mismatch throws an `InlineError` naming the file). The `// Folded by` and `// ── module` marker lines are added after the strip and stay. The reason is the built page: a source docblock that mentions a placeholder or a game name used to ship in every page (the NES, Game Boy and Game Gear kits each hit it), and the comments were about 13% of the page. **Observed (2026-12-17):** the fixture's single file went from 301263 to 260598 bytes.

`roots` lists the directories eligible for folding (the kit's `src` and the SDK's `src`, supplied by `single-file.mjs`). `packages` maps package names to `{ dir, exports }` (specifically `'@jbaker-code/itch-io-console-kit'`). A bare import specifier is permitted only if its package is listed and matches the package's `exports` map (exact keys or `*` patterns with string targets).

**Observed** in a scratch project linked via `file:`:

```text
import "left-pad" is a bare specifier; the single file can only fold relative imports of files under ./, @jbaker-code/itch-io-console-kit/src/, or the packages @jbaker-code/itch-io-console-kit
import "@jbaker-code/itch-io-console-kit/kit/nope.mjs": no such file (@jbaker-code/itch-io-console-kit/src/kit/nope.mjs)
e5.mjs:1: dynamic import("./e3.mjs") is not allowed in the single file (file:// blocks it); use a static import
```

The inliner also rejects import cycles, import attributes, `export let`, `export var`, destructured or multi-declarator `export const`, named imports of bindings reassigned by the exporting module, `<!--` inside a module, and identifiers prefixed with `__consoleKit` (reserved for inliner output). See the header comment in `src/build/inline.mjs` for the complete list.

### Top-level `await`

Because each folded module runs inside a non-async arrow function, top-level `await` cannot parse and is rejected. **Observed (2026-12-02):** Folding a module starting with `await 1;` throws:

```text
InlineError: src/a.mjs:1: top-level await is not supported in the single file (each module is folded into a plain function); await inside an async function, or start the work from the adapter factory
```

Using `await` inside an `async` function works normally. (An earlier version of this document noted that top-level `await` passed through and emitted invalid code; that bug was fixed under deviation D20.) Because Emscripten and `wasm-bindgen` glue modules frequently rely on top-level `await`, `import.meta.url`, or dynamic `import()`, WebAssembly cores should use `shell.assets` and an async `createAdapter` instead of module folding.

### `import.meta`

Because the folded script is emitted inside `<script type="module">`, `import.meta` is valid syntax and passes through verbatim (**observed** with a module exporting `import.meta.url`). As confirmed in Chromium during test authoring (deviation D21), `import.meta.url` evaluates to the HTML page URL (folded modules have no separate file URL), and `import.meta.dirname` and `import.meta.filename` are `undefined` in browsers. Do not use `import.meta` to resolve file paths inside folded browser code.

### Embedding scripts and binaries

Emulators distributed as a classic script plus a `.wasm` binary should be declared in `kit.shell.assets` rather than folded. `single-file.mjs` embeds them as data blocks:

- `binary` assets become base64-encoded `<script type="text/plain">` blocks.
- `script` assets become classic `<script>` tags executed before the module script.

In the browser, `boot()` creates a reader via `createAssets` and passes it to `createAdapter({ assets })`. See [kit-contract.md](kit-contract.md) section 9 for format rules and limits.

- **Observed (fixture):** Building the fixture with both asset kinds emitted blocks in the order `config, texts, rom, asset-fixture.bin, asset-fixture-glue, module`, set `__fixtureGlue` from the script block, and passed `build check` (`fresh`).
- **Observed (Game Boy kit, phase 05, 2026-12-02):** Listing `binjgb`'s glue (`script`) and wasm (`binary`) emitted blocks in the order `config, texts, rom, console-kit-asset-binjgb-wasm, console-kit-asset-binjgb-glue, module`. The glue exposes `Binjgb` on the page, the adapter passes wasm bytes via `instantiateWasm`, and the page makes zero network requests: it boots from `file://` with networking blocked and produces the same frame-300 hash in Chromium and Node. Sizes: ~118 KB base64 wasm, 13 KB glue, 538 KB total HTML. See [kit-contract.md](kit-contract.md) section 16 for the full pattern.

## Asynchronous boot

WebAssembly emulators require asynchronous initialization, so both `createAdapter` and `adapter.load` may return promises. Existing browser tests written for the synchronous NES core read emulator state immediately after page load, so `boot()` is an `async` function that only `await`s values that are actually thenables:

- Synchronous adapters complete initialization through the first frame in the same tick as `boot()`.
- Asynchronous adapters wait for `createAdapter` and `adapter.load` to resolve.

In both cases, `boot()` returns `Promise<void>` and never rejects; errors are written to `#console-kit-error` and logged. On the Node side, `rom check`, the doctor boot check, and `verifyKit` all `await kit.createAdapter()`. The doctor precomputes the async boot step into its shared context so individual check functions remain synchronous.

**Observed (phase 05):** The Game Boy kit's async `createAdapter` boots in Chromium from `file://`, inside sandboxed and unsandboxed iframes, and in the packaged Electron app. Every Node CLI verb (`doctor`, `rom check`, `itch verify`, `verifyKit`) succeeded with the zero-argument async factory. The fixture and NES kit continue to pass their browser suites on the synchronous path.

## Touch controls

The shell draws an on-screen pad for phones and tablets: `src/shell/screens/touch-controls.mjs`, a pure factory (`createTouchControls({ root, pad, buttons, setButton, config, platform })`) that renders a d-pad and an action cluster into `#console-kit-touch` inside the stage and turns pointer events into `adapter.button(1, name, down)`, the same seam the keyboard uses. `boot.mjs` builds it unless the developer set `features.touchControls` to `false` (unset or true: the pad auto-shows on a touch device, decision D6), the page is a browser (no `window.ConsoleKitPlatform`, a user agent without `Electron/`, and an `http:`, `https:` or `file:` address: the desktop app has no preload, so the platform seam alone cannot tell it apart, and it serves from its own `<scheme>://app`) and `navigator.maxTouchPoints` is above zero. The controls overlay then offers a "Touch controls: on/off" button; the choice is stored as `ui.touch` in the `ui:v1` record (`false` = hidden, otherwise shown), so the pad is visible by default and the player can hide it and bring it back on that device. A developer-off build (`features.touchControls: false`) is fully off: no pad and no toggle, and the player cannot turn it on. The layout is the kit's `pad.touch`, or a generic one from `pad.readmeOrder` (kit-contract section 5). It uses only pointer events and `touch-action: none` (in `touch.css`), nothing that needs https, so it works on iOS Safari over plain http (**unverified** on a real iPhone: the suite runs Chromium with touch input; open the built page from a phone over the LAN to settle it). Each finger holds its own button; a pointer that ends, is cancelled or loses capture releases it, and blur, a hidden tab or a screen opening release every touch button along with the keys. On a narrow screen (520 px wide or less) a pad that has a centre group, Select and Start, wraps it onto its own row above the d-pad and the action cluster, so nothing passes the screen edge; wider, it stays between them. Not built yet: sliding a finger from one d-pad direction to another without lifting, and size or left-handed placement (deferred N2).

## Start screen focus in sandboxed iframes

itch.io embeds HTML5 games inside an iframe with a `sandbox` attribute. In a sandboxed iframe, Chromium blocks programmatic `focus()` prior to user activation and logs:

```text
Permissions policy violation: focus-without-user-activation is not allowed in this document.
```

Because the start screen previously called `focus()` on its Start button at boot, every kit deployed to itch.io logged this console violation on load (discovered in phase 05 by the sandbox browser test).

`src/shell/screens/start-screen.mjs` now skips `focus()` when `window !== window.top` and `navigator.userActivation.hasBeenActive` is `false`. Pressing a key still starts the game because `handleKey` does not require button focus, and top-level pages or framed pages after user interaction still focus the button normally. A unit test covers all three states (framed without activation: 0 calls; framed after activation: 1 call; top-level window: 1 call), and the SDK's `I8-2b` browser tests fail with the exact Chromium error if this guard is removed. Because this changes browser code, it changes the single-file output bytes for all kits.

## Determinism and non-destructive output

Single-file builds are deterministic: **observed** by running `build single` twice on the fixture and confirming identical sha256 hashes. `build check` rebuilds in memory and performs a byte-for-byte comparison. Zip archives use fixed timestamps (`01-01-2000`).

CLI commands never delete prior outputs. Overwriting an existing build artifact moves the old file to `tmp/safe-to-delete/<name>-<timestamp>` inside the kit (**observed** on a second `build single`, which printed `"the previous file moved to tmp/safe-to-delete/..."`).

## License attribution

Because Apache-2.0 SDK code is embedded in every built HTML file, the SDK automatically propagates its notice across all outputs:

- `NOTICE.console-kit.txt` is added to every zip alongside the kit's `LICENSE.txt` and `NOTICE.txt`. Every licence and notice file ships in a `licenses/` folder (the itch zip, the desktop zip's folder beside its README, the ROM zip), never loose in the root. `notices.mjs` gives each `licenceFiles` entry a `zipPath` of `licenses/<name>`, and the three packagers use it. The root-level sprawl was our own copying: `notices.mjs` listed the files and the packagers dropped them next to the README. electron-builder bundles no dependency licences (the app folder's `files` list holds five files and no `node_modules`; checked on the mac-arm64 zip, which has no licence file outside `licenses/`). The one thing electron-builder puts next to the exe on Windows is Electron's own `LICENSE.electron.txt` and `LICENSES.chromium.html`; the packager moves them into `<app folder>/licenses/` after the build (a move, nothing deleted). **(unverified)** the Windows layout is cross-built and never run here: `<command> electron build --os win`, then `unzip -l` the zip to confirm.
- An `sdk` entry is added to the about screen's license list (ordered: kit, SDK, emulator, font).
- The SDK's `NOTICE` text is included in the HTML license comment block.

Verification notes:

- **Observed (fixture):** The itch zip contained `LICENSE.txt NOTICE.txt NOTICE.console-kit.txt LICENSE.fakecore.txt OFL.txt`. The about-screen entry and HTML comment were **read** in `shell-texts.mjs`.
- **Observed (Game Boy kit, phase 05):** The itch zip contained `index.html README.txt LICENSE.txt NOTICE.txt NOTICE.console-kit.txt LICENSE.binjgb.txt OFL.txt privacy-policy.txt`, with `NOTICE.console-kit.txt` verified byte-identical to this repository's `NOTICE` via `cmp`. The macOS zip also includes `LICENSE.electron.txt` and `LICENSES.chromium.html`, and the embedded `console-kit-texts` block contains all four license entries (kit, `sdk`, `binjgb`, font). This behavior was added during implementation (deviation D10).

The itch zip is flat except for `licenses/`: `checkLimits` and `itch verify` check 1 allow that one folder, and the zip is written with `zip -X -D` (no directory entries, so the bytes do not depend on a folder's own time).

## ROM zip

`<command> build rom` (a step of `build all`, after the itch zip) writes `<paths.dist>/rom/<slug>-rom.zip` through `src/build/rom-zip.mjs`: `HOW-TO-RUN.txt`, the game folder's ROM at its own name, and `licenses/` with `LICENSE.txt`, `NOTICE.txt`, `NOTICE.console-kit.txt`, the emulator's licence and the game's own licence (no `OFL.txt`: no font in this zip). The name is fixed, not a `names.*` template (the zip is one ROM and one version per folder). It is registered in `outputNames` (`romZip`) and `output-set.mjs`, so `build all` lists it, `release snapshot` copies it and the stranger suite scans it; a ROM zip of another slug under `rom/` is an output but not this game's. It is written by the same stage-and-zip function as the itch zip (`writeZipEntries`), minus itch's limits. The how-to-run text is neutral; a kit's optional `texts.romHowToRun` is appended (`docs/kit-contract.md` section 8).

## Dependencies and platform requirements

### npm dependencies

- `dependencies`: None. Shipped HTML files contain only the kit's emulator and inlined SDK modules.
- `peerDependencies` (all optional, pinned exactly): `@playwright/test` `1.65.0`, `electron` `45.0.0`, `electron-builder` `25.1.8`. `doctor` reports missing tools. When developing with a `file:`-linked SDK, `itch images` and `itch verify` may resolve Playwright from the SDK's `node_modules` instead of the kit's, potentially resulting in two copies.
- `devDependencies`: Includes those same three packages for running SDK tests. Local repository tooling (`@codercowboy/claude-tpm` and `jason-code`) is opt-in via `npm run dev:tools` rather than declared in `devDependencies`. `grep -c jsnes package-lock.json` returned `0` at hand-off (builder's run).

### Platform requirements

- macOS host with Node.js 20.11 or newer (`engines.node`).
- Playwright's Chromium binary cache (for browser tests and `itch images`).
- Platform tooling required by `electron-builder` (for desktop builds).
- System `zip` and `unzip` binaries: `itch zip` shells out to `zip -X -j -q` with no Node fallback, so builds fail if `zip` is unavailable (**read** from `src/build/itch-zip.mjs` header).

## Minimal kit bootstrap and local development

To install from GitHub in a downstream kit (it takes the head of `main`, there are no tags):

```sh
npm install --save-dev git+https://github.com/jbaker-code/itch-io-console-kit.git
```

**Track `main`.** A kit depends on the bare repo URL, so npm takes the head of `main`, and the lockfile holds that commit until the next `npm update`. There are no tags. [CHANGELOG.md](../CHANGELOG.md) lists what changed, newest first, and what a kit has to do about it (the "Breaking" part first). Updating a kit means reading the newest entry, running the kit's tests, and committing the new lockfile.

**Local linking.** When co-developing a kit against a local checkout of this repository, depend on it via a local path instead (`"@jbaker-code/itch-io-console-kit": "file:../itch-io-console-kit"` in `package.json`, then `npm install`). npm 11.20 creates a symlink, and the SDK resolves its own files from its real path so the symlink works cleanly. Three things to know:

- npm links the folder only. The linked package's own dependencies are not installed, so the kit needs its own `npm install` and its own pins of `@playwright/test`, `electron` and `electron-builder`. **Observed (npm 11.20.0):** a project with only the `file:` dependency got `added 1 package`, and its `node_modules` held the symlink and nothing else.
- `npm ls` may report the link as `invalid` or list missing peers, though the build works. The first consumer saw that; a bare scratch project did not reproduce it (**unverified** for a kit that declares the peers). Judge it by `<command> doctor`.
- The symlink is one install seen from two places, but a kit that also has its own `node_modules/@playwright/test` ends up with two copies, and `itch images` and `itch verify` can load the wrong one. `npm ls @playwright/test` in the kit should show one.

Do not commit a `file:` path to a kit's `package.json`; put the git URL back first.

The two minimal entry files every kit writes:

**Browser entry (`src/shell/entry.mjs`):**

```js
import { boot } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';
import { createAdapter } from '../emulator/my-adapter.mjs';
import { DISPLAY, PAD, THEME_DEFAULT } from '../console.mjs';
boot({ createAdapter, aspects: DISPLAY.aspects, pad: PAD, defaultTheme: THEME_DEFAULT });
```

**CLI binary (`bin/<command>`):**

```js
#!/usr/bin/env node
import path from 'node:path';
import { createDispatcher } from '@jbaker-code/itch-io-console-kit/tools/dispatcher.mjs';
const d = createDispatcher({
  command: 'fixture-itch',
  tagline: 'wrap a Fixture Pocket ROM; build the itch.io zip and desktop apps',
  kitFile: path.resolve(import.meta.dirname, '../src/kit.mjs'),
  bin: import.meta.filename,
});
process.exitCode = d.run(process.argv.slice(2));
```

For multi-file or WebAssembly emulators, list non-module files under `shell.assets` and split the adapter so the browser reads embedded assets while Node reads from disk (see [kit-contract.md](kit-contract.md) section 16).

## Running the fixture example

`src/tests/fixtures/console/` is the minimal worked example of a complete kit. Copy it to a temporary directory so the repository stays clean, link the SDK, and run the CLI:

```sh
cp -R src/tests/fixtures/console /tmp/fixture-kit
mkdir -p /tmp/fixture-kit/node_modules/@jbaker-code
ln -s "$PWD" /tmp/fixture-kit/node_modules/@jbaker-code/itch-io-console-kit
cd /tmp/fixture-kit
node bin/fixture-itch --help                      # the suite menu, exit 0
node bin/fixture-itch doctor --game example       # 34 ok, 0 warnings, 0 errors. All clear.
node bin/fixture-itch build single --game example # wrote itch-io-kit/dist/single-file/fixture-demo.html (260598 bytes, 23 modules, ROM game.fix)
node bin/fixture-itch build check                 # fresh  itch-io-kit/dist/single-file/fixture-demo.html: matches a rebuild from example/
node bin/fixture-itch itch zip --game example     # itch-io-kit/dist/itch-io/fixture-demo-html5.zip: index.html, README.txt, the license files, privacy-policy.txt
node bin/fixture-itch rom check --game example    # boots game.fix headless, writes PNGs under <os.tmpdir()>/<project folder>/rom-check/, "ran 240 frames with no emulator error"
node bin/fixture-itch sample                      # the same example, built into sample/dist/ (single file, itch zip, images, listing)
```

`--game example` is there because an empty game folder no longer builds the example by itself. These commands were re-run on 2026-12-17 (the byte count was 301279 on 2026-12-16, before the inliner stripped comments) after the kit-polish phases (the first line of each output above is what it printed). The byte count will vary if the fixture or shell changes. Output is deterministic: repeated builds produce identical sha256 hashes. Passing an unknown suite exits with code `2` (`fixture-itch: unknown suite 'nope' (try fixture-itch --help)`).

### The stranger test

`npm run test:stranger` is the same idea taken further: it packs this package and the fixture kit with `npm pack`, installs the kit tarball into an empty project under `<os.tmpdir()>/itch-io-console-kit/stranger/`, and runs what the first outside consumer ran, with nothing the author's own checkout was quietly supplying. It checks that `build all` with no ROM fails and writes nothing, that a neutral ROM then builds and passes `build check`, `itch verify` and `electron test`, that nothing in `dist/` (zips included) holds a leftover `<placeholder>` or the fixture example's own text, that an unrelated file in `dist/` is neither listed nor released, and that `init` changes nothing that was already in the folder. It is not in `npm test`: it takes a minute or two and half a gigabyte (details in [testing.md](testing.md)).

## Built with

- [Node.js](https://nodejs.org) and its built-in `node:test` runner
- [Playwright](https://playwright.dev) for browser and Electron test suites
- [Claude Code](https://claude.com/claude-code) for implementation and documentation
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (SIL OFL)
- Extracted from the original NES kit codebase

## Per-game screenshots and verify

The store screenshots after the start screen come from the game's own `itch.screenshots[]` (config), then the kit's `itch.scenes[slug]`, then a neutral Start-and-wait default; `src/build/itch-scenes.mjs` merges them and `itch-images.mjs`, `itch-listing.mjs` and `output-set.mjs` (the release snapshot) all read that one list. The SDK validates only the step shape; button names are checked against `kit.schema.BUTTONS`. `itch verify` check 3 presses Start at `verify.titleFrame` (config) else `kit.itch.titleFrame` else 64; a picture that does not change is a note on a passing check, and only boot, console, page or network errors fail it. `rom check` presses come from `--presses`, then `verify.romCheck.presses`, then the kit, then the SDK default. The corner Menu button is hidden in the gameplay screenshots.
