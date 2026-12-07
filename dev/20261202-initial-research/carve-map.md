# Carve map: every NES-kit source file and where it goes

The file-by-file extraction behind the [build plan](../20261202-initial-version/plan.md). Source tree: `../../../itch-io-nes-kit/src/` (and the repo root files below it). Read [notes.md](notes.md) first for the seam analysis the "transformation" column leans on.

Destinations:

- **SDK** — moves into this package (`itch-io-console-kit`). Console-agnostic.
- **SDK (generalise)** — moves into the SDK but needs a change named in the transformation column (a seam from [plan.md §3](../20261202-initial-version/plan.md#3-the-boundary-the-hard-part)).
- **Kit** — stays per-console; each console kit owns its own copy/version.
- **New** — does not exist in the NES kit; the carve creates it.

## src/shell/

| Path | Destination | Transformation |
| --- | --- | --- |
| `app.mjs` | SDK (generalise) → `shell/boot.mjs` | Seam 3a. The body becomes `boot({ createAdapter, ... })`; the one console-specific line (`import { createJsnesAdapter }`, app.mjs:31) is deleted and the adapter factory comes in as an argument. Neutral naming (seam 3d). |
| — | New (Kit) → `src/shell/entry.mjs` | The kit's inliner entry point: imports the SDK `boot` and its own adapter, calls `boot({ createAdapter })`. ~5 lines. |
| `index.template.html` | SDK (generalise) | Neutral token names and DOM ids (seam 3d). |
| `platform.mjs` | SDK (generalise) | Neutral global name (`window.ConsoleKitPlatform`). |
| `testhooks.mjs` | SDK (generalise) | Neutral global (`window.__consoleKit`). |
| `runtime/display.mjs` | SDK | As-is. Already driven entirely by the adapter's `width`/`height`/`aspect`/`scaling`. |
| `runtime/audio.mjs` | SDK | As-is, and already parameterised (`volume`, `highPassHz`). The jsnes-specific values (gain 4, the 90 Hz DC-blocker) stay per-kit, in the kit's schema defaults and adapter (tier B). |
| `runtime/input.mjs` | SDK | As-is. Keymap → adapter buttons; button names come from `adapter.constants.buttons`. |
| `runtime/fullscreen.mjs` | SDK | As-is. |
| `runtime/storage.mjs` | SDK (generalise) | As-is logic; the `nes-itch:<slug>:` prefix becomes a neutral prefix the boot passes in. |
| `runtime/loop.mjs` | SDK | As-is. fps comes from `adapter.constants.fps`. |
| `screens/start-screen.mjs` | SDK | As-is. |
| `screens/controls-overlay.mjs` | SDK | As-is. |
| `screens/about-screen.mjs` | SDK | As-is. |
| `screens/dialog.mjs` | SDK | As-is. |
| `screens/markup.mjs` | SDK | As-is. |
| `screens/controller-diagram.mjs` | SDK (generalise) | The drawing shell stays in the SDK; the **pad geometry** (which buttons, where) becomes data the kit supplies, keyed off the console's button list. |
| — | New (Kit) → pad-geometry data | The per-console controller layout the diagram renders. |
| `styles/base.css` | SDK | Neutral CSS custom-property names. |
| `styles/overlay.css` | SDK | As-is. |
| `styles/start-screen.css` | SDK | As-is. |
| `styles/about.css` | SDK | As-is. |
| `styles/theme-nes.css` | Kit → `theme-<console>.css` | The per-console look. SDK defines the theme contract (the custom properties a theme must set); each kit ships its own file. |

## src/emulator/

| Path | Destination | Transformation |
| --- | --- | --- |
| `adapter.mjs` | SDK | The interface + `validateAdapter()`, as-is. The SDK's central export. No `describe()` is added and `constants.mappers` is not renamed (tier B, ruled out 2026-12-02); ROM-variant values stay per-kit. |
| `jsnes-adapter.mjs` | Kit (NES only) | The jsnes implementation. Each new kit writes its own (`gambatte-adapter.mjs`, etc.). |
| `nes.mjs` | Kit (NES only) | Console facts (resolution, aspect, fps, buttons, supported ROM variants), surfaced through the adapter. |

## src/vendor/

| Path | Destination | Transformation |
| --- | --- | --- |
| `vendor/jsnes/**` | Kit (NES only) | The pinned emulator + LICENSE + VERSION. Sets the NES kit's licence tier. Each kit vendors its own emulator; the SDK vendors none (plan.md §4). |

## src/build/

Almost all console-agnostic. The SDK owns these; the kit calls them through the CLI it gets from the SDK.

| Path | Destination | Transformation |
| --- | --- | --- |
| `inline.mjs` | SDK (generalise) | Seam 3b: `boundary` → a set of allowed roots (kit `src/` + SDK package dir); allow the one SDK bare specifier to resolve into `node_modules`; neutral token/reserved-prefix names. |
| `single-file.mjs` | SDK (generalise) | Neutral tokens and the inlined data-block ids (seam 3d). |
| `schema.mjs` | Kit | Tier B, ruled out: not generalised into a console-parameterised builder. Each kit owns its schema (NES facts baked in: the eight buttons, the `8:7`/`4:3` aspects, `.nes`, the `nes` theme name, the gain-4 default). The SDK config and doctor engines consume the kit's schema by injection. |
| `config.mjs` | SDK | As-is, but takes the kit's schema as input instead of importing a baked-in one. |
| `config-walk.mjs` | SDK | As-is; reads the kit's schema. |
| `config-guide.mjs` | SDK | As-is; renders the kit's schema. |
| `game-folder.mjs` | SDK | As-is. The `game/`/`example/`/`--game` contract is console-agnostic. |
| `rom.mjs` | Kit | iNES header parsing is NES-specific and stays a per-kit module (tier B, ruled out: no adapter `describe()` seam). The SDK doctor calls it. |
| `rom-check.mjs` | SDK | The headless-boot framework stays in the SDK; it calls the kit's rom module for header facts. |
| `doctor.mjs` | SDK | As-is; the ROM check calls the kit's rom module and reads the kit's schema. The checks themselves are console-agnostic. |
| `notices.mjs` | SDK | As-is. The credits name the emulator (from the kit) and the SDK itself. |
| `shell-texts.mjs` | SDK | As-is. |
| `icon.mjs` | SDK | As-is. |
| `png.mjs` | SDK | As-is. |
| `image.mjs` | SDK | As-is. |
| `names.mjs` | SDK | As-is. |
| `deterministic.mjs` | SDK | As-is. |
| `move-aside.mjs` | SDK | As-is. |
| `build-all.mjs` | SDK | As-is. |
| `version-check.mjs` | SDK | As-is. |
| `release.mjs` | SDK | As-is. |
| `dev-server.mjs` | SDK | As-is. Serves the SDK shell unbundled + the kit's ROM/config/texts. |
| `itch-zip.mjs` | SDK | As-is. |
| `itch-listing.mjs` | SDK | As-is. |
| `itch-scenes.mjs` | SDK | As-is. |
| `itch-images.mjs` | SDK | As-is. |
| `itch-verify.mjs` | SDK | As-is. |
| `electron-app.mjs` | SDK | As-is. |
| `electron-package.mjs` | SDK | As-is. |

## src/tools/ (the CLI)

| Path | Destination | Transformation |
| --- | --- | --- |
| `nes-itch.js` | SDK (generalise) → `createDispatcher(...)` | Seam 3c. The dumb dispatcher becomes a factory parameterised by command name + tagline. |
| `README.md` (tool ledger) | SDK | The ledger moves with the tools. |
| `<suite>/nes-itch-<suite>-router.mjs` (build, doctor, config, rom, itch, electron, dev, vendor, release) | SDK (generalise) | Routers move to the SDK; the command name they print is passed in. |
| — | New (Kit) → `bin/<name>-itch` | A few lines calling `createDispatcher({ command: 'gb-itch', ... })`. Replaces the NES kit's `bin/nes-itch` PATH shim. |

## src/assets/

| Path | Destination | Transformation |
| --- | --- | --- |
| `fonts/PressStart2P-Regular.ttf` + `OFL.txt` + `SOURCE.md` | SDK (shared) | The shared pixel font, inlined by `single-file.mjs`. A kit may override (open point, plan.md §7). |
| `icon/cartridge.svg` | SDK (generic default) | The fallback icon. A kit may ship its own if a cartridge is wrong for the console. |

## src/tests/

| Path | Destination | Transformation |
| --- | --- | --- |
| `unit/*` on schema, loader, inliner, names, notices, doctor, screens, runtime, single-file, move-aside, release, etc. | SDK | The SDK's own regression suite. |
| `unit/shell-boundary.test.mjs` | SDK | The app.mjs-only rule, now the boot.mjs-only rule. |
| `unit/rom*.test.mjs`, `unit/emulator.test.mjs`, `unit/apu-probe.test.mjs` | Kit (split) | Console-specific ROM/adapter behaviour lives with the kit; the generic harness around them stays in the SDK. |
| `browser/*`, `browser/lib/`, `browser/playwright.config.mjs` | SDK | The Playwright suite runs against a built single file; the SDK runs it against a fixture ROM, each kit against its example. |
| `electron/*` | SDK | The `_electron` suite. |
| `fixtures/*` (good, no-rom, two-roms, bad-header, bad-mapper, …) | SDK + Kit (split) | The config/game-folder fixtures are console-agnostic (SDK); the ROM fixtures and the bad-header/bad-mapper cases are console-specific (Kit). |
| `lib/png-decode.mjs` | SDK | Test helper. |

## Repo-root and per-kit files

| Path | Destination | Transformation |
| --- | --- | --- |
| `package.json` | SDK (generalise) | Becomes a publishable package: an `exports` map for `shell/boot.mjs`, the build library and the dispatcher; the `jsnes` dependency drops (no emulator in the SDK). Each kit's `package.json` depends on `@codercowboy/console-kit` and keeps its own emulator dep. |
| `bin/nes-itch` | Kit | Per-kit thin shim (see src/tools). |
| `README.md`, `CLAUDE.md` | SDK + Kit (both) | The SDK gets its own README/CLAUDE.md; each kit keeps its own with its one true licence statement. Templates for the kit docs live in the SDK. |
| `docs/emulators.md`, `docs/licensing.md`, `docs/prd.md`, `docs/*` | Kit (templates in SDK) | Each kit states its own emulator, tier and config truth; the SDK ships the templates and its own technical docs. |
| `example/**` | Kit | The example ROM + game folder is per-console; the SDK ships a tiny fixture ROM only for its own tests. |
| `game/` (`.gitkeep`, `README.md`) | Kit | The user's folder; its contract (file-name table) is generated by the SDK's `game-folder.mjs` + schema. |
| `LICENSE`, `NOTICE` | SDK + Kit (both) | The SDK carries Apache-2.0; each kit carries its own tier's text. |

## Roll-up

- **Moves to the SDK unchanged or lightly:** all of `runtime/`, all of `screens/` bar the diagram geometry, the base/overlay/start/about CSS, most of `build/` (`schema.mjs` and `rom.mjs` excepted), the Electron shell, the itch frame/templates, the font, most tests.
- **Moves to the SDK with a named seam (the four seams):** `app.mjs`→`boot.mjs` (3a), `inline.mjs` (3b), `nes-itch.js`+routers (3c), the neutral-naming rename across the shell and template (3d). The former seam 3e (an adapter `describe()`) is retired; ROM-header handling stays per-kit.
- **Stays per-kit:** the vendored emulator, the adapter implementation, console facts, the theme, the pad geometry, the example ROM, the licence paperwork, the bin name, the filled-in docs, and — tier B — the config schema (`schema.mjs`), the ROM-header module (`rom.mjs`) and the jsnes audio tuning.
- **One genuinely new thing per kit:** the ~5-line `shell/entry.mjs` that injects the adapter into the SDK's boot.
