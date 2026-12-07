# Kit contract

Back to [README](../README.md). Related docs: [technical.md](technical.md) (architecture and rationale), [source-layout.md](source-layout.md) (repository layout), [testing.md](testing.md) (testing a kit).

This document specifies everything a console kit supplies to `@jbaker-code/itch-io-console-kit`. Because the SDK imports no emulator, config schema, ROM parser, theme, pad geometry, or console constants of its own, every console-specific piece comes from the kit. If this document and the code ever disagree, `src/kit/define-kit.mjs` is authoritative.

Reference kits for this contract:

- **Fixture Pocket (`src/tests/fixtures/console/`):** Minimal synthetic console (96 x 64, 7 buttons, `.fix` ROMs) exercising every interface shape.
- **Game Boy kit ([itch-io-gameboy-kit](https://github.com/jbaker-code/itch-io-gameboy-kit)):** First real kit built against this contract from scratch (`binjgb` WebAssembly, 160 x 144 at 10:9, one pad). See [section 16](#16-webassembly-kit-reference-game-boy-kit).
- **Game Gear kit ([itch-io-game-gear-kit](https://github.com/jbaker-code/itch-io-game-gear-kit)):** Plain-JavaScript emulator with no npm package (`mastersystem`, 160 x 144, one pad, two aspects, 7 buttons). See [section 18](#18-pure-javascript-emulator-without-an-npm-package-game-gear-kit) and [section 17](#17-source-audits-source-auditmjs).

**Verification note:** Every contract shape was checked against the code and exercised through the fixture kit (`doctor`, `build single`, `build check`, `itch zip`, `rom info`, `rom check`, `config get`, `config schema`, and a rebuild with `shell.assets` populated). Items marked **unverified** were not executed. Phase 05 (Game Boy kit, 2026-12-02) exercised the previously unverified paths: async `createAdapter`, zero-argument Node calls, `shell.assets` (script + wasm), `itch images` with per-game scenes, `itch.titleFrame`, and the Electron app with WebAssembly.

## Project layout

A console kit follows this directory layout (required files are marked; remaining paths follow fixture conventions):

```text
package.json                        required: name, version (shown on about screen), "type": "module"
LICENSE  NOTICE                     required: kit license and notice, bundled into zips and about screen
bin/<command>                       required: CLI entry point (3 lines wrapping createDispatcher; see section 13)
example/                            complete game folder used by tests; SDK fallback when game/ has no ROM
game/                               user game folder (ROM, build-config.json, privacy-policy.txt, about.md, icon, itch-listing.md)
src/kit.mjs                         required: kit manifest (section 1)
src/console.mjs                     browser-safe constants (DISPLAY, PAD, THEME_DEFAULT), imported by kit.mjs and entry.mjs
src/build/schema.mjs                required: config schema module (section 2)
src/build/rom.mjs                   required: ROM header module (section 3)
src/emulator/*.mjs                  emulator adapter implementation (section 6)
src/vendor/<emulator>/              pinned emulator, LICENSE, and VERSION
src/shell/entry.mjs                 required: single-file inliner entry point (section 9)
src/shell/styles/theme-<id>.css     required: kit theme stylesheet (section 9)
src/assets/                         optional: non-module scripts/binaries for shell.assets, custom fonts
```

`kit.root` is the absolute path to this kit directory. All kit-owned files (`game/`, `example/`, `dist/`, `tmp/`, `LICENSE`, `NOTICE`, `package.json`, vendored emulator, stylesheets, entry module) resolve from `kit.root`. SDK-owned files resolve from the SDK's own location.

## 1. Manifest (`src/kit.mjs`)

`src/kit.mjs` default-exports a plain object (`export default { ... }`). Wrapping it in `defineKit(spec)` (imported from `@jbaker-code/itch-io-console-kit`) is optional; `loadKit()` validates the default export either way, so a manifest with zero SDK imports still loads from any copy (as the fixture does).

| Field | Required | Shape |
| --- | --- | --- |
| `id` | yes | String matching `/^[a-z][a-z0-9-]*$/`. Used for temp-folder names, default command, and default Electron app ID stem. |
| `name` | yes | Console name used in prose (e.g., `"Fixture Pocket"`). |
| `kitName` | yes | Kit repository or package name, used in "Built with", notices, and AI disclosure text. |
| `repoUrl` | yes | Kit repository URL linked from the about screen. |
| `root` | yes | Absolute path to the kit directory: `path.resolve(import.meta.dirname, '..')`. |
| `romExtensions` | yes | Non-empty array of lowercase dotted extensions matching `/^\.[a-z0-9]+$/` (e.g., `['.fix']`). |
| `schema` | yes | `import * as schema from './build/schema.mjs'` (section 2). |
| `rom` | yes | `import * as rom from './build/rom.mjs'` (section 3). |
| `display` | yes | `{ width, height, aspects, defaultAspect }` (section 4). |
| `theme` | yes | `{ default: 'fixture' }`: fallback theme when config omits `shell.theme`. |
| `pad` | yes | Pad geometry object (section 5). |
| `createAdapter` | yes | Adapter factory function (section 6). |
| `emulator` | yes | `{ id, name, licence, licenceFile, licenceName, versionFile? }` (section 7). |
| `texts` | yes | `{ aiStatement, licenceSentence, licenceCommentIntro }` (section 8). |
| `shell` | yes | `{ entry, styleDirs, assets?, fallbackIcon? }` (section 9). |
| `vendor` | no | `null` (default) or vendoring update spec (section 11). |
| `command` | no | CLI command name matching `/^[a-z][a-z0-9-]*$/` (default `<id>-itch`). Overridden by `loadKit` with the dispatcher's configured command so engines read `kit.command`. |
| `licence` | no | Kit license identifier for the about screen's license list (default `Apache-2.0`). |
| `romCheck` | no | `{ presses?: string, skipColumns?: integer >= 0 }` (section 10). Default `{ presses: null, skipColumns: 0 }`. |
| `itch` | no | `{ scenes?: { [slug]: scene }, titleFrame?: integer >= 1 }` (section 12). Default `{ scenes: {}, titleFrame: null }` (`null` defaults to `64`). |

**Notes:**

- `command` is populated only by `loadKit()`. Unit tests importing `src/kit.mjs` directly should load via `loadKit({ kitFile, command })` before passing the kit to functions that print command names (`renderConfigGuide`, routers).
- A kit's `game/README.md` reserved-names documentation must list every filename returned by `reservedFor(kit)` (including `NOTICE.console-kit.txt` and `emulator.licenceName`). Export `pickupFor(kit)`, `reservedFor(kit)`, and `IGNORED_NAMES` from `build/game-folder.mjs` to assert this in tests.
- `defineKit()` throws `KitError` (exported) whose `.problems[]` array lists every validation error (not only the first). The error message begins with `the kit manifest is not valid:` followed by one line per problem. It checks structure and types only, returning a frozen copy with defaults populated (`command`, `licence`, `emulator.versionFile: null`, `shell.assets: []`, `shell.fallbackIcon: null`, `itch: { scenes: {} }`, `romCheck`, `vendor: null`).
- `verifyKit(kit)` (exported, `async`) performs behavioral validation for kit unit tests and returns `[]` on success or an array of error strings. It awaits `kit.createAdapter()` and verifies:
  1. `validateAdapter` passes.
  2. `display.width` and `display.height` match `adapter.constants`.
  3. Every button in `pad.keys` and `pad.names` exists in `adapter.constants.buttons`.
  4. `schema.BUTTONS` equals `adapter.constants.buttons` as a set.
  5. `rom.supportedVariants()` equals `adapter.constants.mappers` as a set.
  6. Every path in `shell.styleDirs` exists.
  7. `shell.entry` exists.

## 2. Schema module (`src/build/schema.mjs`)

The SDK imports no built-in config schema. A kit's schema module must export all 13 names listed in `SCHEMA_EXPORTS`:

```text
SECTIONS, KEYS, KEY_INDEX, TYPES, CROSS_CHECKS, NAME_PLACEHOLDERS, BUTTONS, KEY_CODES, RESERVED_SCHEMES, schemeFromSlug, schemaEntry, defaultsObject, hasPlaceholder
```

Expected shapes (from the fixture):

- `SECTIONS`: Array of `{ id, title, blurb }` in interactive `config walk` order.
- `KEYS`: Array of `{ key, section, type, default, description, help?, validate(value, ctx) }` in walk order. `key` is a dotted path to a `build-config.json` leaf (e.g., `display.aspect`, `keymap.player1.a`). `validate` returns `null` when valid or a message describing the expected value (e.g., `"a non-empty string"`). `ctx` is `{ dir?, config?, files? }`.
- `KEY_INDEX`: Frozen map `{ [key]: entry }`.
- `TYPES`: `{ [type]: { parse(text) } }` for every `type` used in `KEYS` (fixture types: `string`, `string|null`, `boolean`, `enum`, `key`, `buttons|null`, `object`, `number`).
- `CROSS_CHECKS`: Array of `(flatConfig) => [{ key, message }]`.
- `NAME_PLACEHOLDERS`: Allowed `{slug}`-style template tokens for filenames (fixture: `slug`, `version`, `os`, `arch`, `osName`, `title`).
- `BUTTONS`: Array of button names matching `adapter.constants.buttons` as a set.
- `KEY_CODES`: `Set` of valid `KeyboardEvent.code` strings.
- Helpers: `RESERVED_SCHEMES`, `schemeFromSlug(slug)`, `schemaEntry(key)`, `defaultsObject()`, `hasPlaceholder(text)`.

### Required config keys (`SDK_REQUIRED_KEYS`)

SDK modules read the following config keys directly, so `KEY_INDEX` must define all of them (validated by `defineKit`):

```text
title slug version shareUrl rom
display.aspect display.scaling display.background
keymap.player2 keymap.overlay keymap.fullscreen keymap.about keymap.pause keymap.volume
features.startScreen features.controlsOverlay features.aboutScreen features.pauseOnBlur features.fullscreenButton
shell.theme shell.startPrompt shell.controllerDiagram shell.volume
copyright contactEmail privacyUrl privacyUpdated
desktop.scheme desktop.appName desktop.appId desktop.background
names.itchZip names.desktopZip names.desktopFolder targets
```

It must also define one `keymap.player1.<button>` entry per button in `BUTTONS`. Missing keys trigger `schema.KEY_INDEX is missing keys the SDK reads by name: ...`.

To author a new schema, copy a working one (the fixture's or the NES kit's) and update only the console-specific values: the ROM extension validator, `display.aspect` enum, `shell.theme` enum, `shell.volume` default, `desktop.scheme` fallback, and descriptions. Keep the full key set intact ("tier B stays in the kit"): a single-pad console keeps `keymap.player2` accepting only `null` (as in the Game Boy kit), and a single-aspect console keeps `display.aspect` with a single-value enum.

## 3. ROM module (`src/build/rom.mjs`)

Required exports (`ROM_EXPORTS`):

| Export | Shape |
| --- | --- |
| `readHeader(bytes)` | Converts a `Uint8Array` into a header object or throws `RomError`. Must include `fileSize` and `warnings[]` (array of strings) for the `rom-size` doctor check. |
| `RomError` | Error subclass checked via `err instanceof rom.RomError`. |
| `formatSize(n)` | Formats byte counts as strings (e.g., `"16 KB"`, `"23 bytes"`). |
| `supportedVariants()` | Array of integers representing supported cartridge/ROM variants (mappers on NES). |
| `variantOf(header)` | Extracts the integer variant from a header (e.g., `header.mapper`). |
| `variantName(n)` | Human-readable variant name, falling back to `` `${variantWord} ${n}` ``. |
| `variantWord` | Singular label printed by doctor and `rom` verbs (e.g., `"mapper"`, `"cart type"`). |
| `headerName` | Validation description (e.g., `"has a valid FIXT header"`). |
| `describeHeader(header)` | Summary string for the doctor's `rom-header` pass line (e.g., `FIXT, 16 bytes payload, Banked, seed 7`). |

Optional exports:

- `isSupportedVariant(n)`: Defaults to `supportedVariants().includes(n)`.
- `infoRows(header)`: Returns `[[label, value], ...]` to customize `rom info` output. Because `rom info` always prints `file` first and `size` (comparing actual size against `header.expectedSize`) last, `infoRows` should return only the middle rows to avoid duplicating `size`.

`rom info --json` prints the raw object returned by `readHeader`. On the fixture, `rom info` prints `file`, `header`, `cart type 2 (Banked)`, and `size ... matches the header`.

## 4. Display (`display`)

```js
export const DISPLAY = { width: 96, height: 64, aspects: { '3:2': null, '16:9': 16 / 9 }, defaultAspect: '3:2' };
```

- `width` and `height` are positive integers matching `adapter.constants.width` and `adapter.constants.height`.
- `aspects` maps `display.aspect` config values to either `null` (native `width x height`) or a numeric display width-to-height ratio (rendered width is `Math.round(height * ratio)`).
- `defaultAspect` must be a key of `aspects`, and `schema.mjs` must match `display.aspect`'s enum to these keys.

Because both the browser entry (`boot({ aspects })`) and Electron window sizing (`kit.display`) consume `DISPLAY`, define it in `src/console.mjs` and import it from both `kit.mjs` and `entry.mjs`.

Single-aspect consoles are supported directly: the Game Boy kit defines `aspects: { '10:9': null }` and `defaultAspect: '10:9'` (square pixels), and passed all layout, config, screen, and wiring browser specs with no SDK changes.

The canvas scales by the largest integer multiple that fits the viewport: `Math.floor(Math.min(viewportWidth / w, viewportHeight / h))`. For example, a 160 x 144 display scales to 4x in a 768 x 720 window and 5x in an 800 x 720 window. Compute expected scale factors up front when writing layout tests.

## 5. Pad geometry (`pad`)

The start screen and controls overlay render the controller diagram from declarative SVG geometry:

```js
export const PAD = {
  className: 'console-pad',      // <svg class>; theme CSS targets .stage[data-theme="x"] .console-pad
  title: 'Fixture Pocket pad',   // aria-label prefix
  viewBox: '0 0 300 150',
  colors: { light: '#e4e4e4', edge: '#777777' },   // keycap fill and lead stroke
  bodyMarkup: '<rect class="pad-body" .../>...',   // static SVG drawn first (body, d-pad, buttons)
  leads: [[190, 64, 99], [240, 64, 99]],           // [x, y1, y2]: connector lines from buttons to keycaps
  keys: [                                          // keycaps drawn after leads, in order
    { button: 'up', x: 58, y: 92, anchor: 'middle' },   // anchor: 'start' | 'middle' | 'end'
  ],
  names: { up: 'Up', a: 'A' },                     // ordered { button: label } for accessibility and listings
  readmeOrder: ['a', 'b', 'start'],                // button order after d-pad in generated README controls
};
```

Every field is required and non-empty, and every button in `keys` and `names` must exist in `adapter.constants.buttons` (checked by `verifyKit`). Generated README controls list whichever d-pad buttons exist followed by `readmeOrder` filtered to buttons present in the schema, so consoles without Select (such as the fixture) omit it cleanly without printing `undefined`.

Diagram sizing is controlled by the kit's theme stylesheet (for example, `.stage[data-theme="gb"] .gb-pad`). Taller diagrams need explicit viewport-height bounds: the Game Boy kit uses a 420 x 300 handheld diagram sized with `min(400px, 60vh)` (and `min(800px, 62vh)` on large windows) because the NES theme's fixed `400px` width overflowed a 512 x 480 start screen.

## 6. Adapter and `createAdapter`

The SDK communicates with emulators exclusively through an adapter object checked by `validateAdapter` (exported from the package barrel and `@jbaker-code/itch-io-console-kit/emulator/adapter.mjs`). Members defined in `src/emulator/adapter.mjs`:

| Member | Contract |
| --- | --- |
| `load(bytes)` | Accepts a `Uint8Array` of the full ROM, loads it, and powers on. Throws an `Error` describing any problem. May return a promise. |
| `reset()` | Power-cycles the loaded ROM. Throws if no ROM is loaded. |
| `frame()` | Advances one video frame. Throws if the emulated program crashes, and continues throwing on subsequent calls until `load()` or `reset()`. |
| `pixels(out?)` | Returns the last completed frame as row-major RGBA (`width * height * 4` bytes, alpha `255`) in a `Uint8ClampedArray`. Returns black before the first frame. |
| `audioSamples()` | Drains audio generated since the last call as `{ left: Float32Array, right: Float32Array, sampleRate }` (equal lengths, values in `[-1, 1]`). Undrained buffers cap size by dropping the oldest samples. |
| `button(player, name, down)` | Sets button state (`player` 1 or 2, `name` in `constants.buttons`, `down` boolean). Throws on invalid player or button. |
| `constants` | Frozen `{ width, height, pixelAspect: { x, y, ratio }, fps, buttons: [names], mappers: [integers] }`. `width`, `height`, `fps`, and `pixelAspect.ratio` are positive numbers; `buttons` is a non-empty string array; `mappers` is an integer array. |

`validateAdapter` validates interface shape only (throwing a `TypeError` naming the first invalid or missing member) and returns the adapter. Adapter behavior must be verified by the kit's own tests.

### Browser vs. Node invocation (`createAdapter`)

`createAdapter` may be synchronous or async, and is invoked differently in browser and Node contexts:

- **Browser (`boot`):** Calls `createAdapter({ assets })`, passing the embedded asset reader (section 9). Both `createAdapter` and `adapter.load(rom)` may return promises. `boot()` only `await`s values that are thenables, so synchronous adapters finish booting in the same tick.
- **Node (CLI and tests):** `doctor.mjs`, `rom-router.mjs`, `itch-verify.mjs`, and `verify-kit.mjs` call the manifest's `createAdapter()` with **no arguments** and `await` the result. Emulators that require external files (such as `.wasm`) cannot expect an `assets` reader in Node; they must read from disk relative to `import.meta.dirname` (e.g., via `readFileSync` with caching). There is no SDK helper for Node file loading.

The fixture factory accepts `{ assets, delayMs, sampleRate, maxBufferedSamples }` and uses `assets` only when provided. **Observed (phase 05):** The Game Boy kit splits its factory into a browser version reading `assets` and a Node version reading from disk, and `doctor`, `rom check`, `itch verify`, and `verifyKit` all ran through the async zero-argument call. See [section 16](#16-webassembly-kit-reference-game-boy-kit).

### `constants.mappers`

`constants.mappers` holds an array of integers representing whatever hardware variants the console uses. Although the doctor check ID stays `rom-mapper`, the printed label comes from `rom.variantWord` (e.g., `'cart type'` on Game Boy, populated with supported header byte `0x147` values). `verifyKit` requires `constants.mappers` and `rom.supportedVariants()` to match as sets.

## 7. Emulator metadata (`emulator`)

```js
emulator: {
  id: 'fakecore', name: 'fakecore', licence: 'Apache-2.0',
  licenceFile: 'src/vendor/fakecore/LICENSE',      // relative to root; read into about screen and HTML license comment
  versionFile: 'src/vendor/fakecore/VERSION',      // relative to root, JSON { version }; optional (default null)
  licenceName: 'LICENSE.fakecore.txt',             // filename written into every zip
}
```

`id`, `name`, `licence`, `licenceFile`, and `licenceName` are required non-empty strings.

`licenceName` is added to the reserved game-folder filenames list (alongside `README.txt`, `index.html`, `NOTICE.txt`, `NOTICE.console-kit.txt`, `OFL.txt`, `LICENSE.electron.txt`, and `LICENSES.chromium.html`); any user file in `game/` colliding with these names is rejected. On the fixture, `itch zip` produced `index.html`, `README.txt`, `LICENSE.txt`, `NOTICE.txt`, `NOTICE.console-kit.txt`, `LICENSE.fakecore.txt`, `OFL.txt`, and `privacy-policy.txt`, with `LICENSE` and `NOTICE` read from `kit.root`.

The SDK automatically includes its own license attribution in every build: `NOTICE.console-kit.txt` in zips (observed), an `sdk` entry in the about screen's license list (ordered: kit, SDK, emulator, font), and the SDK's `NOTICE` in the HTML license comment (read in `shell-texts.mjs`).

## 8. Texts (`texts`)

The SDK carries no kit-specific legal phrasing. Each kit supplies:

```js
texts: {
  aiStatement: 'Parts of this kit were written with the help of an AI model and reviewed by its author.',
  licenceSentence: ({ harnessVersion, emulatorLabel }) => `This game was built with my-kit ${harnessVersion}, which is Apache-2.0, and runs on ${emulatorLabel}.`,
  licenceCommentIntro: ['LICENCES. This file was built with my-kit and carries the licences of what it contains.', 'Each licence below is quoted in full.'],
}
```

`aiStatement` must be a non-empty string, `licenceSentence` a function, and `licenceCommentIntro` an array of strings. Identifiers containing `harness` (`config.harness`, `harnessVersion`, `data-testid="about-harness-version"`) intentionally refer to the kit, not the SDK.

## 9. Shell configuration (`shell`)

```js
shell: {
  entry: 'src/shell/entry.mjs',        // inliner entry point, relative to root
  styleDirs: ['src/shell/styles'],     // kit stylesheet directories, relative to root; holds theme-*.css
  assets: [],                          // non-module embedded assets (see below)
  fallbackIcon: null,                  // optional path relative to root; defaults to SDK cartridge.svg
}
```

### Browser entry and `boot()`

`src/shell/entry.mjs` imports `boot` from `@jbaker-code/itch-io-console-kit/shell/boot.mjs`, the kit's adapter factory, and `src/console.mjs`, then calls `boot(...)`. Importing `boot.mjs` has no side effects until `boot()` is invoked.

```text
boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix?, assetsPrefix?, win? }) -> Promise<void>
  createAdapter  required. ({ assets }) => adapter | Promise<adapter>
  aspects        required. { [name]: null | number }
  pad            required. pad geometry object
  defaultTheme   required. string; stage data-theme uses config.shell.theme || defaultTheme
  storagePrefix  optional, default 'console-kit'. localStorage keys use `${storagePrefix}:${slug}:ui:v1`.
  assetsPrefix   optional, default 'console-kit-asset-'. ID prefix for embedded asset script blocks.
  win            optional, default window. Used by tests to inject a mock window/document.
```

- `boot()` calls `validateAdapter()` on the returned adapter and never throws; boot failures render in `#console-kit-error` and log to the console.
- Migrated kits with existing player saves can preserve `localStorage` compatibility by passing their prior `storagePrefix` (for example, the NES kit passes `'nes-itch'`).
- Production kit entries omit `assetsPrefix` (which must match the builder's block ID prefix `console-kit-asset-<name>`) and `win` (intended for unit tests).

### Themes

Place theme stylesheets named `theme-<id>.css` inside `shell.styleDirs`. The builder merges SDK and kit stylesheets in deterministic order: `base.css`, then all `theme-*.css` files, then remaining stylesheets, each group sorted in code-point order by filename. Filename collisions between kit and SDK stylesheets fail the build.

The SDK provides `font.css` (`@font-face` for Press Start 2P), so themes do not redeclare the font. The active theme is selected via `shell.theme` (`data-theme`). Every theme must define these CSS custom properties on `.stage[data-theme="<id>"]`:

```text
--ui-font --ui-read-font --ui-text --ui-muted --ui-panel --ui-raised --ui-raised-hover --ui-border
--ui-light --ui-accent --ui-accent-hover --ui-focus --ui-backdrop --ui-size-s --ui-size-m --ui-size-l
```

Themes should also style `.ui-button`, `.ui-button--primary`, `.ui-dialog`, `.dialog-title`, `.dialog-close`, `kbd`, `.hotkeys`, `.controls-list`, `.toast`, and the kit's pad class (see `theme-fixture.css` for a minimal example). The stage background color variable is `--console-kit-background`. Any `url()` in a stylesheet is inlined only if it is a `data:` URL or a relative path inside the SDK's `src/assets/` or the kit's `src/assets/`; all other URLs are rejected with an error naming both directories.

### Non-module assets (`shell.assets`)

Emulators shipping a classic script plus a binary (such as Emscripten glue + `.wasm`) should be listed in `shell.assets` instead of folded:

```js
assets: [
  { name: 'fixture.bin',  file: 'src/assets/fixture.bin',     kind: 'binary' },
  { name: 'fixture-glue', file: 'src/assets/fixture-glue.js', kind: 'script' },
]
```

Rules and runtime behavior:

- `name` must be unique and match `/^[a-z0-9][a-z0-9._-]*$/`; `file` is relative to `kit.root`; `kind` is `'binary'` or `'script'`.
- Assets are emitted sorted by `name` (ensuring deterministic output; verified with `build check` returning `fresh`) after the ROM block and before the folded `<script type="module">`:

```html
<script type="text/plain" id="console-kit-rom" data-encoding="base64"> ... </script>
<script type="text/plain" id="console-kit-asset-fixture.bin" data-encoding="base64">
BwECAwQFBgcICQoLDA0ODw==
</script>
<script id="console-kit-asset-fixture-glue">
globalThis.__fixtureGlue = 42;
</script>
<script type="module"> ...folded code... </script>
```

- `binary` assets become 76-character-wrapped base64 blocks preserving arbitrary bytes verbatim.
- `script` assets become classic `<script>` tags executed before the module script (allowing them to attach globals such as Emscripten's `var Binjgb = ...`). Files that are invalid UTF-8 or contain `</script` or `<!--` fail with an `InlineError` naming the asset.
- In the browser, `assets` (from `createAssets` in `@jbaker-code/itch-io-console-kit/shell/assets.mjs`) provides `has(name)`, `bytes(name)` (cached `Uint8Array`; throws if missing or not base64), `text(name)` (string or `null`), and `names()`. Script assets expose no bytes; they communicate via globals.
- The dev server mirrors this via `/__console-kit/assets.json` and `/__console-kit/asset/<name>`, writing identical DOM blocks during dev boot (tested in `assets.test.mjs`; `dev serve` was not run manually).
- **Observed (phase 05):** The Game Boy kit's packaged macOS Electron app instantiates WebAssembly directly from the embedded base64 block via `instantiateWasm` with zero network requests. This works because the Electron app sets no Content-Security-Policy; adding a CSP later would require `'wasm-unsafe-eval'` in `script-src` (enforced by `electron.test.mjs`).
- Built HTML files reference no external URLs (`src=` or `href=`) for assets; the Game Boy kit's `kit-build.test.mjs` pins the exact six URLs present in the page (license and about links).

## 10. ROM check options (`romCheck`)

`rom check` and the doctor boot check execute the ROM headless with a button schedule:

- `romCheck.presses`: Comma-separated `<button>@<frames>` schedule used when no CLI override is provided (default `'start@60,a@60'`). Frame counts are **relative to the previous press**, not power-on. **Observed:** With the Game Boy kit's `'start@180,start@76,a@76,a@136'`, `rom check` printed `presses start@180, start@256, a@332, a@468 (frame numbers from power-on, held 4 frames)`. On the fixture, it printed `presses start@60, a@120 ... ran 240 frames with no emulator error`.
- `romCheck.skipColumns`: Number of leftmost pixel columns ignored by the flat-color screen check (default `0`). The NES kit sets `skipColumns: 8` because the NES intentionally blanks its left 8 columns. The Game Boy kit keeps `skipColumns: 0` and reuses the NES press list to navigate One Hundred Squares menus (color counts across the five captures: `2, 2, 2, 3, 3` on original Game Boy and `2, 2, 2, 4, 4` on Game Boy Color).

## 11. Vendoring (`vendor`)

Set `vendor: null` when the kit does not use the SDK's npm-based vendor updater. Both `vendor update` and `vendor verify` then exit 1 with `this kit has no vendored emulator (kit.vendor is null), so there is nothing to update` (observed on `vendor update`).

To use the built-in `vendor` suite for an npm-packaged JS emulator:

```js
vendor: {
  package: 'jsnes',                               // npm package copied from <root>/node_modules/<package> (or --from)
  dir: 'src/vendor/jsnes',                        // destination relative to root (or --to)
  from: 'src',                                    // source subdirectory inside package ('' for package root)
  include: (rel) => boolean,                      // '/'-separated relative path filter inside `from`
  refuseGlobals: /\b(window|document|...)\b/,     // regex of disallowed globals, or null (e.g., wasm glue)
  checkImports: true,                             // `verify` resolves relative imports inside tree (JS cores only)
  licenceFile: 'LICENSE',                         // license file copied from package alongside tree
}
```

`vendor update` verifies the version against the kit's `package.json` `devDependencies`, stages files under `os.tmpdir()`, moves any existing vendor directory aside, and writes a `VERSION` tree-hash file; `vendor verify` recomputes and checks hashes against it (read from `vendor-router.mjs` and covered by `vendor.test.mjs` against a fake npm package; not run manually with a real spec). Note that the doctor's `dev-deps` check expects any pinned emulator dependency to be installed, which is why the fixture sets `vendor: null`.

**Emulators without an npm package** (such as `binjgb` or `mastersystem`) also set `vendor: null` and manage vendoring via a kit script (e.g., `scripts/vendor-binjgb.mjs` fetching pinned files, verifying sha256 hashes, and writing `VERSION`) plus a unit test (`vendor.test.mjs` checking sizes, hashes, license text, and absence of `fetch(` / `XMLHttpRequest` in `src/`). Running `vendor update` or `vendor verify` on such a kit exits 1 with `this kit has no vendored emulator (kit.vendor is null)` (**observed**), even though `vendor` appears in `--help`. Ensure the kit's `VERSION` JSON includes a `version` string (such as a short commit hash) because the SDK displays it in the about screen and `README.txt` (e.g., `"binjgb 666cb0c"`).

## 12. Itch scenes and `itch.titleFrame` (`itch`)

### `itch.scenes`

`itch images` drives the built page via `window.__consoleKit` to capture screenshots. Without a per-slug scene entry, it presses `start` and captures `screenshot-2-play.png` after 300 frames and `screenshot-3-later.png` after 1200 frames. Kits can define custom per-game scenes:

```js
itch: { scenes: { 'my-game': {
  play: { name: 'screenshot-2-play.png',  steps: [['wait', 500], TAP('start', 6, 300)] },
  mode: { name: 'screenshot-3-later.png', steps: [['wait', 500], TAP('start', 6, 1200)] },
} } }
```

Supported step tuples: `['wait', frames]`, `['hold', button]`, `['release', button]`, and `TAP(button, holdFrames = 6, framesAfter = 30)` (exported from `@jbaker-code/itch-io-console-kit/build/itch-scenes.mjs`, producing `['tap', button, hold, after]`). Begin scenes with a `['wait', N]` long enough for the title screen to accept input. **Observed (phase 05):** The Game Boy kit ran two custom scenes (title wait, Start tap, menu navigation, held A with directional taps) capturing mid-play and ripple boards.

### `itch.titleFrame`

`itch verify` check 3 embeds the built game in a cross-origin iframe with `localStorage` throwing, starts playback with a key press, advances `titleFrame` frames, holds Start for 6 frames, advances 54 more frames, and asserts the screen changed.

The default (`64`) matches the fixture ROM. Real games often ignore Start during intro animations: One Hundred Squares ignores Start until roughly frame 390, so both the NES and Game Boy kits set `titleFrame: 500` (**observed** on both Game Boy Squares builds; omitting it failed check 3 with `the picture did not change after a Start press`). Set `titleFrame` to a frame where your example ROM's title screen accepts Start.

## 13. CLI dispatcher (`bin/<command>`)

```js
createDispatcher({ command, tagline, kitFile, suites = SUITE_TABLE, bin = process.argv[1] }) -> { run(argv), help() }
```

| Option | Shape |
| --- | --- |
| `command` | String matching `/^[a-z][a-z0-9-]*$/`, printed in help and router messages. Throws `TypeError` if invalid. |
| `tagline` | Single-line summary printed at the top of `--help`. |
| `kitFile` | Absolute path to `src/kit.mjs`. Throws `TypeError` if relative. |
| `suites` | `{ name: [routerPathRelativeToDispatcherDir, blurb] }`. Defaults to `SUITE_TABLE` (`build`, `doctor`, `config`, `rom`, `itch`, `electron`, `dev`, `vendor`, `release`). Kits may add or remove suites. |
| `bin` | Absolute path to the kit's CLI file, used by routers that invoke the CLI recursively (e.g., `build all`). |

`run(argv)` accepts arguments after the command name and returns an exit code: `0` for no arguments, `help`, `--help`, or `-h`; `2` for an unknown suite (`fixture-itch: unknown suite 'nope' (try fixture-itch --help)`, observed); otherwise the child router's exit code.

The dispatcher spawns each suite router as a child process with `CONSOLE_KIT_KIT`, `CONSOLE_KIT_COMMAND`, and `CONSOLE_KIT_BIN`. Passing `--project <dir>` (or setting `CONSOLE_KIT_PROJECT`) targets an external game project workspace (`projectRoot`); when the kit is installed inside `node_modules/` and neither `CONSOLE_KIT_PROJECT` nor `CONSOLE_KIT_ROOT` is set, the dispatcher defaults `CONSOLE_KIT_PROJECT` to `process.cwd()`. Setting `CONSOLE_KIT_ROOT` externally overrides `kit.root` for test isolation (see [technical.md](technical.md)).

Add `"bin": { "<command>": "bin/<command>" }` and any npm script aliases manually in the kit's `package.json`.

## 14. Kit `package.json` and `node_modules` requirements

- `version` (semver): Read from `kit.root` by `loadKit()` and displayed on the about screen next to the game's version.
- `engines.node` (`>=20.11`): Read by the doctor's `node-version` check.
- **Tooling dependencies:** Pin exact versions in the kit's `dependencies` (for kits installed into external ROM repositories) or `devDependencies`: `@playwright/test` `1.65.0` (icon rasterization, `itch images`, browser tests), `electron` `45.0.0`, and `electron-builder` `25.1.8` (desktop builds). `importFromKit` resolves from `projectRoot` first (finding npm-hoisted packages in external ROM repos), then `kit.root`, then the SDK. `doctor` emits `warn playwright-chromium` if Chromium is missing and `error dev-deps` if required dependencies are not installed (checking `dependencies` + `devDependencies` inside a cloned kit repo, and `dependencies` + non-optional `peerDependencies` when installed in an external project).
- Sufficient free disk space is required for the doctor's `free-disk` check.

## 15. Exported package paths

Public paths declared in `package.json`'s `exports` map:

```text
"."                          src/index.mjs   Node barrel: defineKit, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS, loadKit, verifyKit,
                                             importFromKit, resolveFromKit, requireFromKit, importAsar, SDK_ROOT, SDK_NAME, sdkPath, sdkVersion,
                                             validateAdapter, ADAPTER_METHODS, ADAPTER_CONSTANTS, createDispatcher, SUITE_TABLE
"./package.json"
"./shell/*"                  src/shell/*     Browser code: boot.mjs, assets.mjs, runtime/, screens/, styles/ ...
"./emulator/adapter.mjs"
"./kit/*"  "./build/*"
"./tools/dispatcher.mjs"
"./electron/*"               src/electron/*  Desktop app files; kit Electron tests import window-state.js (place, FRAME)
"./tests/*"                  SDK test helpers and fixtures: tests/lib/source-audit.mjs, tests/browser/lib/cross-origin.mjs ...
```

Verified by installing this repository via `file:` into a scratch project: importing the barrel (20 exports), `shell/boot.mjs`, `emulator/adapter.mjs`, `build/single-file.mjs`, and `tools/dispatcher.mjs` all succeeded, while unexported paths (`@jbaker-code/itch-io-console-kit/src/index.mjs`, `@jbaker-code/itch-io-console-kit/itch/frame.html`) failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`.

## 16. WebAssembly kit reference (Game Boy kit)

[itch-io-gameboy-kit](https://github.com/jbaker-code/itch-io-gameboy-kit) is the reference implementation for a WebAssembly emulator (`binjgb`, compiled with Emscripten). Key implementation steps:

1. **Vendor upstream files:** Place `binjgb.js` (classic script setting `Binjgb` on `globalThis`), `binjgb.wasm`, upstream `LICENSE`, and `VERSION` (commit, upstream URL, per-file sha256) in `src/vendor/binjgb/`. Set `vendor: null` in the manifest and keep `scripts/vendor-binjgb.mjs` as the reproducible fetch script (section 11).
2. **Declare both files in `shell.assets` (section 9):** `{ name: 'binjgb-glue', file: 'src/vendor/binjgb/binjgb.js', kind: 'script' }` and `{ name: 'binjgb-wasm', file: 'src/vendor/binjgb/binjgb.wasm', kind: 'binary' }`.
3. **Split the adapter into three modules:**
   - `binjgb-core.mjs`: Pure factory taking the glue factory and wasm bytes; no `node:` imports or global reads. Instantiates via `instantiateWasm` so no network fetch occurs.
   - `binjgb-page.mjs`: `createPageAdapter({ assets })` reads `Binjgb` from `globalThis` and wasm bytes via `assets.bytes('binjgb-wasm')`; passed to `boot()`.
   - `binjgb-node.mjs`: Zero-argument `createNodeAdapter()` reads and caches both files from `src/vendor/binjgb/` and evaluates the glue via `new Function(glueText + ';return Binjgb;')()`. Exported in `src/kit.mjs` as `createAdapter`. Guard against browser-entry imports reaching `node:fs` with a unit test (`kit.test.mjs`).
4. **Make `createAdapter` async:** Required because the Emscripten glue factory is async. `boot()` and all Node callers await it (section 6).
5. **Validate ROMs in `rom.mjs` before calling the core:** `binjgb` attempts to execute almost any byte sequence; call `rom.mjs` inside `adapter.load()` so invalid files throw `RomError`.
6. **Test undocumented emulator quirks early:** Four quirks found in `binjgb` required dedicated tests: `binjgb` frees the passed ROM buffer (test reset equals fresh load), frame buffer alpha starts at `0` before frame 1 (test black before first frame), the prebuilt wasm swapped left/right audio channels (test hard-panned tone), and browser vs. Node pixels must match (golden frame hash). Synthetic test ROMs built from a valid header checksum plus a few opcodes suffice for tone and flat-picture tests without committing sample ROMs.
7. **Test in a sandboxed iframe early:** Import `startCrossOrigin({ file, sandbox, gameHeaders })` from `@jbaker-code/itch-io-console-kit/tests/browser/lib/cross-origin.mjs` (`./tests/*` export) with `sandbox: ''` or `'allow-scripts'` rather than copying it (**observed** resolving and running in the Game Boy kit). Similarly, invoke `check-chromium.mjs` from `node_modules/@jbaker-code/itch-io-console-kit/src/tests/browser/lib/` in `pretest:browser`.

### Gaps identified by downstream kits

Items surfaced during phase 03 (NES kit rewire) and phase 05 (Game Boy kit), now documented in the sections below:

| Topic | Location / resolution |
| --- | --- |
| `boot()` `assetsPrefix` and `win` options | Section 9 (optional; rarely set by kits). |
| `shell.assets` format and browser reader | Section 9. |
| Loading `.wasm` in Node without `assets` | Section 6 and step 3 above (no SDK helper; read from disk in kit). |
| `itch.titleFrame` default (`64`) | Section 12 (`500` for Game Boy Squares ROMs; `80` for Game Gear because it accepts Start earlier and moves unaided later — see section 18). |
| Relative frame counts in `romCheck.presses` | Section 10. |
| Console-specific meanings of `constants.mappers` | Section 6. |
| Single-pad and single-aspect consoles | Sections 2, 4, and 5 (no SDK changes required). |
| Sandboxed iframe `focus()` permissions policy violation | SDK change S8 below and step 7 above. |
| Electron CSP and `'wasm-unsafe-eval'` | Section 9 and `electron.test.mjs`. |
| Kit tests enforcing scratch and delete rules (NES port verifier found missing kit coverage for root-level temp paths and `path.resolve(os.tmpdir())` guards) | Section 17. |
| Itch screenshot frame boxes (sized for 256 x 240) with non-NES resolutions | No SDK change needed: 160 x 144 renders at 784 x 704 on cover (4.9x) and 7x on 1920 x 1080 screenshots. An 8-pixel tile spans 38–39 px at 4.9x without noticeable unevenness, so integer scaling was not added to `itch/frame.html` (can be added if finer-pixel games need it). |

Two console-neutral SDK changes landed during the Game Boy phase:

- **S7:** `startCrossOrigin` gained `sandbox` and `gameHeaders` parameters (covered by `cross-origin-helper.test.mjs` and the `I8-2b` browser tests).
- **S8:** `src/shell/screens/start-screen.mjs` skips `focus()` on the Start button when framed (`window !== window.top`) and `navigator.userActivation.hasBeenActive` is `false`, eliminating Chromium's `Permissions policy violation: focus-without-user-activation is not allowed in this document.` console error on itch.io embeds while keeping keyboard start working. Because this updates browser code, it changed single-file output hashes across kits (NES copy sha256 changed from `661b3c7d...9ece` to `12157315...a217`).

## 17. Source audits (`source-audit.mjs`)

Two repository rules from `CLAUDE.md` are enforced via static text audits rather than runtime tests: no code deletes files outside its own scratch cleanup, and all scratch directories live under `<real tmpdir>/<project folder>/` via `scratchRoot(root)` / `scratchDir(root, ...parts)` (`build/scratch-root.mjs`). Both audits are exported from `@jbaker-code/itch-io-console-kit/tests/lib/source-audit.mjs` (used by the SDK's `cleanup-guards.test.mjs`):

```js
import { deleteAudit, scratchAudit, listSources } from '@jbaker-code/itch-io-console-kit/tests/lib/source-audit.mjs';
const files = listSources(ROOT, ['src', 'scripts', 'bin']);   // .mjs/.js and bin/ scripts; skips vendor, fixtures, and node_modules
const scratch = files.flatMap((rel) => scratchAudit(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')));
const deletes = files.flatMap((rel) => deleteAudit(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'), { isTest: rel.startsWith('src/tests/') }));
// assert.deepEqual(scratch, []); assert.deepEqual(deletes, []);
```

- `scratchAudit` ignores comments and string interiors and flags:
  - `path.resolve(os.tmpdir())` (does not resolve macOS's `/var` -> `/private/var` symlink, breaking cleanup guards)
  - Any `os.tmpdir()` call not wrapped in `fs.realpathSync(...)`
  - Constructing paths directly on `fs.realpathSync(os.tmpdir())` (via `path.join`, `path.resolve`, `mkdtempSync`, `mkdirSync`, template literals, or `+ 'text'`)
  - `process.env.TMPDIR`, `TMP`, or `TEMP`
- Guard comparisons such as `d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)` are allowed.
- Reviewed exceptions use an inline `source-audit: allow` comment explaining why. The SDK has five: doctor and build free-disk checks, `createRun`'s `tmp` fallback, directories refused by `moveAside`, and an expected value in `scratch-root.test.mjs`.
- `deleteAudit` matches the original `cleanup-guards.test.mjs` audit, with its exemption (`move-aside.mjs`) configurable via an `exempt` option.

**Observed (2026-12-03, Game Gear build phase):** The Game Gear kit's `scratch-rule.test.mjs` runs both audits over its repository and fails on both NES port verifier mutations in a scratch copy — M3 (scratch directory at `<real tmpdir>/console-kit/...`) and M4 (cleanup guard using `path.resolve(os.tmpdir())`) — and flags the same mutations on NES kit files (`dev/20261203-gg-kit/02-gg-kit-build/tools/s1-mutations.mjs`). Neither the NES nor Game Boy kit runs these audits yet (running on the Game Boy kit currently flags one line in `schema.test.mjs` using `os.tmpdir()` as a `cwd`).

## 18. Pure-JavaScript emulator without an npm package (Game Gear kit)

[itch-io-game-gear-kit](https://github.com/jbaker-code/itch-io-game-gear-kit) is the reference implementation for a pure-JavaScript emulator with no npm package (`mastersystem`, compiled from TypeScript). Unlike the Game Boy kit (section 16), it requires no `shell.assets`, no three-file adapter split, and no async `createAdapter`. Key patterns:

1. **Vendor a single reproducible bundle:** `scripts/vendor-mastersystem.mjs` downloads a pinned commit tarball with `curl` into `scratchDir(...)`, verifies sha256 hashes for upstream `LICENSE` and every `.ts` source included in the bundle (not the tarball itself, since GitHub does not guarantee byte-stable archives), writes a minimal re-export entry, builds via `npx esbuild@<pinned>`, verifies the bundle's sha256, moves prior files aside, and copies `mastersystem.mjs`, `LICENSE`, and `VERSION` into `src/vendor/mastersystem/`. `esbuild` is omitted from `package.json`, and the manifest sets `vendor: null` (section 11). **Observed (2026-12-03):** Ran cleanly over the network in 4 seconds with a matching sha256.
2. **Run `esbuild` with the extracted repository as `cwd`:** `esbuild` embeds `// path` comments relative to its working directory. Running from outside the extracted repo leaks machine-specific scratch paths into comments and breaks hash reproducibility. Running with the extracted repo as `cwd` produced identical `85,775`-byte bundles across two scratch paths. Pin the `esbuild` version (noting in `VERSION` that other versions may alter bytes) and verify the bundle contains no `</script`, `<!--`, or `import(`.
3. **Share one synchronous adapter between browser and Node:** Keep `shell.assets` empty and implement `createAdapter` synchronously in one module. Verify with a unit test (`kit.test.mjs`) that browser entry imports never reach `node:` built-ins; the vendored bundle folds cleanly through the inliner like any other module.
4. **Validate ROMs strictly in `rom.mjs`:** Throw `RomError` for conditions real hardware or the kit cannot handle (wrong system, copier header, missing header signature, out-of-range size) and return warnings for hardware-tolerated issues (bad checksums the console ignores). Call `rom.mjs` at the start of `adapter.load()`. Replicate any emulator detection logic (such as `detectRom`) in `rom.mjs` rather than calling the emulator directly so both agree. Reject unsupported mappers in the adapter rather than `readHeader` so `rom info` and `doctor` can still identify them.
5. **Use alphabetic button identifiers:** Numeric button names like `'1'` break two behaviors: JavaScript iterates integer-like object keys first (`Object.keys({ up: 1, '1': 2, start: 3 })` yields `['1', 'up', 'start']`), scrambling overlay order, accessibility labels, and `build-config.json`, and `rom-check.mjs` parses presses with `/^([a-z]+)@(\d+)$/i`. Use alphabetic IDs (`one`, `two`) and display `'1'` and `'2'` via `pad.names`.
6. **Multiple aspects:** Declare `{ '10:9': null, '4:3': 4 / 3 }` with `defaultAspect: '10:9'` and adapter `pixelAspect: { x: 6, y: 5, ratio: 1.2 }` (section 4). `doctor` and `schema.mjs` follow automatically. **Observed:** In an 800 x 720 window, `10:9` renders at 800 x 720 (5x) and `4:3` renders at 768 x 576 (4x of 192 x 144).
7. **Measure `itch.titleFrame` and `romCheck.presses` empirically:** First test Start presses at frames `60, 70, ... 150` in Node to find the window between "Start triggers transition" and "title animates on its own," then observe where `itch verify` check 3 actually presses in the browser. **Observed in this VM:** Check 3 starts advancing at frame 31 across 5 of 5 framed runs, landing its press at `titleFrame + 31`. For the Game Gear example ROM (Start active from frame 60, self-animates at frame 140), `titleFrame: 80` presses at frame 111 (~25 frames margin), whereas `100` (frame 131) left only 9 frames and `500` failed. Because the 31-frame offset depends on VM timing and check 3 implementation, re-measure if either changes. Measure scene steps (section 12) and `romCheck.presses` the same way, and ensure browser specs do not press Start during menu states that ignore it.
8. **Add source audits in the first test file (section 17):** Follow the Game Gear kit's three-test `scratch-rule.test.mjs`.
9. **Account for CLI documentation tests in READMEs:** The Game Gear kit's `cli.test.mjs` parses every `npm run <script>` and `<command> <suite> <verb>` in `README.md`, `game/README.md`, and `example/README.md` and fails on invalid scripts or verbs. A prose phrase like `"the gg-itch command"` parses `command` as an invalid suite; follow the bare command name with a valid suite/verb or punctuation.
10. **Add a browser-vs.-Node parity spec:** With a synchronous core, `boot.spec.mjs` can run an identical input script in both the built HTML file and Node, asserting identical frame hashes and counts at every checkpoint for each ROM.

To test audio when the example game is silent (as both Squares ROMs are), generate a minimal tone ROM with a valid header checksum and Z80 opcodes (`src/tests/fixtures/make-rom.mjs`). Stereo panning is currently verified in Node only: browser audio stats report a single combined peak rather than per-channel peaks, so per-channel browser audio verification remains an unimplemented SDK enhancement **(unverified in the browser)**.
