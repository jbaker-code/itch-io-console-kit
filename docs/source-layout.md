# Source layout

Back to [README](../README.md). Related docs: [kit-contract.md](kit-contract.md) (what a kit supplies), [technical.md](technical.md) (how the components interact).

This document maps the repository layout on disk (verified with `ls` on 2026-12-02) and states the rules for adding new files. The `src/tests/` listing reflects files present as of that check and subsequent updates noted inline.

## Code boundaries

Source files are separated into three runtime environments by directory:

- **Browser shell (`src/shell/`):** Browser ES modules folded into the single-file HTML output. Only `boot.mjs` accesses the DOM, `window`, `localStorage`, audio context, or timers. Automated tests enforce this boundary and verify that nothing under `src/shell/` imports an emulator.
- **Node build and CLI (`src/kit/`, `src/build/`, `src/tools/`, `src/index.mjs`):** Runs during kit builds and CLI invocations. Receives the kit manifest at runtime and operates on kit files; imports no console schema, ROM parser, theme, or emulator directly.
- **Desktop and web wrappers (`src/electron/`, `src/itch/`):** Small static files copied into the Electron desktop app and itch.io framing page.

## Directory structure

```text
package.json                  @jbaker-code/itch-io-console-kit 0.1.0, "type": "module", Apache-2.0, exports map, engines.node >=20.11
LICENSE  NOTICE               SDK license and notice; NOTICE ships in every build as NOTICE.console-kit.txt
README.md  CHANGELOG.md  CLAUDE.md  docs/   Documentation; the changelog says what changed, newest first
src/
  index.mjs                   Node entry barrel: defineKit, loadKit, verifyKit, validateAdapter, createDispatcher, SDK_ROOT, importFromKit ...
  kit/                        Kit contract and loading
    define-kit.mjs            defineKit(spec) shape check, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS
    load-kit.mjs              loadKit({ env, kitFile, command, root, projectRoot, bin }): loads the kit manifest and resolves kit.root vs projectRoot
    verify-kit.mjs            verifyKit(kit): behavioral check against a live adapter
    sdk-paths.mjs             SDK_ROOT, SDK_NAME, sdkPath(), sdkVersion(): resolves SDK paths from import.meta.dirname
    kit-require.mjs           importFromKit and helpers: resolves tooling from projectRoot, then kit.root, then SDK_ROOT
  emulator/
    adapter.mjs               Adapter interface documentation and validateAdapter() (the only emulator file in the SDK)
  shell/                      Browser code folded into the single-file HTML
    boot.mjs                  boot(options): entry point called by the kit's entry module; sole module accessing browser globals
    assets.mjs                createAssets(): browser reader for embedded non-module assets
    placeholder.mjs           isSet(): the one "is this metadata set, not null or a <placeholder>" rule, shared by the about screen and the README writer
    index.template.html       HTML page skeleton with three tokens (css, app, title)
    platform.mjs              Reads window.ConsoleKitPlatform when populated by a wrapper
    testhooks.mjs             window.__consoleKit: advanceFrame, press, screen, frameHash ... always present, inert until called
    runtime/                  display, audio, input, fullscreen, storage, loop (one module per browser API boundary)
    screens/                  start-screen, controls-overlay, about-screen, touch-controls, dialog, markup, controller-diagram
    styles/                   base.css, overlay.css, start-screen.css, about.css, touch.css, font.css (themes live in each kit)
  build/                      Node libraries backing the CLI commands
    inline.mjs                Module inliner: foldModules, expandTemplate
    single-file.mjs           buildSingleFile, collectCss, inlineCssUrls, assetBlocks
    layout.mjs                SDK file path constants for build engines, and resolveSampleDir (a kit's sample at example/ or src/example/)
    config.mjs config-walk.mjs config-guide.mjs names.mjs      Config engine factories parameterized by the kit schema
    kit-config.mjs            The layered itch-io-kit.cfg resolver: deepMerge, resolveRawConfig (5 rungs), resolvePaths, whereResolves, setLayer
    kit-config-defaults.json  The SDK's defaults for the console-neutral keys (paths.*, romBuild, icon, credits.*, verify.*, itch.screenshots, electron.icon)
    base-schema.mjs           The SDK's schema entries for those new keys, and extendSchema(kit.schema) which joins them to the kit's schema (the kit's keys are untouched)
    config-error.mjs          ConfigError, shared by config.mjs and kit-config.mjs
    init.mjs                  planInit / applyInit: the scaffolder behind `<command> init` (cfg, itch-io-kit/ skeleton, .gitignore, optional npm scripts); never overwrites
    game-folder.mjs rom-check.mjs doctor.mjs notices.mjs shell-texts.mjs
    itch-zip.mjs itch-images.mjs itch-verify.mjs itch-listing.mjs itch-scenes.mjs
    rom-zip.mjs               The ROM zip (`build rom`): the raw ROM, HOW-TO-RUN.txt and licenses/, through itch-zip.mjs's writeZipEntries
    electron-app.mjs electron-package.mjs icon.mjs image.mjs png.mjs
    dev-server.mjs release.mjs build-all.mjs output-set.mjs rom-source.mjs version-check.mjs deterministic.mjs move-aside.mjs scratch-root.mjs
  tools/                      CLI infrastructure
    dispatcher.mjs            createDispatcher, SUITE_TABLE
    lib/router-kit.mjs        Shared startup prelude for every suite router; also exports layeredConfig and layeredPaths, the layered-config calls routers and the Electron spec share
    electron/test-options.mjs   The pure parts of `electron test`: the --game/--sample parse and the choice of game folder (unit-tested; the spec imports it)
    <suite>/<suite>-router.mjs  init, build, doctor, config, rom, itch, electron, dev, vendor, release, sample (init and sample take flags, not verbs)
    README.md                 Tool ledger listing every router, its verbs, and exit codes
  electron/                   main.js, window-state.js, electron-builder.config.js (copied into desktop builds)
  itch/                       frame.html (size-generic itch.io framing page), listing.template.md
  assets/                     fonts/ (Press Start 2P, OFL.txt, SOURCE.md) and icon/cartridge.svg (fallback icon)
  tests/
    unit/                     node:test suites, one *.test.mjs per module or boundary (60 files, including resolve-sample-dir.test.mjs for resolveSampleDir, layered-paths.test.mjs for layeredConfig and layeredPaths, init-sample.test.mjs for init, sample and the starter listing, and external-project.test.mjs for Three Roots and kit-config.test.mjs for the config stack)
    browser/                  Playwright specs against the fixture console single file, plus lib/ (build-fixture, check-chromium, env, page, variants, and cross-origin.mjs exporting startCrossOrigin({ file, sandbox, gameHeaders }) via ./tests/*)
    electron/                 Playwright _electron spec against a built fixture app, plus lib/ (build-fixture-zips.mjs)
    stranger/                 The stranger test (`npm run test:stranger`, not in `npm test`): stranger.test.mjs packs the SDK and the fixture kit, installs them into an empty project under <os.tmpdir()>/itch-io-console-kit/stranger/ and runs the six first-consumer steps; lib/stranger-env.mjs holds the disk gate, pack, install, snapshot and zip-search helpers
    lib/                      fixture-kit.mjs (copies fixture to os.tmpdir() and symlinks SDK), png-decode.mjs, source-audit.mjs (delete and scratch audits run over src/ by cleanup-guards.test.mjs and exported via ./tests/* for kits)
    fixtures/
      console/                Minimal synthetic console kit ("Fixture Pocket"); see below
      good/ no-rom/ two-roms/ bad-header/ bad-mapper/ dup-keys/ big-icon/ placeholder-text/ reserved-name/   Config and game-folder fixtures
      inline/                 Inliner test fixtures: defaults, diamond, live, namespace, reexport, refuse, tricky
      png/  roms/  nes-pad.mjs
```

