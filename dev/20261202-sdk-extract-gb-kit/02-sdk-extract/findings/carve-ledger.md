# Carve ledger

One line per row of `dev/20261202-initial-research/carve-map.md`, plus the rows the build plan added. `done` = carried out as the map says; `deviated` = carried out differently, with the reason and a pointer to `deviations.md` (D-numbers). Paths under `src/` are in this repo. "Kit" rows are not carried out here by design (they stay in the NES kit, or exist as the fixture console's own copy).

Written by the builder, 2026-12-02. Open rows: none.

## src/shell/

| Row | Status | Where / note |
| --- | --- | --- |
| `app.mjs` -> `shell/boot.mjs` (3a) | done | `src/shell/boot.mjs`: `boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix, assetsPrefix, win })`, async-tolerant (D4), no import of any adapter. Tests: `boot.test`, `shell-boundary.test`, `single-file.test`. |
| (new, kit) `shell/entry.mjs` | done | The fixture's own: `src/tests/fixtures/console/src/shell/entry.mjs`. |
| `index.template.html` | done | Neutral ids/tokens; canvas 1x1, `data-theme=""` (boot sets both). |
| `platform.mjs` | done | `ConsoleKitPlatform`. |
| `testhooks.mjs` | done | `__consoleKit`. |
| `runtime/display.mjs` | deviated | Map said "as-is"; the `8:7`/`4:3` vocabulary was hard-wired, so it takes an injected `aspects` table (D1). |
| `runtime/audio.mjs` | done | As-is (prose only). |
| `runtime/input.mjs` | done | As-is. |
| `runtime/fullscreen.mjs` | done | As-is. |
| `runtime/storage.mjs` | done | Prefix comes from `boot({ storagePrefix })`, default `console-kit` (D14). |
| `runtime/loop.mjs` | done | As-is. |
| `screens/start-screen.mjs` | done | Takes the injected `pad`; untitled fallback is `Game`. |
| `screens/controls-overlay.mjs` | done | Takes the injected `pad`. |
| `screens/about-screen.mjs` | done | Repo link comes from `config.harness.repoUrl/name`; no repo constant. |
| `screens/dialog.mjs`, `screens/markup.mjs` | done | As-is. |
| `screens/controller-diagram.mjs` | done | Drawing shell only; geometry is the kit's `pad` (D2). NES pad drawn byte for byte from data: `screens.test` against `fixtures/nes-pad.mjs` golden. |
| (new, kit) pad-geometry data | done | Fixture's `src/tests/fixtures/console/src/console.mjs` (`PAD`); NES pad as test data `src/tests/fixtures/nes-pad.mjs`. |
| `styles/base.css`, `overlay.css`, `start-screen.css`, `about.css` | done | `--console-kit-background`. |
| `styles/theme-nes.css` | kit | Stays with the NES kit. The fixture ships `theme-fixture.css`. The `@font-face` moved to the SDK's new `styles/font.css` (D3). |
| (new) `styles/font.css` | done | Plan-added row (D9). |
| (new) `shell/assets.mjs` | done | S11, `createAssets`. |

## src/emulator/

| Row | Status | Where / note |
| --- | --- | --- |
| `adapter.mjs` | done | Docstring says factory and `load()` may be async; shape unchanged. |
| `jsnes-adapter.mjs`, `nes.mjs` | kit | Not copied. The fixture's fake core is `fixtures/console/src/emulator/fixture-adapter.mjs`. |
| `vendor/jsnes/**` | kit | Not copied; no emulator in the SDK. |

## src/build/

| Row | Status | Where / note |
| --- | --- | --- |
| `inline.mjs` (3b) | done | `foldModules({ entry, roots, packages, root })`, bare specifier of a listed package resolved through its `exports` map, labels independent of node_modules; `splitBare`/`resolveExport` exported for the dev server. Tests `inline.test`, `single-file.test`. |
| `single-file.mjs` | done | Takes `kit`; SDK + kit stylesheets merged; asset blocks (S11); `harness: { version, name, repoUrl }` in the page config. |
| `schema.mjs`, `rom.mjs` | kit | Not copied; the fixture has its own (`fixtures/console/src/build/`). |
| `config.mjs` | deviated | Schema-bound factory `createConfigEngine(schema, { romExtensions })` / `configFor(kit)` (D6, the plan's pattern 1). |
| `config-walk.mjs`, `config-guide.mjs` | deviated | `walkFor(kit)`, `renderConfigGuide({ kit, ... })`; same pattern. |
| `game-folder.mjs` | done | `kit` parameter: ROM extensions and the reserved emulator licence name. |
| `rom-check.mjs` | deviated | `runRomCheck` is async (async adapters); `isOneColour(..., skipColumns)` and the default press list are kit-supplied (`kit.romCheck`) (D7). |
| `doctor.mjs` | deviated | Checks read `ctx.kit`; boot precomputed by async `gatherContext` (`ctx.boot`, plan R9); `describe` may be a function of ctx (D8). |
| `notices.mjs` | deviated | `kitFiles(kit)`/`buildNames(kit)`, `controlsLines(config, { pad, buttons })`; adds the SDK's own `NOTICE.console-kit.txt` to every zip (D10). |
| `shell-texts.mjs` | deviated | Kit statements via `kit.texts`; the page's licence list gains an `sdk` entry, the comment carries the SDK NOTICE (D10). |
| `icon.mjs` | done | Fallback icon is the SDK's (kit may override via `shell.fallbackIcon`). |
| `png.mjs`, `image.mjs`, `names.mjs`, `deterministic.mjs`, `move-aside.mjs`, `build-all.mjs`, `version-check.mjs`, `release.mjs` | done | `names.mjs` is a schema-bound factory (`namesFor`); `move-aside.mjs` lost its default root (D5); `build-all.mjs` takes `command`; version-check and electron-package resolve `@electron/asar` through `importAsar(kit)`. |
| `dev-server.mjs` | deviated | Two trees (`/kit/`, `/sdk/`), on-the-fly rewrite of SDK package imports, asset routes (D11). |
| `itch-zip.mjs`, `itch-listing.mjs`, `itch-images.mjs`, `itch-verify.mjs` | done | `kit` parameter; frame size from `kit.display` (D12); embed default is 3x the picture. |
| `itch-scenes.mjs` | deviated | Per-game scene table removed; `kit.itch.scenes` (R7, ruling Q4). |
| `electron-app.mjs`, `electron-package.mjs` | done | Window size from `kit.display` (floors 720/480 high keep the screens usable), description `a/an <name> game` (Q6). |
| (new) `layout.mjs` | done | Plan-added: SDK paths. |

## src/tools/ (the CLI)

| Row | Status | Where / note |
| --- | --- | --- |
| `nes-itch.js` -> `createDispatcher` (3c) | done | `src/tools/dispatcher.mjs`; kit handed over in `CONSOLE_KIT_KIT/COMMAND/BIN`. Tests `cli.test`. |
| `README.md` (tool ledger) | done | `src/tools/README.md`, kept honest by `cli.test`. |
| nine routers | done | `src/tools/<suite>/<suite>-router.mjs`, all through `lib/router-kit.mjs` (new, plan-added); `vendor` is driven by `kit.vendor` (D13, plan D12). |
| (new, kit) `bin/<name>-itch` | done | Fixture: `src/tests/fixtures/console/bin/fixture-itch`. |

## src/assets/, src/itch/, src/electron/

| Row | Status | Where / note |
| --- | --- | --- |
| `fonts/*` | done | `src/assets/fonts/` (SOURCE.md updated for `font.css`). |
| `icon/cartridge.svg` | done | Title is now "Cartridge". |
| `itch/frame.html`, `itch/listing.template.md` | deviated | Frame fits any picture shape (D12); template names the emulator and picture size from the kit. |
| `electron/main.js`, `window-state.js`, `electron-builder.config.js` | done | `consoleKit` package key, `CONSOLE_KIT_*` env. |

## src/tests/

| Row | Status | Where / note |
| --- | --- | --- |
| `unit/*` | done | See `test-ledger.md` for the per-file account. |
| `unit/shell-boundary.test.mjs` | done | Rewritten for `boot.mjs`; adds the no-adapter-import rule. |
| `unit/rom*.test`, `emulator.test`, `apu-probe.test` | kit | `emulator.test`'s `validateAdapter` cases became `adapter.test`; the rest stays with the kit. |
| `browser/*`, `lib`, config | done (lib + config); specs left for the test-writer | `lib/` and `playwright.config.mjs` carried and made env-driven (Q3); the ten specs are the test-writer's step. |
| `electron/*` | see handoff | Left for the test-writer unless the fork noted otherwise in `HANDOFF.md`. |
| `fixtures/*` | done | `good no-rom two-roms bad-header bad-mapper dup-keys big-icon placeholder-text reserved-name inline png` carried (ROMs regenerated as `.fix` by `console/make-rom.mjs`), the jsnes fold fixture left out. |
| `lib/png-decode.mjs` | done | Carried. |
| (new) fixture console | done | `src/tests/fixtures/console/`, `src/tests/lib/fixture-kit.mjs`. |

## Repo-root and per-kit files

| Row | Status | Where / note |
| --- | --- | --- |
| `package.json` | done | `@codercowboy/console-kit`, `exports`, no runtime dependency, optional peers; `jsnes` appears nowhere (also not in the lockfile). |
| `bin/nes-itch` | kit | Fixture's `bin/fixture-itch`. |
| `README.md`, `CLAUDE.md`, `docs/*` | handed to the documentarian | Not written by the builder. |
| `example/**`, `game/` | kit | The fixture's `example/` stands in. |
| `LICENSE`, `NOTICE` | done | Apache-2.0 text; NOTICE names the SDK and credits the font. |
