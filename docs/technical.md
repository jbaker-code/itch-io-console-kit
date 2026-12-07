# @codercowboy/console-kit: technical details

Back to the [README](../README.md). Siblings: [kit-contract.md](kit-contract.md) (the shapes), [source-layout.md](source-layout.md) (the tree), [testing.md](testing.md) (the suites).

This is the deep dive: why the package is cut where it is and how the pieces meet. If you only want to build a kit, the contract doc is enough. Claude wrote the code and I directed it, so some of the oddities below are "that is how the NES kit did it and I did not redesign it". Where a line says **observed** I ran it, where it says **read** I got it from the code and did not run it.

## The 10,000-foot view

A console kit wraps one ROM in one emulator and produces three things from a single `build`: one HTML file, an itch.io zip, and unsigned Electron apps. About five-sixths of that work does not depend on the console, so it lives here. The SDK knows the shell, the build, the CLI and the doctor. The kit knows the emulator, the config schema, the ROM header, the theme, the controller drawing and the legal wording. Everything the kit knows reaches the SDK in one of exactly two ways: an object handed to `boot()` in the page, or the kit manifest handed to the Node engines.

```mermaid
flowchart LR
  subgraph kit[a kit repo]
    M[src/kit.mjs manifest]
    E[src/shell/entry.mjs]
    B[bin/command]
  end
  subgraph sdk[@codercowboy/console-kit]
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

| Part | Runs | Job |
|---|---|---|
| Kit manifest (`kit.mjs`) | Node | One plain object with every per-console fact. `defineKit` validates and freezes it. |
| Entry (`shell/entry.mjs`) | Browser | Calls `boot()` with the adapter factory, aspects, pad and default theme. |
| `boot.mjs` | Browser | Reads the inlined config, texts and ROM, makes the adapter, wires display, loop, audio, input, screens, fullscreen, storage. The only module that touches the document. |
| Inliner (`build/inline.mjs`) | Node | Folds the entry's import graph into one script, expands the page template. |
| Dispatcher (`tools/dispatcher.mjs`) | Node | Picks a suite and spawns its router as a child process. |
| Routers (`tools/<suite>/`) | Node | Parse arguments, load the kit, call the build libraries. |
| Build libraries (`build/`) | Node | The actual work: config, doctor, notices, itch zip, Electron app, dev server. |

The design rule under all of it: **the SDK holds mechanisms, the kit holds facts.** If a module needs a number, a name or a file format, it asks the kit.

## Two roots

The NES kit read one `root` for both "my own files" and "the project's files". Once the SDK is a dependency, those are different folders, so everything is split:

- SDK-owned files (the page template, the stylesheets, the font, the Electron shell, the itch frame, the cartridge icon) are found from the SDK's own location: `SDK_ROOT = path.resolve(import.meta.dirname, '../..')` in `src/kit/sdk-paths.mjs`. It never walks `node_modules`. **Observed:** from a scratch project with `"@codercowboy/console-kit": "file:<repo>"`, `npm install` (npm 11.20.0) made a symlink and `sdkVersion()` and `SDK_ROOT` printed the repo's own real path, so a link, a registry install and this repo itself all agree.
- Kit-owned files (`game/`, `example/`, `dist/`, `tmp/`, `LICENSE`, `NOTICE`, `package.json`, the vendored emulator, kit stylesheets, the entry) are read from `kit.root`, which the manifest supplies.

`src/build/layout.mjs` is where the engines get SDK paths, so there is one place to read.

## The kit across a process boundary

Each suite runs as a child process (the shape is copied from claude-tpm's `tpm`: a dumb dispatcher and one router per suite). A child cannot share the manifest object, so the dispatcher passes three environment variables and `loadKit()` in the child imports the manifest file again:

```
bin/fixture-itch  ->  createDispatcher({ command, tagline, kitFile, bin })
                      run(argv) -> spawnSync(node, [router, ...rest], env: CONSOLE_KIT_KIT, CONSOLE_KIT_COMMAND, CONSOLE_KIT_BIN)
