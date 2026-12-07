# Source layout

Back to the [README](../README.md). Siblings: [kit-contract.md](kit-contract.md) for what a kit supplies, [technical.md](technical.md) for how the pieces work together.

This maps the tree as it is on disk (checked with `ls` on 2026-12-02), and gives the rules for adding a file. The test folders are being filled by the test-writer, so the files listed under `src/tests/` are the ones I saw, not a promise.

## The idea

There are three kinds of code here, and which folder a file is in tells you where it runs:

- **Page code** (`src/shell/`): browser modules the build folds into the one HTML file. Only `boot.mjs` touches the document, `window`, `localStorage`, the audio context or the clock. A test enforces that and also that nothing here imports an emulator.
- **Node code** (`src/kit/`, `src/build/`, `src/tools/`, `src/index.mjs`): runs in the kit's build and CLI. It receives the kit manifest and works on the kit's files. It imports no schema, ROM module, theme or emulator of its own.
- **Electron and itch frame** (`src/electron/`, `src/itch/`): small files the build copies into the desktop app and the itch.io page.

## The tree

```
package.json                  @codercowboy/console-kit 0.1.0, "type": "module", Apache-2.0, exports map, engines.node >=20.11
LICENSE  NOTICE               the SDK's own; NOTICE ships in every build as NOTICE.console-kit.txt
README.md  CLAUDE.md  docs/   this documentation
src/
  index.mjs                   Node barrel: defineKit, loadKit, verifyKit, validateAdapter, createDispatcher, SDK_ROOT, importFromKit ...
  kit/                        the kit seam
    define-kit.mjs            defineKit(spec) shape check, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS
    load-kit.mjs              loadKit({ env, kitFile, command, root, bin }): how a router finds the kit across the process boundary
    verify-kit.mjs            verifyKit(kit): the behavioural check against a live adapter
    sdk-paths.mjs             SDK_ROOT, SDK_NAME, sdkPath(), sdkVersion(): the SDK's own location from import.meta.dirname
    kit-require.mjs           importFromKit and friends: resolve optional tooling from the kit's node_modules first
  emulator/
    adapter.mjs               the adapter interface as documentation and validateAdapter(). The only emulator file here.
  shell/                      page code, folded into the single file
    boot.mjs                  boot(options): the entry the kit's entry module calls; the only module touching the real world
    assets.mjs                createAssets(): the page's reader for non-module assets
    index.template.html       the page skeleton, with three tokens (css, app, title)
    platform.mjs              reads window.ConsoleKitPlatform if a wrapper filled it
    testhooks.mjs             window.__consoleKit: advanceFrame, press, screen, frameHash ... always present, inert until called
    runtime/                  display audio input fullscreen storage loop: each a choke point for one browser API
    screens/                  start-screen controls-overlay about-screen dialog markup controller-diagram
    styles/                   base.css overlay.css start-screen.css about.css font.css (no theme here, themes are the kit's)
  build/                      Node libraries behind the commands
    inline.mjs                the module inliner: foldModules, expandTemplate
    single-file.mjs           buildSingleFile, collectCss, inlineCssUrls, assetBlocks
    layout.mjs                where the SDK's own files are, for the engines
    config.mjs config-walk.mjs config-guide.mjs names.mjs      the config engine as factories over the kit's schema
    game-folder.mjs rom-check.mjs doctor.mjs notices.mjs shell-texts.mjs
    itch-zip.mjs itch-images.mjs itch-verify.mjs itch-listing.mjs itch-scenes.mjs
    electron-app.mjs electron-package.mjs icon.mjs image.mjs png.mjs
    dev-server.mjs release.mjs build-all.mjs version-check.mjs deterministic.mjs move-aside.mjs scratch-root.mjs
  tools/                      the CLI
    dispatcher.mjs            createDispatcher, SUITE_TABLE
    lib/router-kit.mjs        the prelude every router starts with
    <suite>/<suite>-router.mjs  build doctor config rom itch electron dev vendor release
    README.md                 the tool ledger: every router, its verbs, its exit codes
  electron/                   main.js, window-state.js, electron-builder.config.js (copied into the desktop app)
  itch/                       frame.html (the itch.io page frame, size-generic), listing.template.md
  assets/                     fonts/ (Press Start 2P, OFL.txt, SOURCE.md) and icon/cartridge.svg (the fallback icon)
  tests/
    unit/                     node:test, one *.test.mjs per module or seam (49 files on 2026-12-03, source-audit.test.mjs the newest)
    browser/                  Playwright specs against the fixture console's single file, plus lib/ (build-fixture, check-chromium, env, page, variants, and cross-origin.mjs: startCrossOrigin({ file, sandbox, gameHeaders }), which kits import through the ./tests/* export)
    electron/                 Playwright _electron spec against a built fixture app, plus lib/ (build-fixture-zips.mjs)
    lib/                      fixture-kit.mjs (copy the fixture to os.tmpdir() and link the SDK), png-decode.mjs, source-audit.mjs (the delete and
                              scratch audits cleanup-guards.test.mjs runs over src/ and a kit runs over its own tree, through the ./tests/* export)
    fixtures/
      console/                the fixture console kit: a complete tiny kit, see below
      good/ no-rom/ two-roms/ bad-header/ bad-mapper/ dup-keys/ big-icon/ placeholder-text/ reserved-name/   config and game-folder fixtures
      inline/                 fold fixtures: defaults diamond live namespace reexport refuse tricky
      png/  roms/  nes-pad.mjs
```

`src/tests/fixtures/nes-pad.mjs` is the one place the NES appears in `src/`: the NES pad data, kept as a golden so the controller-diagram test proves the SDK still draws it byte for byte.