`src/tests/fixtures/nes-pad.mjs` is the only file in `src/` referencing the NES. It preserves the NES pad geometry as golden test data to confirm the controller diagram renders byte-for-byte identically.

## Fixture console

`src/tests/fixtures/console/` implements Fixture Pocket, a synthetic console that serves as both the SDK test target and the minimal worked example for [kit-contract.md](kit-contract.md):

```text
package.json  LICENSE  NOTICE  make-rom.mjs
bin/fixture-itch                    CLI entry point (3 lines wrapping createDispatcher)
example/                            Complete game folder: game.fix, build-config.json (the old settings file name, still read), about.md, icon.svg, itch-listing.md, privacy-policy.txt; built by `fixture-itch sample` or `--game example`, never picked up on its own
src/kit.mjs                         Kit manifest
src/console.mjs                     DISPLAY, PAD, THEME_DEFAULT
src/build/schema.mjs rom.mjs        Config schema and ROM header modules
src/emulator/fixture-adapter.mjs    Synthetic core: deterministic frames and tone, seven buttons, optional async startup delay
src/shell/entry.mjs                 Inliner entry point
src/shell/styles/theme-fixture.css
src/assets/                         fixture.bin and fixture-glue.js (non-module asset pair; omitted from manifest by default)
src/vendor/fakecore/                LICENSE and VERSION for the synthetic emulator
```

The fixture directory has no `node_modules`. Tests that build or invoke its CLI copy it into `os.tmpdir()/itch-io-console-kit/fixture-kits/fixture-kit-*/` and symlink `node_modules/@jbaker-code/itch-io-console-kit` to this repository (`src/tests/lib/fixture-kit.mjs`), mirroring a real downstream kit installation.

## Reference implementation: Game Boy kit