router            ->  routerKit() -> loadKit({ env }) -> import(CONSOLE_KIT_KIT) -> defineKit(default export)
```

A fourth variable, `CONSOLE_KIT_ROOT`, overrides `kit.root` for the whole run, and `loadKit` sets the frozen kit's `root` to it so every engine agrees. That is how the tests aim the CLI at a scratch copy. A router that needs to run the CLI again (`build all` runs the doctor, icon, single, itch and electron) calls `spawnCli`, which runs `node <CONSOLE_KIT_BIN> ...`; without `CONSOLE_KIT_BIN` it throws a clear message instead of guessing a path. **Observed:** the help menu (exit 0), an unknown suite (exit 2 and the `try <command> --help` line), and a real verb (`doctor`, then `build single`) through the fixture bin all behave as the contract says.

## The inliner and the fold

The shipped file is one `index.html`. The source is a tree of small ES modules, and `foldModules({ entry, roots, packages, root, read })` turns the tree into one script body:

- each module becomes an arrow-function scope that returns a frozen namespace of getters, dependencies first, each module exactly once;
- imports become `const` bindings read from those namespaces;
- labels in the output are relative to `root`, or `@codercowboy/console-kit/src/<path>` for files under the SDK, so the bytes do not depend on where `node_modules` is.

`roots` is the list of folders a folded file may live under (the kit's `src` and the SDK's `src`, passed by the single-file builder). `packages` is `{ '@codercowboy/console-kit': { dir, exports } }`, and a bare specifier is allowed only if its package name is a key, resolved through that package's `exports` map (an exact key or a `*` pattern, string targets only). **Observed**, from a scratch project that depends on this repo by `file:`:

```
import "left-pad" is a bare specifier; the single file can only fold relative imports of files under ./, @codercowboy/console-kit/src/, or the packages @codercowboy/console-kit
import "@codercowboy/console-kit/kit/nope.mjs": no such file (@codercowboy/console-kit/src/kit/nope.mjs)
e5.mjs:1: dynamic import("./e3.mjs") is not allowed in the single file (file:// blocks it); use a static import
```

The fold also refuses cycles, import attributes, `export let` and `export var`, destructured or multi-declarator `export const`, a named import of a binding the exporting module reassigns, `<!--` in a module, and identifiers starting `__consoleKit` (reserved for the fold). The full list is in the `inline.mjs` header.

**Top-level `await` is refused.** Each module is folded into a plain arrow function, where `await` cannot parse, so the fold stops. **Observed** on 2026-12-02: folding a module whose first line is `await 1;` gives `InlineError: src/a.mjs:1: top-level await is not supported in the single file (each module is folded into a plain function); await inside an async function, or start the work from the adapter factory`. An `await` inside an `async` function is fine. (An earlier version of this doc said the fold accepted it and emitted broken code; that was true then and was fixed in this phase, deviation D20.) This matters for WebAssembly: an Emscripten or wasm-bindgen glue module often uses `import.meta.url`, top-level `await` or dynamic `import()`. The way out is the asset mechanism below, or an async `createAdapter`.

**`import.meta` is supported, with a trap.** The folded code is emitted in a `<script type="module">`, so `import.meta` parses and the fold keeps it as written (**observed**: a module exporting `import.meta.url` folds, and the output still contains `import.meta`). The test-writer observed it run in Chromium (deviation D21): `import.meta.url` is the address of the page, because a folded module has no file of its own, and `import.meta.dirname` and `import.meta.filename` are undefined in a browser. So it is not an error, but a kit must not use it to find files from code that is folded into the page.

### Embedding scripts and binaries

For a core that ships as a script plus a `.wasm`, folding is the wrong tool. `kit.shell.assets` lists them and `single-file.mjs` writes them into the page as data blocks (a base64 `<script type="text/plain">` for a binary, a classic `<script>` for a script, which runs before the module script). The page reads them back through `createAssets` and hands the reader to `createAdapter({ assets })`. **Observed:** I built the fixture with both kinds listed and the page had the blocks in the order `config, texts, rom, asset-fixture.bin, asset-fixture-glue, module`, `__fixtureGlue` was set by the script block, and `build check` still reported `fresh`. Details and limits are in [kit-contract.md](kit-contract.md) section 9. **Observed with a real core** (phase 05, 2026-12-02): the Game Boy kit lists binjgb's glue (`script`) and wasm (`binary`), and its built page has the blocks in the order `config, texts, rom, console-kit-asset-binjgb-wasm, console-kit-asset-binjgb-glue, module`. The glue sets `Binjgb` on the page, the adapter hands the wasm bytes to its `instantiateWasm` hook, and the page makes no request: it boots from `file://` with the network blocked, and the picture after 300 frames hashes the same in Chromium and in Node. The wasm is about 118 KB as base64, 13 KB for the glue, 538 KB for the whole file. A worked recipe is in [kit-contract.md](kit-contract.md) section 16.

## The async boot

A WebAssembly emulator needs asynchronous setup, so `createAdapter` and `adapter.load` may both return promises. The catch is that every browser test that reads state right after load assumed the NES's synchronous boot. So `boot()` is an `async` function that awaits **only when it is handed a thenable**: with a synchronous adapter everything up to the first frame runs in the same tick as the call, with an asynchronous one it waits. Callers see `Promise<void>` either way, and `boot` never throws (a failure goes to `#console-kit-error`). On the Node side the same allowance holds (`rom check`, the doctor's boot, `verifyKit` all `await kit.createAdapter()`), and the doctor precomputes the boot into its context so its checks stay synchronous. **Observed** in phase 05: the Game Boy kit's page adapter is async (`createAdapter` returns a promise because binjgb's glue is an `async` function) and it boots in Chromium from `file://`, in an iframe with and without a `sandbox` attribute and in the packaged Electron app. Every Node verb awaited the same factory with no argument: the doctor, `rom check`, `itch verify` and `verifyKit` all ran. The synchronous path is what the fixture and the NES kit use, and both browser suites pass.