## The fixture console

`src/tests/fixtures/console/` is Fixture Pocket, a made-up console. It is a whole kit in miniature and it is also the best worked example of [kit-contract.md](kit-contract.md):

```
package.json  LICENSE  NOTICE  make-rom.mjs
bin/fixture-itch              the CLI: 3 lines around createDispatcher
example/                      a complete game folder: game.fix, build-config.json, about.md, icon.svg, itch-listing.md, privacy-policy.txt
src/kit.mjs                   the manifest
src/console.mjs               DISPLAY, PAD, THEME_DEFAULT
src/build/schema.mjs rom.mjs  the schema and ROM modules
src/emulator/fixture-adapter.mjs   a fake core: deterministic frames and tone, seven buttons, optional delay (async setup)
src/shell/entry.mjs           the inliner entry
src/shell/styles/theme-fixture.css
src/assets/                   fixture.bin and fixture-glue.js, the non-module asset pair (not listed in the manifest by default)
src/vendor/fakecore/          LICENSE and VERSION for the fake emulator
```

It has no `node_modules`. Tests that build or run its CLI copy it to `os.tmpdir()/itch-io-console-kit/fixture-kits/fixture-kit-*/` and symlink `node_modules/@codercowboy/console-kit` to this repo (`src/tests/lib/fixture-kit.mjs`), which is the real shape of a kit that depends on the SDK.

## The Game Boy kit, a second worked example

`../itch-io-gb-kit` is the first real kit written against this package. Where the fixture shows the smallest complete kit, the Game Boy kit shows what changes for a WebAssembly emulator, a different picture and one pad. Its tree, one line per file, is in its own [source-layout.md](../../itch-io-gb-kit/docs/source-layout.md):

```
src/kit.mjs                   the manifest: shell.assets lists the glue (script) and the wasm (binary), vendor is null, itch.titleFrame is 500
src/console.mjs               DISPLAY (160 x 144, one aspect 10:9), a 420 x 300 handheld PAD, THEME_DEFAULT
src/emulator/binjgb-core.mjs  the adapter, pure: takes the glue's factory and the wasm bytes
src/emulator/binjgb-page.mjs  the page factory: reads Binjgb off the global and the wasm from the embedded assets
src/emulator/binjgb-node.mjs  the Node factory: reads both files from src/vendor/binjgb/ (createAdapter takes no argument in Node)
src/vendor/binjgb/            binjgb.js, binjgb.wasm, LICENSE, VERSION (commit, wasm build commit, sha256 of each)
scripts/vendor-binjgb.mjs     fetches the pinned files by hand, because binjgb has no npm package
```

The rules above held for it with no exception. It imports nothing from the SDK except through the exports map, it keeps no copy of an SDK file, and its browser specs import `startCrossOrigin` and `check-chromium.mjs` from this package's `tests/*` export instead of carrying copies.

## The Game Gear kit, a third worked example

`../itch-io-game-gear-kit` is the third real kit and the opposite case from the Game Boy kit: a plain-JavaScript emulator that has no npm package. Its tree, one line per file, is in its own [source-layout.md](../../itch-io-game-gear-kit/docs/source-layout.md). What differs from the other two:

```
src/kit.mjs                          the manifest: shell.assets is empty, vendor is null, display has two aspects (10:9 and 4:3), itch.titleFrame is 80
src/console.mjs                      DISPLAY (160 x 144), a 420 x 260 landscape handheld PAD with buttons named one and two, THEME_DEFAULT
src/emulator/mastersystem-adapter.mjs  the adapter, one synchronous module for the page and Node (no core/page/node split)
src/vendor/mastersystem/             mastersystem.mjs (one esbuild bundle), LICENSE, VERSION (commit, esbuild version, sha256 of the bundle and of each source)
scripts/vendor-mastersystem.mjs      curl the pinned tarball, check each source's sha256, esbuild in the extracted repo, check the bundle's sha256
src/tests/unit/scratch-rule.test.mjs runs this package's tests/lib/source-audit.mjs over the kit's own src, scripts and bin
```

[kit-contract.md](kit-contract.md) section 18 says what it needed that the first two didn't show. Its one SDK change is the exported `src/tests/lib/source-audit.mjs` (section 17).

## Rules for adding a file

1. **Page code goes in `src/shell/` and does nothing at import.** Take every outside thing (document, clock, storage, adapter) as an argument. Only `boot.mjs` calls the real ones.
2. **No per-console facts anywhere in the SDK.** If you need a width, a button name, a file extension or a header format, it comes from the kit (`kit.display`, `kit.schema.BUTTONS`, `kit.romExtensions`, `kit.rom`). The two greps in the [testing doc](testing.md) are the check.
3. **A new engine in `src/build/` takes `kit` (and `root`) as arguments.** Read kit files from `kit.root`, SDK files through `layout.mjs`. Do not walk `node_modules`.
4. **A new verb is one router change plus one library module.** The dispatcher knows only suite names. Add the verb's line to `src/tools/README.md` in the same change.
5. **A new unit test goes in `src/tests/unit/<module>.test.mjs`** and builds from the fixture kit. Scratch goes under `os.tmpdir()`, never in the project.
6. **A new exported path means a new `exports` entry in `package.json`.** Files not reachable through the map cannot be imported by a kit, and the inliner reads the same map, so a file the kit's entry imports must be in it.
7. **Neutral names only.** DOM ids, storage prefix, CSS custom properties, globals and inliner tokens use the `console-kit` prefix (`#console-kit-config`, `window.__consoleKit`, `--console-kit-background`, `<<console-kit:css>>`, `CONSOLE_KIT_KIT`).