[itch-io-gameboy-kit](https://github.com/jbaker-code/itch-io-gameboy-kit) is the first real kit built against this package from scratch. It demonstrates a WebAssembly emulator, a non-NES resolution, and a single-player pad. See its full tree in [itch-io-gameboy-kit/docs/source-layout.md](https://github.com/jbaker-code/itch-io-gameboy-kit/blob/main/docs/source-layout.md):

```text
src/kit.mjs                   Manifest: shell.assets lists glue (script) and wasm (binary), vendor is null, itch.titleFrame is 500
src/console.mjs               DISPLAY (160 x 144, single aspect 10:9), 420 x 300 handheld PAD, THEME_DEFAULT
src/emulator/binjgb-core.mjs  Pure adapter factory accepting glue factory and wasm bytes
src/emulator/binjgb-page.mjs  Browser factory reading Binjgb from globalThis and wasm from embedded assets
src/emulator/binjgb-node.mjs  Node factory reading both files from src/vendor/binjgb/ (zero-argument createAdapter)
src/vendor/binjgb/            binjgb.js, binjgb.wasm, LICENSE, VERSION (commit, wasm build commit, sha256 per file)
scripts/vendor-binjgb.mjs     Manual vendoring script for pinned upstream files (binjgb has no npm package)
```

It imports from the SDK strictly through `package.json` `exports`, duplicates no SDK files, and imports `startCrossOrigin` and `check-chromium.mjs` from this package's `./tests/*` export.

## Reference implementation: Game Gear kit

[itch-io-game-gear-kit](https://github.com/jbaker-code/itch-io-game-gear-kit) is the third real kit and demonstrates a plain-JavaScript emulator with no npm package. See its full tree in [itch-io-game-gear-kit/docs/source-layout.md](https://github.com/jbaker-code/itch-io-game-gear-kit/blob/main/docs/source-layout.md). Key differences from the Game Boy kit:

```text
src/kit.mjs                            Manifest: empty shell.assets, vendor is null, two aspects (10:9 and 4:3), itch.titleFrame is 80
src/console.mjs                        DISPLAY (160 x 144), 420 x 260 landscape handheld PAD (buttons named one and two), THEME_DEFAULT
src/emulator/mastersystem-adapter.mjs  Single synchronous adapter shared by browser and Node (no core/page/node split)
src/vendor/mastersystem/               mastersystem.mjs (single esbuild bundle), LICENSE, VERSION (commit, esbuild version, sha256 of bundle and sources)
scripts/vendor-mastersystem.mjs        Downloads pinned tarball via curl, verifies source sha256s, runs esbuild in extracted repo, verifies bundle sha256
src/tests/unit/scratch-rule.test.mjs   Runs console-kit's tests/lib/source-audit.mjs over the kit's src/, scripts/, and bin/
```

See [kit-contract.md](kit-contract.md) section 18 for details. The only SDK addition prompted by this kit was exporting `src/tests/lib/source-audit.mjs` (section 17).

## Rules for adding files

1. **Keep browser code pure at import time.** Place browser modules under `src/shell/` and ensure importing them has no side effects. Pass external dependencies (DOM, clock, storage, adapter) as parameters; only `boot.mjs` accesses real browser globals.
2. **Keep console-specific details out of the SDK.** Read dimensions, button names, file extensions, and ROM header logic from the kit manifest (`kit.display`, `kit.schema.BUTTONS`, `kit.romExtensions`, `kit.rom`). Validate with the two grep checks in [docs/testing.md](testing.md).
3. **Pass `kit`, `root`, and `projectRoot` to build engines.** New modules in `src/build/` should resolve kit files from `root` (`kit.root`), user game files and build outputs from `projectRoot` (defaulting to `root`) at the folders `resolvePaths` gives (`paths.game`, `paths.dist`, `paths.releases`; `itch-io-kit/...` by default, never a bare `game/` or `dist/`), and SDK files through `layout.mjs`. Do not walk `node_modules`.
4. **Update the tool ledger for new CLI verbs.** Adding a verb requires one router edit, one build library module, and a matching entry in `src/tools/README.md`. The dispatcher only tracks suite names.
5. **Place unit tests in `src/tests/unit/<module>.test.mjs`.** Run tests against the fixture kit and write scratch output under `os.tmpdir()`, never inside the repository. A test that packs and installs the kit (heavy, minutes of disk and time) goes in `src/tests/stranger/`, not here.
6. **Declare public paths in `package.json` `exports`.** Kits and the single-file inliner resolve SDK imports exclusively through the `exports` map.
7. **Use neutral `console-kit` prefixes.** DOM IDs, storage keys, CSS custom properties, globals, inliner tokens, and environment variables must use the `console-kit` naming convention (`#console-kit-config`, `window.__consoleKit`, `--console-kit-background`, `<<console-kit:css>>`, `CONSOLE_KIT_KIT`).