## The start screen in a framed page

itch embeds a game in an iframe with a `sandbox` attribute. In a frame like that, Chromium refuses a script's `focus()` until the user has interacted with the page, and writes `Permissions policy violation: focus-without-user-activation is not allowed in this document.` to the console. The start screen used to focus its Start button on boot, so every kit shipped to itch logged that on every load (harmless to play, noisy to anyone reading the console). Found in phase 05 by the sandbox browser test. `start-screen.mjs` now skips `focus()` when `window !== window.top` and `navigator.userActivation.hasBeenActive` is false. A key press still starts the game, because `handleKey` doesn't need a focused button, and a top-level window or a framed one after a click focuses it as before. A unit test covers the three cases (framed with no activation: no focus call, framed after activation: one, top window: one) and the SDK's `I8-2b` browser tests fail with that exact console message without the change. The change reaches the page, so it changed every kit's single-file bytes.

## Determinism and not deleting

The single file is deterministic: **observed**, two `build single` runs on the fixture gave the same sha256, and `build check` rebuilds in memory and byte-compares. Zip dates are fixed (the zip listing shows `01-01-2000`). The tools never delete: building over an existing output moves the old file to `tmp/safe-to-delete/<name>-<timestamp>` in the kit (**observed**: the second `build single` printed "the previous file moved to tmp/safe-to-delete/...").

## The licence trail

The SDK's code is in every single file, and the SDK is Apache-2.0, so its notice travels with every build: `NOTICE.console-kit.txt` in each zip next to the kit's own `LICENSE.txt` and `NOTICE.txt`, an `sdk` entry in the about screen's licence list (the kit, the SDK, the emulator, the font), and the SDK's NOTICE in the HTML licence comment. **Observed:** the fixture's itch zip listed `LICENSE.txt NOTICE.txt NOTICE.console-kit.txt LICENSE.fakecore.txt OFL.txt`. The about-screen entry and the comment I **read** in `shell-texts.mjs`. **Observed** again with the Game Boy kit (phase 05): its itch zip lists `index.html README.txt LICENSE.txt NOTICE.txt NOTICE.console-kit.txt LICENSE.binjgb.txt OFL.txt privacy-policy.txt`, `NOTICE.console-kit.txt` is byte for byte this repo's `NOTICE` (`cmp`), the Mac zip adds `LICENSE.electron.txt` and `LICENSES.chromium.html`, and the page's `console-kit-texts` block has four licence entries (the kit, `sdk`, `binjgb`, the font), so the about-screen entry exists. This was the builder's call (D10), the original plan did not mention it.

## Dependency breakdown

### Packaged (npm) dependencies

`dependencies`: none. The shipped HTML has nothing but the kit's own emulator and the SDK's inlined modules. `peerDependencies`, all optional and pinned exactly: `@playwright/test` 1.65.0, `electron` 45.0.0, `electron-builder` 25.1.8. They are also this repo's `devDependencies` (so its own tests run), next to `@codercowboy/claude-tpm` and `jason-code`, which are `file:` paths for the project tooling. `grep -c jsnes package-lock.json` was 0 at hand-off (the builder's run, I did not repeat it).

### Hard platform requirements

Node 20.11 or newer (`engines`). For the browser suite and the itch images, Chromium from Playwright's cache. For desktop builds, whatever electron-builder needs on that OS. The system `zip` and `unzip` commands: the itch zip is written with `zip -X -j -q` and there is no Node fallback, so a machine without `zip` fails (read from the `itch-zip.mjs` header, I did not remove `zip` to see).

## Built with

[Node.js](https://nodejs.org) and its built-in `node:test` runner, [Playwright](https://playwright.dev) for the browser and Electron suites, [Claude Code](https://claude.com/claude-code) for the writing, and the NES kit's tree as the starting material. The font is [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) under the SIL OFL.
