# The kit contract

Back to the [README](../README.md). Siblings: [technical.md](technical.md) for why it is shaped this way, [source-layout.md](source-layout.md) for where the code is, [testing.md](testing.md) for how a kit tests itself.

This is everything a console kit supplies to `@codercowboy/console-kit`, with the exact shape of each piece. The SDK imports no emulator, no `schema.mjs`, no `rom.mjs`, no theme, no pad geometry and no console facts of its own, so each of those arrives from the kit. The worked example of every shape below is the fixture console in `src/tests/fixtures/console/` (Fixture Pocket, a made-up 96 x 64 console with seven buttons and `.fix` ROMs). The first real kit written against this contract from the start is the Game Boy kit (`../itch-io-gb-kit`, binjgb as WebAssembly, 160 x 144 at 10:9, one pad): [section 16](#16-a-webassembly-kit-the-game-boy-kit-as-the-worked-example) says what it had to do that the fixture doesn't show. The third kit is the Game Gear kit (`../itch-io-game-gear-kit`, mastersystem, plain JavaScript with no npm package, 160 x 144, one pad, two aspects, seven buttons): [section 18](#18-a-pure-javascript-emulator-with-no-npm-package-the-game-gear-kit-as-the-worked-example) says what that one needed, and [section 17](#17-the-source-audits-a-kit-runs-on-itself) is the one SDK change it made. Where this doc and the code disagree, the code wins and the doc has a bug: `src/kit/define-kit.mjs` is the check.

How it was verified: I read each shape from the code, then built and ran the fixture kit through the SDK (doctor, `build single`, `build check`, `itch zip`, `rom info`, `rom check`, `config get`, `config schema`) and built it again with `shell.assets` filled in. Lines marked **unverified** I could not run. Phase 05 (the Game Boy kit, 2026-12-02) ran the parts that were unverified here: an async `createAdapter`, the no-argument Node call, a real `shell.assets` pair (a script and a wasm), `itch images` with per-game scenes, `itch.titleFrame` and the SDK's Electron app with a WebAssembly page. Those lines now say what was seen.

## The kit, at a glance

A kit is a project folder shaped like this (the SDK needs the marked files, the rest are conventions from the fixture):

```
package.json            required: name, version (the kit's own, shown on the about screen), "type": "module"
LICENSE  NOTICE         required: the kit's own, read into every zip and the about screen
bin/<command>           required: the CLI (3 lines around createDispatcher), see "The CLI"
example/                a complete game folder the tests build; the SDK falls back to it when game/ has no ROM
game/                   the user's game folder (ROM, build-config.json, privacy-policy.txt, about.md, icon, itch-listing.md)
src/kit.mjs             required: the manifest, see below
src/console.mjs         browser-safe facts (DISPLAY, PAD, THEME_DEFAULT), imported by kit.mjs AND the entry
src/build/schema.mjs    required: the config schema module
src/build/rom.mjs       required: the ROM header module
src/emulator/*.mjs      the adapter implementation
src/vendor/<emulator>/  the pinned emulator, its LICENSE and VERSION
src/shell/entry.mjs     required: the inliner entry
src/shell/styles/theme-<id>.css   required: the theme
src/assets/             optional: scripts and binaries for shell.assets, a font
```

`kit.root` is the absolute path of that folder. Everything the kit owns (`game/`, `example/`, `dist/`, `tmp/`, `LICENSE`, `NOTICE`, `package.json`, the vendored emulator, stylesheets, the entry) is read from `kit.root`. Everything the SDK owns is found from the SDK's own location. The two never need to share a tree.

## 1. The manifest (`src/kit.mjs`)

`export default { ... }`, a plain object. `defineKit(spec)` is an optional wrapper (import it from `@codercowboy/console-kit`) and the loader validates the object either way, so a kit that imports nothing from the SDK in its manifest still loads from any copy. The fixture does exactly that.

| Field | Required | Shape |
|---|---|---|
| `id` | yes | string matching `/^[a-z][a-z0-9-]*$/`. Tmp-folder names, default command and the default Electron app id stem. |
| `name` | yes | the console's name in prose ("a Fixture Pocket game"). |
| `kitName` | yes | the kit's own repo or package name, for "Built with", notices and the AI statement. |
| `repoUrl` | yes | the kit's repo URL, linked from the about screen. |
| `root` | yes | absolute path of the kit folder: `path.resolve(import.meta.dirname, '..')`. |
| `romExtensions` | yes | non-empty array of lower-case extensions with the dot, each `/^\.[a-z0-9]+$/`: `['.fix']`. |
| `schema` | yes | `import * as schema from './build/schema.mjs'`, see section 2. |
| `rom` | yes | `import * as rom from './build/rom.mjs'`, see section 3. |
| `display` | yes | `{ width, height, aspects, defaultAspect }`, see section 4. |
| `theme` | yes | `{ default: 'fixture' }`: the theme used when the config has no `shell.theme`. |
| `pad` | yes | the pad geometry object, see section 5. |
| `createAdapter` | yes | function, see section 6. |
| `emulator` | yes | `{ id, name, licence, licenceFile, licenceName, versionFile? }`, see section 7. |
| `texts` | yes | `{ aiStatement, licenceSentence, licenceCommentIntro }`, see section 8. |
| `shell` | yes | `{ entry, styleDirs, assets?, fallbackIcon? }`, see section 9. |
| `vendor` | no | `null` (default) or the update spec, section 11. |
| `command` | no | the CLI's name, `/^[a-z][a-z0-9-]*$/`. Default `<id>-itch`. The loader overrides it with the real command the dispatcher was given, so engines read `kit.command`. |
| `licence` | no | the kit's own licence name for the about screen's licence list. Default `Apache-2.0`. |
| `romCheck` | no | `{ presses?: string, skipColumns?: whole number >= 0 }`, section 10. Default `{ presses: null, skipColumns: 0 }`. |
| `itch` | no | `{ scenes?: { [slug]: scene }, titleFrame?: whole number >= 1 }`, section 12. Default `{ scenes: {}, titleFrame: null }` (null: 64). |

`command` is only set on what `loadKit` returns (it comes from the dispatcher), so a kit's own unit test that imports `src/kit.mjs` directly has no `kit.command`: load it with `loadKit({ kitFile, command })` before handing it to anything that prints the command (`renderConfigGuide`, the routers). A kit's `game/README.md` table is the user's contract, so its reserved-names sentence must list every name in `reservedFor(kit)`, which includes `NOTICE.console-kit.txt` and the emulator's `licenceName`; the kit's test should compare them (`pickupFor(kit)`, `reservedFor(kit)` and `IGNORED_NAMES` are exported from `build/game-folder.mjs` for that).

`defineKit` throws `KitError` (exported) whose `.problems[]` lists every violation, not just the first. It checks presence and types, never behaviour. The message starts `the kit manifest is not valid:` and lists each problem on its own line.

It returns a frozen copy with the defaults filled in: `command`, `licence`, `emulator.versionFile` (null), `shell.assets` (`[]`), `shell.fallbackIcon` (null), `itch` (`{ scenes: {} }`), `romCheck` and `vendor` (null).

`verifyKit(kit)` (also exported, async) is the behavioural check for the kit's own tests. It returns `[]` when sound, else one string per problem. It awaits `kit.createAdapter()` and confirms: `validateAdapter` passes; `display.width` and `height` equal the adapter's constants; every `pad.keys` and `pad.names` button is one of the adapter's buttons; `schema.BUTTONS` equals the adapter's buttons as a set; `rom.supportedVariants()` equals `adapter.constants.mappers` as a set; every `shell.styleDirs` entry exists; the `shell.entry` file exists. Run it in a unit test of your kit.

## 2. The schema module (`src/build/schema.mjs`)

The SDK imports no schema. The kit's module must export exactly these 13 names (`SCHEMA_EXPORTS` from the package lists them):

`SECTIONS, KEYS, KEY_INDEX, TYPES, CROSS_CHECKS, NAME_PLACEHOLDERS, BUTTONS, KEY_CODES, RESERVED_SCHEMES, schemeFromSlug, schemaEntry, defaultsObject, hasPlaceholder`

Shapes, from the fixture:

- `SECTIONS`: array of `{ id, title, blurb }`, in the order the config walk asks them.
- `KEYS`: array of entries `{ key, section, type, default, description, help?, validate(value, ctx) }`, in walk order. `key` is a dotted path to a leaf of `build-config.json` (`display.aspect`, `keymap.player1.a`). `validate` returns `null` when fine, else a phrase starting with what was expected ("a non-empty string"). `ctx` is `{ dir?, config?, files? }`.
- `KEY_INDEX`: `{ [key]: entry }`, frozen.
- `TYPES`: `{ [type]: { parse(text) } }` for every `type` used in `KEYS`. The fixture has `string`, `string|null`, `boolean`, `enum`, `key`, `buttons|null`, `object`, `number`.
- `CROSS_CHECKS`: array of `(flatConfig) => [{ key, message }]`.
- `NAME_PLACEHOLDERS`: the `{slug}`-style names a file-name template may use (fixture: `slug version os arch osName title`).
- `BUTTONS`: the button names, matching the adapter's `constants.buttons` as a set.
- `KEY_CODES`: a `Set` of valid `KeyboardEvent.code` names.
- `RESERVED_SCHEMES`, `schemeFromSlug(slug)`, `schemaEntry(key)`, `defaultsObject()`, `hasPlaceholder(text)`.

**The keys the SDK reads by name.** SDK code reads these config keys directly, so every kit's schema must define all of them (`SDK_REQUIRED_KEYS` from the package; `defineKit` checks `KEY_INDEX` has each):

```
title slug version shareUrl rom
display.aspect display.scaling display.background
keymap.player2 keymap.overlay keymap.fullscreen keymap.about keymap.pause keymap.volume
features.startScreen features.controlsOverlay features.aboutScreen features.pauseOnBlur features.fullscreenButton
shell.theme shell.startPrompt shell.controllerDiagram shell.volume
copyright contactEmail privacyUrl privacyUpdated
desktop.scheme desktop.appName desktop.appId desktop.background
names.itchZip names.desktopZip names.desktopFolder targets
```

Plus one `keymap.player1.<button>` per entry in `BUTTONS` (checked separately). `defineKit` names the missing ones in `schema.KEY_INDEX is missing keys the SDK reads by name: ...`.

The practical recipe: copy a working schema (the fixture's, or the NES kit's) and change the value-level console facts: the ROM extension in `rom`'s validator, the `display.aspect` enum, the `shell.theme` enum, the `shell.volume` default, the `desktop.scheme` fallback, the prose. The key set stays. A console with one pad keeps `keymap.player2` and makes its validator accept only `null` (the Game Boy kit does), and a console with one picture shape keeps `display.aspect` with a one-value enum. This is the "tier B stays in the kit" rule: the SDK does not generalise the schema.

## 3. The ROM module (`src/build/rom.mjs`)

Required exports (`ROM_EXPORTS`):

| Export | Shape |
|---|---|
| `readHeader(bytes)` | `Uint8Array` to a header object. Throws `RomError` on a bad file. The header must carry `fileSize` and `warnings[]` (an array of strings): the `rom-size` doctor check reads them. |
| `RomError` | a class. The SDK tests `err instanceof rom.RomError`. |
| `formatSize(n)` | bytes to a string ("16 KB", "23 bytes"). |
| `supportedVariants()` | array of integers: the cartridge or ROM variants the emulator runs (the NES calls these mappers). |
| `variantOf(header)` | the integer variant of a header (NES: `header.mapper`). |
| `variantName(n)` | a name for a variant, falling back to `` `${variantWord} ${n}` ``. |
| `variantWord` | string: the word the doctor and `rom` verbs print ("mapper", "cart type"). |
| `headerName` | string: "has a valid FIXT header". |
| `describeHeader(header)` | the doctor's `rom-header` ok line, e.g. `FIXT, 16 bytes payload, Banked, seed 7`. |

Optional: `isSupportedVariant(n)` (defaults to `supportedVariants().includes(n)`) and `infoRows(header)` returning `[[label, value], ...]`, which `rom info` prints in place of its generic rows. `rom info` always prints a `file` row first and a `size` row last (the file size against the header's `expectedSize`), so `infoRows` returns only the rows between them; a kit that returns its own `size` row prints it twice. `rom info --json` prints the header object as `readHeader` returned it. Run on the fixture, `rom info` printed `file`, `header`, `cart type 2 (Banked)` and `size ... matches the header`.

## 4. Display (`display`)

```js
export const DISPLAY = { width: 96, height: 64, aspects: { '3:2': null, '16:9': 16 / 9 }, defaultAspect: '3:2' };
```

`width` and `height` are positive integers and must equal the adapter's `constants.width` and `height`. `aspects` is the vocabulary of the `display.aspect` config key: `{ [name]: null | number }`, where `null` means "as drawn (width x height)" and a number is the displayed width-to-height ratio (the shown width is `Math.round(height * ratio)`). `defaultAspect` must be one of the keys. The same table feeds the page (`boot({ aspects })`) and the Electron window sizing (`kit.display`), which is why it lives in `console.mjs`, imported by both the manifest and the entry. A kit's schema must make `display.aspect`'s enum agree with these names. One aspect is fine: the Game Boy kit has `aspects: { '10:9': null }` and `defaultAspect: '10:9'` (square pixels, so there is no second look), and its schema's enum is that one value. The Game Boy kit's layout, config, screens and wiring browser specs ran on it with no SDK change. The picture scales in whole multiples that fit the window, so a 160 x 144 picture is 4x in a 768 x 720 window and 5x in 800 x 720; work the expected scales out on paper (`min(width / w, height / h)`, floored) before you write the layout spec's numbers.

## 5. The pad (`pad`)

The controller diagram on the start screen and the controls overlay is drawn from data:

```js
export const PAD = {
  className: 'console-pad',      // the <svg class>; your theme CSS targets .stage[data-theme="x"] .console-pad
  title: 'Fixture Pocket pad',   // aria-label prefix
  viewBox: '0 0 300 150',
  colors: { light: '#e4e4e4', edge: '#777777' },   // keycap fill and lead stroke
  bodyMarkup: '<rect class="pad-body" .../>...',   // static SVG drawn first: the body, d-pad, buttons, anything that is not a keycap or lead
  leads: [[190, 64, 99], [240, 64, 99]],           // [x, y1, y2]: a line from a button down to its keycap
  keys: [                                          // keycaps, in this order, after the leads
    { button: 'up', x: 58, y: 92, anchor: 'middle' },   // anchor: 'start' | 'middle' | 'end'
  ],
  names: { up: 'Up', a: 'A' },                     // ordered { button: label }: the spoken and listed order
  readmeOrder: ['a', 'b', 'start'],                // buttons after the d-pad, in the README's controls text
};
```

Every field is required and non-empty. Every button in `keys` and `names` must exist in the adapter's buttons (`verifyKit` checks). The README controls line lists the d-pad buttons that exist, then `readmeOrder` filtered to the buttons the schema has, so a console with no Select (the fixture) simply has no Select line and prints no `undefined`. A pad with a different shape from the NES's is just different data: the Game Boy kit draws a 420 x 300 handheld with the d-pad on the left and the buttons' keycaps hung below on leads. The diagram's size comes from the theme's CSS rule for the pad class (`.stage[data-theme="gb"] .gb-pad` there), so a taller pad needs its own width rule: the Game Boy theme sets `min(400px, 60vh)` (and `min(800px, 62vh)` on large windows) because the NES rule of a fixed 400 px overflowed the start screen at 512 x 480.

## 6. The adapter and `createAdapter`

The SDK talks to an emulator only through an adapter object, validated by `validateAdapter` (exported from the package and from `@codercowboy/console-kit/emulator/adapter.mjs`). The members, from `src/emulator/adapter.mjs`:

| Member | Contract |
|---|---|
| `load(bytes)` | `Uint8Array` of a whole ROM file. Loads it and powers on. Throws an `Error` naming the problem. May return a promise. |
| `reset()` | power-cycles the loaded ROM. Throws if nothing is loaded. |
| `frame()` | runs one video frame. Throws if the emulated program crashes, and on every call after until `load()` or `reset()`. |
| `pixels(out?)` | the last finished frame as RGBA, `width * height * 4` bytes, row-major, alpha 255, as a `Uint8ClampedArray`. Black before the first frame. |
| `audioSamples()` | drains samples made since the last call: `{ left: Float32Array, right: Float32Array, sampleRate }`, equal lengths, values in -1 to 1. Undrained samples are capped, oldest dropped. |
| `button(player, name, down)` | player 1 or 2, `name` one of `constants.buttons`, `down` true or false. Throws on an unknown player or button. |
| `constants` | frozen `{ width, height, pixelAspect: { x, y, ratio }, fps, buttons: [names], mappers: [integers] }`. `width`, `height`, `fps` and `pixelAspect.ratio` are positive numbers, `buttons` a non-empty array of strings, `mappers` an array of integers. |

`validateAdapter` throws a `TypeError` naming the first missing or wrong member and returns the adapter. It checks shape, not behaviour: the adapter's own tests check behaviour.

**`createAdapter` may be async.** The kit supplies `createAdapter` in two places, and they are called differently:

- **In the page**, `boot({ createAdapter })` calls `createAdapter({ assets })`, where `assets` is the reader described in section 9. It may return the adapter or a promise of it, and `adapter.load(rom)` may return a promise. `boot` awaits only when it is handed a thenable, so a synchronous adapter boots in the same tick as the call.
- **In Node**, the manifest's `createAdapter` is called with **no arguments** (the doctor's boot check, `rom check`, `itch verify`, `verifyKit`). It may be async too. A kit whose emulator needs files (a `.wasm`) cannot expect the `assets` reader there: in Node, read the file from disk (for example relative to `import.meta.dirname`). The simplest shape is one factory that takes an optional `{ assets }` and reads from `assets` in the page and from disk otherwise. The fixture's factory takes `{ assets, delayMs, sampleRate, maxBufferedSamples }` and only reads `assets` when given.

That Node-side no-argument call is something I read in the callers (`doctor.mjs`, `rom-router.mjs`, `itch-verify.mjs`, `verify-kit.mjs`), and I watched the fixture work through it. The Game Boy kit then ran an adapter that needs two files: its Node factory reads them from disk and its page factory reads them from `assets`, and `rom check`, the doctor, `itch verify` and `verifyKit` all worked through the async no-argument call (**observed**, phase 05). There is no SDK helper for the Node read: the kit writes ten lines (`readFileSync` the glue and the wasm once, cache them). [Section 16](#16-a-webassembly-kit-the-game-boy-kit-as-the-worked-example) has the shape.

**`constants.mappers` is a list of integers, whatever your console calls them.** The doctor's check id (`rom-mapper`) keeps the NES's word, but the values are yours: the Game Boy kit fills it with the supported cartridge types (header byte 0x147), `rom.supportedVariants()` returns the same list, and `rom.variantWord` is `'cart type'`, which is what the doctor and `rom info` print. `verifyKit` checks the two lists are equal as sets.

## 7. The emulator record (`emulator`)

```js
emulator: {
  id: 'fakecore', name: 'fakecore', licence: 'Apache-2.0',
  licenceFile: 'src/vendor/fakecore/LICENSE',      // relative to root; read into the about screen and the HTML licence comment
  versionFile: 'src/vendor/fakecore/VERSION',      // relative to root, JSON { version }; optional (default null)
  licenceName: 'LICENSE.fakecore.txt',             // the file name in every zip
}
```

All of `id name licence licenceFile licenceName` are required non-empty strings. `licenceName` is a reserved name: a game folder file with that name is refused, along with `README.txt`, `index.html`, `NOTICE.txt`, `NOTICE.console-kit.txt`, `OFL.txt`, `LICENSE.electron.txt` and `LICENSES.chromium.html`. The fixture's `itch zip` produced exactly `index.html README.txt LICENSE.txt NOTICE.txt NOTICE.console-kit.txt LICENSE.fakecore.txt OFL.txt privacy-policy.txt`. The kit's `LICENSE` and `NOTICE` come from `kit.root`.

The SDK's own licence travels with every build: `NOTICE.console-kit.txt` in every zip, an `sdk` entry in the about screen's licence list (order: the kit, the SDK, the emulator, the font), and the SDK's NOTICE in the HTML licence comment. The kit does nothing for this. I saw the file in the zip, the list entry I read in `shell-texts.mjs`.

## 8. Texts (`texts`)

The SDK holds no licence-tier wording. The kit supplies:

```js
texts: {
  aiStatement: 'Parts of this kit were written with the help of an AI model and reviewed by its author.',
  licenceSentence: ({ harnessVersion, emulatorLabel }) => `This game was built with my-kit ${harnessVersion}, which is Apache-2.0, and runs on ${emulatorLabel}.`,
  licenceCommentIntro: ['LICENCES. This file was built with my-kit and carries the licences of what it contains.', 'Each licence below is quoted in full.'],
}
```

`aiStatement` is a non-empty string, `licenceSentence` a function, `licenceCommentIntro` an array of strings. "harness" in an argument or a config key (`config.harness`, `harnessVersion`, `data-testid="about-harness-version"`) means the kit, not the SDK. The name stayed on purpose.

## 9. The shell (`shell`)

```js
shell: {
  entry: 'src/shell/entry.mjs',        // the inliner entry, relative to root
  styleDirs: ['src/shell/styles'],     // kit stylesheets, relative to root; theme-*.css live here
  assets: [],                          // non-module assets, below
  fallbackIcon: null,                  // optional path relative to root; default: the SDK's cartridge.svg
}
```

**The entry** is the kit's own three-line module (see the README): it imports `boot` from `@codercowboy/console-kit/shell/boot.mjs`, the kit's adapter factory and `console.mjs`, and calls `boot(...)`. Importing `boot.mjs` does nothing, only calling it touches the document.

```
boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix?, assetsPrefix?, win? }) -> Promise<void>
  createAdapter  required. ({ assets }) => adapter | Promise<adapter>
  aspects        required. { [name]: null | number }
  pad            required. the pad object
  defaultTheme   required. string; the stage's data-theme is config.shell.theme || defaultTheme
  storagePrefix  optional, default 'console-kit'. localStorage keys are `${storagePrefix}:${slug}:ui:v1`.
  assetsPrefix   optional, default 'console-kit-asset-'. The id prefix of the asset blocks.
  win            optional, default window. Tests hand a fake window (its document is used).
```

`assetsPrefix` and `win` are rarely needed. `assetsPrefix` is the id prefix of the page's asset blocks (`console-kit-asset-<name>`) and `boot` and the build must agree on it, so leave it unless you have a reason; the Game Boy kit doesn't pass it. `win` is the window `boot` reads (its document is used), which is how a test hands `boot` a fake one. A kit passes neither in its entry.

`boot` never throws: a failure is shown in `#console-kit-error` and logged. A kit rewired from an older kit that already has saved players passes its old `storagePrefix` (the NES kit passes `nes-itch`) so their saved volume is not orphaned. `boot` calls `validateAdapter` on what the factory returns.

**Themes.** A theme is `theme-<id>.css` in one of `styleDirs`. The page loads SDK stylesheets and kit stylesheets merged in one order: `base.css` first, then every `theme-*.css`, then the rest, each group in code-point order of file name. A kit file with the same name as an SDK file is an error. The SDK ships `font.css` (the Press Start 2P `@font-face`), so a theme does not declare the font. `shell.theme` in the config picks `data-theme`. The SDK's screens use these custom properties, which a theme must set on `.stage[data-theme="<id>"]`:

```
--ui-font --ui-read-font --ui-text --ui-muted --ui-panel --ui-raised --ui-raised-hover --ui-border
--ui-light --ui-accent --ui-accent-hover --ui-focus --ui-backdrop --ui-size-s --ui-size-m --ui-size-l
```

It should also style `.ui-button`, `.ui-button--primary`, `.ui-dialog`, `.dialog-title`, `.dialog-close`, `kbd`, `.hotkeys`, `.controls-list`, `.toast` and the pad class. `theme-fixture.css` is the smallest complete one. The background colour variable is `--console-kit-background`. A `url()` in any stylesheet is inlined only if it is a relative path into the SDK's `src/assets/` or the kit's `src/assets/`, or a `data:` URL, anything else is refused with a message naming both folders.

**Non-module assets (`shell.assets`).** For an emulator that ships as a script plus a binary (a WebAssembly core: classic script plus `.wasm`), list them instead of folding them:

```js
assets: [
  { name: 'fixture.bin',  file: 'src/assets/fixture.bin',       kind: 'binary' },
  { name: 'fixture-glue', file: 'src/assets/fixture-glue.js',   kind: 'script' },
]
```

`name` matches `/^[a-z0-9][a-z0-9._-]*$/`, `file` is relative to `kit.root`, `kind` is `binary` or `script`. Names must be unique. I built the fixture with exactly those two entries and this is the page it produced (names in order, after the ROM block, before the module script):

```
<script type="text/plain" id="console-kit-rom" data-encoding="base64"> ... </script>
<script type="text/plain" id="console-kit-asset-fixture.bin" data-encoding="base64">
BwECAwQFBgcICQoLDA0ODw==
</script>
<script id="console-kit-asset-fixture-glue">
globalThis.__fixtureGlue = 42;
</script>
<script type="module"> ...folded code... </script>
```

- `binary` becomes a base64 block (76-character lines, like the ROM). The bytes are verbatim and any bytes are fine.
- `script` becomes a classic `<script>` that runs before the module script, so it may set globals the adapter reads. The build refuses a file that is not valid UTF-8, or contains `</script` or `<!--`, with an `InlineError` naming the asset.
- In the page, the `assets` object `boot` hands to `createAdapter` is `createAssets` from `@codercowboy/console-kit/shell/assets.mjs`: `has(name)`, `bytes(name)` (a cached `Uint8Array`, throws naming the asset if missing or not a base64 block), `text(name)` (the block's text, or null), `names()`. A script asset has no bytes, its effect is whatever globals it set.
- Order is by `name`, so builds are deterministic. After the build with assets, `build check` still said `fresh`.
- The dev server serves the same assets (`/__console-kit/assets.json`, `/__console-kit/asset/<name>`) and its dev-boot writes the same blocks, so served and built pages boot the same way. Covered by `assets.test.mjs`, which I ran as part of `npm test` (see [testing.md](testing.md)). I did not run `dev serve` by hand.
- The Electron app ships the single file, so it needs nothing extra. **Observed** (phase 05): the Game Boy kit's packaged Mac app instantiates a wasm from the embedded block and plays. The app sets no Content-Security-Policy, which is why it works. A policy added later needs `'wasm-unsafe-eval'` in `script-src`, and `electron.test.mjs` fails if one appears without it.
- A glue script that is a classic script assigning a global (Emscripten's `var Binjgb = ...`) is the easy case. **Observed:** the built page has the glue block before the module script, the module sees `Binjgb` on `globalThis`, and there is nothing to fetch because the adapter gives the glue the wasm bytes through its `instantiateWasm` hook. The glue file must not contain `</script` or `<!--`, which the build checks and which binjgb's doesn't.
- A built page names no URL of its own for the assets: no `src=` or `href=` points at them. The Game Boy kit's `kit-build.test.mjs` pins the six URLs the page does name (licence and about links).

## 10. ROM check knobs (`romCheck`)

`rom check` (and the doctor's boot check) boots the ROM headless and presses buttons on a schedule. `romCheck.presses` is a string like `'start@60,a@60'` (button `@` frames to run before the press) used when the command line gives none. The frames count from the previous press, not from power-on: **observed** with the Game Boy kit's `'start@180,start@76,a@76,a@136'`, `rom check` printed `presses start@180, start@256, a@332, a@468 (frame numbers from power-on, held 4 frames)`. The default when the kit gives none is `start@60,a@60`. `romCheck.skipColumns` is how many left-hand columns the "is the picture one flat colour" test ignores (the NES blanks 8 on purpose, the default is 0). The NES kit must set `skipColumns: 8` and its own press list to keep today's behaviour. The Game Boy kit keeps `skipColumns: 0` (its picture has no blanked edge) and the NES kit's press list, which also walks One Hundred Squares' menus: on both Squares builds the colour counts at the five captures change (2, 2, 2, 3, 3 on the original Game Boy build and 2, 2, 2, 4, 4 on the Color one), so the "flat picture" check passes by watching something real. Run on the fixture: `presses start@60, a@120 ... ran 240 frames with no emulator error`.

## 11. Vendoring (`vendor`)

`vendor: null` is valid: `vendor update` and `vendor verify` then say `this kit has no vendored emulator (kit.vendor is null), so there is nothing to update` (I ran `vendor update` and got that line). To use the verbs:

```js
vendor: {
  package: 'jsnes',                 // npm package copied from <root>/node_modules/<package> (or --from)
  dir: 'src/vendor/jsnes',          // target, relative to root (or --to)
  from: 'src',                      // subfolder of the package to copy ('' = the package root)
  include: (rel) => boolean,        // rel is '/'-separated inside `from`
  refuseGlobals: /\b(window|document|...)\b/,   // or null (a wasm glue file legitimately names globals)
  checkImports: true,               // `verify` resolves relative imports inside the tree (JS cores only)
  licenceFile: 'LICENSE',           // file in the package copied beside the tree
}
```

`update` pins against the kit's `package.json` `devDependencies`, stages under `os.tmpdir()`, moves the old tree aside, and writes a `VERSION` tree-hash file. `verify` checks the tree against it. These fields are read from `vendor-router.mjs` and the build plan. The `update` path with a real spec I did **not** run by hand, the SDK's `vendor.test.mjs` drives it against a fake npm package. Note the doctor's `dev-deps` check wants an emulator named in the kit's pins to be installed, which is why the fixture ships `vendor: null`.

**An emulator with no npm package** (binjgb) also ships `vendor: null`. The Game Boy kit vendors three files from a pinned upstream commit with its own script (`scripts/vendor-binjgb.mjs`: download, check a sha256 for each, copy, write `VERSION`) and a unit test (`vendor.test.mjs`: sizes, hashes, the licence text, no `fetch(` or `XMLHttpRequest` in `src/`). `vendor verify` and `vendor update` then exit 1 with `this kit has no vendored emulator (kit.vendor is null)` (**observed**), even though the SDK's help menu lists the suite. The `VERSION` file the SDK reads through `emulator.versionFile` needs a `version` field (the commit, short) because it becomes the emulator label in the about screen and the zips' `README.txt` ("binjgb 666cb0c").

## 12. Itch scenes (`itch.scenes`)

`itch images` takes screenshots by driving the page through `window.__consoleKit`. With no entry for the game's slug it presses `start`, waits, and takes `screenshot-2-play.png` after 300 frames and `screenshot-3-later.png` after 1200. A kit can supply per-game scenes (they are game data, so the SDK holds none):

```js
itch: { scenes: { 'my-game': {
  play: { name: 'screenshot-2-play.png',  steps: [['wait', 500], TAP('start', 6, 300)] },
  mode: { name: 'screenshot-3-later.png', steps: [['wait', 500], TAP('start', 6, 1200)] },
} } }
```

Steps are `['wait', frames]`, `['hold', button]`, `['release', button]` and `TAP(button, holdFrames = 6, framesAfter = 30)`, which builds `['tap', button, hold, after]`. `TAP` is exported from `@codercowboy/console-kit/build/itch-scenes.mjs`. **Observed** (phase 05): the Game Boy kit's `itch images` ran its two scenes (a title wait, a Start tap, a menu walk, a held A with a stroke of direction taps) and the screenshots show the board mid-play and the ripple board. Scene steps are frame counts, so a kit's scene has to start with a `['wait', N]` long enough for the game's title screen to wake up.

**`itch.titleFrame`.** `itch verify` check 3 frames the built game from another origin with storage throwing, starts it from a key press, runs `titleFrame` emulator frames, presses Start for 6 frames, runs 54 more and requires the picture to have changed ("it plays"). The default, 64, is tuned to the fixture's title; a game that ignores Start for its first seconds needs its own number (One Hundred Squares holds its title still from about frame 390, and the NES kit sets 500: without it check 3 failed with `the picture did not change after a Start press`). Pick a frame at which your example game's title accepts Start. **Observed** with the Game Boy kit: both Squares builds ignore Start until about frame 390 and the kit sets `titleFrame: 500`. Any real game is likely to do something similar, so a kit author should expect to set this.

## 13. The CLI (`bin/<command>`)

```js
createDispatcher({ command, tagline, kitFile, suites = SUITE_TABLE, bin = process.argv[1] }) -> { run(argv), help() }
```

| Option | Shape |
|---|---|
| `command` | `/^[a-z][a-z0-9-]*$/`, used in help and every router message. Throws `TypeError` otherwise. |
| `tagline` | one line for the top of the help. |
| `kitFile` | ABSOLUTE path of `src/kit.mjs`. Throws `TypeError` if not absolute. |
| `suites` | `{ name: [router path relative to the dispatcher's folder, blurb] }`. Default `SUITE_TABLE`: `build doctor config rom itch electron dev vendor release`. A kit may add one or drop one. |
| `bin` | absolute path of the kit's own bin file, for routers that run the CLI again (`build all`). |

`run(argv)` takes the arguments after the command and returns an exit code: 0 for no arguments, `help`, `--help` or `-h`, 2 for an unknown suite, otherwise the child router's code. I ran `--help` (exit 0) and `nope` (exit 2, `fixture-itch: unknown suite 'nope' (try fixture-itch --help)`). Each suite runs as a child process, and the kit crosses that process boundary through three environment variables the dispatcher sets: `CONSOLE_KIT_KIT` (the manifest path), `CONSOLE_KIT_COMMAND`, `CONSOLE_KIT_BIN`. `CONSOLE_KIT_ROOT` is a fourth one that you set, not the dispatcher: it points every router at a scratch copy of a project, which is how the tests work. See [technical.md](technical.md).

Add a kit `package.json` `"bin": { "<command>": "bin/<command>" }` and npm scripts that alias `<command> <suite> <verb>`. The SDK does not write those for you.

## 14. What the kit needs in its own `package.json` and `node_modules`

- `version` (semver): the kit's own version, shown on the about screen next to the game's. The loader reads it from `kit.root`.
- `engines.node` of at least 20.11: the doctor's `node-version` check reads the floor from it.
- Dependencies for the optional tooling go in the kit, not the SDK: `@playwright/test` 1.65.0 (the icon, itch images and browser tests), `electron` 45.0.0 and `electron-builder` 25.1.8 (the desktop apps). The SDK resolves them from the kit's `node_modules` first (`importFromKit`), then its own. The doctor says `warn playwright-chromium` when Chromium is missing and `error dev-deps` when the pinned dev dependencies are not installed.
- The doctor also needs the free-disk check to pass (`free-disk`).

## 15. Package exports a kit may import

From the package's `exports` map (`package.json`):

```
"."                          src/index.mjs   Node barrel: defineKit, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS, loadKit, verifyKit,
                                             importFromKit, resolveFromKit, requireFromKit, importAsar, SDK_ROOT, SDK_NAME, sdkPath, sdkVersion,
                                             validateAdapter, ADAPTER_METHODS, ADAPTER_CONSTANTS, createDispatcher, SUITE_TABLE
"./package.json"
"./shell/*"                  src/shell/*     the page: boot.mjs, assets.mjs, runtime/, screens/, styles/ ...
"./emulator/adapter.mjs"
"./kit/*"  "./build/*"
"./tools/dispatcher.mjs"
"./electron/*"                src/electron/*  the desktop app's files; a kit's Electron test imports window-state.js (place, FRAME) from here
"./tests/*"                  the SDK's test helpers and fixtures (for a kit's own suite): tests/lib/source-audit.mjs, tests/browser/lib/cross-origin.mjs ...
```

I installed the repo by `file:` path into a scratch project with `npm install` and imported the barrel, `shell/boot.mjs`, `emulator/adapter.mjs`, `build/single-file.mjs` and `tools/dispatcher.mjs`: all five resolved, the barrel printed 20 names. `@codercowboy/console-kit/src/index.mjs` and `@codercowboy/console-kit/itch/frame.html` failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`, so reach for files only through the map.

## 16. A WebAssembly kit (the Game Boy kit as the worked example)

`../itch-io-gb-kit` is the first kit built against this contract with an emulator that is not plain JavaScript (binjgb, an Emscripten wasm). Read it next to this section. What it had to do, and the SDK pieces it leaned on, in the order you will hit them:

1. **Vendor the files.** `src/vendor/binjgb/` holds `binjgb.js` (a classic script that leaves `Binjgb` on the global), `binjgb.wasm`, the upstream `LICENSE` and a `VERSION` (commit, upstream URL, a sha256 for each file). There is no npm package, so the manifest says `vendor: null` and `scripts/vendor-binjgb.mjs` is the repeatable record (section 11).
2. **List both files under `shell.assets`** (section 9): `{ name: 'binjgb-glue', file: 'src/vendor/binjgb/binjgb.js', kind: 'script' }` and `{ name: 'binjgb-wasm', file: 'src/vendor/binjgb/binjgb.wasm', kind: 'binary' }`. The page gets the glue as a `<script>` before the module script and the wasm as a base64 block.
3. **Split the adapter in three** (the shape that worked):
   - `binjgb-core.mjs`, pure: takes the glue's factory and the wasm bytes, returns the adapter. No `node:` import, no global read. It instantiates through the glue's `instantiateWasm` hook, so nothing is fetched.
   - `binjgb-page.mjs`: `createPageAdapter({ assets })` reads `Binjgb` off the global and `assets.bytes('binjgb-wasm')`. The entry passes it to `boot`.
   - `binjgb-node.mjs`: `createNodeAdapter()` with no argument reads the two files from the vendor folder (cached) and evaluates the glue with `new Function(glueText + ';return Binjgb;')()`. This is the manifest's `createAdapter`. The page must never import it, because `node:fs` would stop the fold. A unit test walking the entry's imports (`kit.test.mjs`) keeps that true.
4. **`createAdapter` is async** because the glue is. `boot` awaits only a thenable, and every Node caller awaits (section 6).
5. **Validate the ROM yourself.** binjgb runs nearly any bytes. The kit's `rom.mjs` throws `RomError` for what the hardware would refuse, and the adapter's `load` calls it first.
6. **Pin the emulator's quirks with tests before anything else.** The four that cost the most time, none of them documented upstream: binjgb frees the ROM buffer it is given (a reset-equals-fresh-load test), the frame buffer has alpha 0 before the first frame (a black-before-first-frame test), the prebuilt wasm had left and right audio swapped (a hard-panned tone test), and the page and Node must draw the same pixels (a golden hash written down as soon as they agree). A generated ROM from bytes (a header with a correct checksum plus a few opcodes) is enough for the tone and the flat-picture tests, so no sample ROM needs copying in.
7. **Run it in a sandboxed frame early.** itch frames games with a `sandbox` attribute. The SDK's cross-origin test helper takes it: `startCrossOrigin({ file, sandbox, gameHeaders })` (import it from `@codercowboy/console-kit/tests/browser/lib/cross-origin.mjs`, inside the `./tests/*` export). With `sandbox: ''` or `allow-scripts` the helper writes that on the iframe. The Game Boy kit's browser suite imports it instead of carrying a copy, which makes it the first kit to import a `tests/*` helper (**observed**: it resolves and runs). The same goes for `check-chromium.mjs`, which the kit's `pretest:browser` runs from `node_modules/@codercowboy/console-kit/src/tests/browser/lib/`.

### What a second kit author needed and the contract didn't say

The list below came from phase 03's verifier (what the NES rewire showed was missing from "what a new kit needs") and phase 05's builder (what a different console showed). Each is now in the section named.

| Need | Where it is now |
| --- | --- |
| `boot`'s `assetsPrefix` and `win` options | section 9: what they are and that a kit rarely passes them |
| the manifest's `shell.assets` and how a page reads it | section 9 |
| how a WebAssembly `createAdapter` gets its file in Node (there is no `assets` there, and no SDK helper) | section 6 and step 3 above |
| `itch.titleFrame` and its default of 64 | section 12: check 3 presses Start at that frame, a real game likely needs its own (500 for the Game Boy's Squares ROMs, 80 for the Game Gear's, which is a different number because that game accepts Start earlier and ignores it later: section 18 has the method) |
| `romCheck.presses` is relative to the previous press | section 10 |
| `constants.mappers` is integers in whatever your console calls them | section 6 |
| a one-pad, one-aspect console needs no SDK change | sections 2, 4 and 5 |
| the itch embed is sandboxed and Chromium logs a policy violation for focus without user activation | SDK change S8 below, and step 7 |
| the SDK's Electron app has no CSP, so wasm works; a later CSP needs `'wasm-unsafe-eval'` | section 9, and a test in `electron.test.mjs` |
| a kit test that holds the scratch and delete rules (the NES port's verifier found no kit test failed on a scratch folder built straight on the temp dir, or on a cleanup guard on `path.resolve(os.tmpdir())`) | section 17 |
| how large the itch screenshots' fixed frame boxes (sized for 256 x 240) are for a different picture | not an SDK change: a 160 x 144 picture is 784 x 704 on the cover (4.9x) and 7x on the 1920 x 1080 screenshots. An 8-pixel game tile measures 38 or 39 pixels at 4.9x, which isn't visibly uneven, so integer scaling in `itch/frame.html` was not added. It is the fix if a game with finer pixels shows it |

Two SDK changes came out of the Game Boy phase and both are console-neutral. **S7**: `startCrossOrigin` takes `sandbox` and `gameHeaders` (the SDK's `cross-origin-helper.test.mjs` and the two `I8-2b` browser tests cover it). **S8**: `src/shell/screens/start-screen.mjs` no longer calls `focus()` on the Start button when the page is framed (`window !== window.top`) and `navigator.userActivation.hasBeenActive` is false. Chromium refuses script focus without user activation in a sandboxed frame and logs `Permissions policy violation: focus-without-user-activation is not allowed in this document.` on every boot, which every kit shipped to itch had. A key press still starts the game with no button focused, and a top-level page or a framed one after a click behaves as before. It reaches the page, so S8 changed the NES copy's single-file bytes (the NES copy rebuilt from sha256 `661b3c7d...9ece` to `12157315...a217`).

## 17. The source audits a kit runs on itself

The SDK's `CLAUDE.md` has two rules nobody sees from a test run: nothing deletes except a cleanup of its own scratch folder, and scratch lives under `<real tmpdir>/<project folder>/`, reached only through `scratchRoot(root)` / `scratchDir(root, ...parts)` (`build/scratch-root.mjs`). Both are checked as text by `@codercowboy/console-kit/tests/lib/source-audit.mjs` (inside the `./tests/*` export), which the SDK's own `cleanup-guards.test.mjs` runs over `src/`:

```js
import { deleteAudit, scratchAudit, listSources } from '@codercowboy/console-kit/tests/lib/source-audit.mjs';
const files = listSources(ROOT, ['src', 'scripts', 'bin']);   // .mjs/.js, and the scripts in bin/; vendor, fixtures and node_modules skipped
const scratch = files.flatMap((rel) => scratchAudit(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')));
const deletes = files.flatMap((rel) => deleteAudit(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'), { isTest: rel.startsWith('src/tests/') }));
// assert.deepEqual(scratch, []); assert.deepEqual(deletes, []);
```

`scratchAudit` reads the code (comments and the insides of strings are skipped) and flags `path.resolve(os.tmpdir())` (it does not follow macOS's `/var` to `/private/var` link, so a cleanup guard built on it never fires), any `os.tmpdir()` that is not inside `fs.realpathSync(...)`, a path built on the real temp dir (`path.join(fs.realpathSync(os.tmpdir()), ...)`, a template, `+ 'text'`, or a name holding it passed to `path.join`, `path.resolve`, `mkdtempSync` or `mkdirSync`) and `process.env.TMPDIR`, `TMP` or `TEMP`. Comparing against `fs.realpathSync(os.tmpdir())` (the guard `d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)`, an assertion) is fine. A line with the comment `source-audit: allow` is a reviewed exception, and the comment should say why: the SDK has five (the doctor's and the build's free-disk reads, the fallback of `createRun`'s `tmp`, the folders `moveAside` refuses, an expected value in `scratch-root.test.mjs`). `deleteAudit` is the delete audit that used to live inside `cleanup-guards.test.mjs`, unchanged, with its one exemption (`move-aside.mjs`) now an `exempt` option. **Observed** (2026-12-03, the Game Gear kit's build phase): the Game Gear kit's `scratch-rule.test.mjs` runs both over its tree and goes red on each of the NES port verifier's mutations (M3, a scratch folder at `<real tmpdir>/console-kit/...`; M4, a cleanup guard on `path.resolve(os.tmpdir())`) in a scratch copy, and the NES kit's own files with those two mutations are flagged too (`dev/20261203-gg-kit/02-gg-kit-build/tools/s1-mutations.mjs`). The NES and Game Boy kits do not run it yet; run over the Game Boy kit today it flags one line (`schema.test.mjs` uses `os.tmpdir()` as a `cwd`).

## 18. A pure-JavaScript emulator with no npm package (the Game Gear kit as the worked example)

`../itch-io-game-gear-kit` is the third kit and the second with an emulator that has no npm package. It is the Game Boy kit's opposite in one way: mastersystem is TypeScript that compiles to plain JavaScript, so it needs none of section 16's machinery (no `shell.assets`, no three-file adapter, no async `createAdapter`). Read it next to this section. In the order you will hit them:

1. **Vendor one bundle, not the repo.** `scripts/vendor-mastersystem.mjs` fetches the source tarball of a pinned commit with `curl` into `scratchDir(...)`, checks a sha256 for the upstream `LICENSE` and for every `.ts` file that goes into the bundle (not for the tarball: GitHub doesn't promise byte-stable archives), writes a small entry file that re-exports what the kit uses, runs `npx esbuild@<pinned>` and checks the bundle's sha256, then moves the old files aside and copies the bundle, the licence and a `VERSION` in. esbuild is never in the kit's `package.json`. `src/vendor/mastersystem/` holds `mastersystem.mjs`, `LICENSE` and `VERSION`, and the manifest says `vendor: null` (section 11). **Observed** (2026-12-03): the script ran over the network from a clean copy in 4 seconds and the sha256 matched.
2. **Run esbuild with the extracted repo as its working folder.** esbuild writes each source file's path into a `// path` comment, relative to where it runs. Run from anywhere else, the comments carry the build machine's absolute scratch path and the bundle's hash is not repeatable (the first bundle in the Game Gear epic had exactly that problem). With the extracted repo as the working folder the same 85,775 bytes came out from two different scratch folders. Pin the esbuild version too, and say in `VERSION` that a different version may change the bytes. Also keep out of the bundle anything the inliner refuses (`</script`, `<!--`) or that would mean a fetch (`import(`): the script checks all three.
3. **A synchronous core needs no adapter split.** The page and Node import the same module, `shell.assets` stays empty and `createAdapter` is a plain function. The one rule is that nothing the entry imports reaches `node:` (a unit test walks the entry's imports, `kit.test.mjs`). The bundle's exports reach the entry through the folded module graph like any other kit file.
4. **A core that loads anything needs a ROM module that doesn't.** `rom.mjs` throws `RomError` for what the hardware wouldn't run or the kit can't show (a wrong system, a copier header, a missing header signature, a size outside the range) and returns warnings for what real hardware tolerates (a wrong checksum the console never checks). The adapter's `load` calls it first. Where the emulator has its own detection (here `detectRom`), have the kit's rule copy it and never call it, so the kit and the core can't disagree. `constants.mappers` is a list of integers in whatever the kit calls them, and an unsupported mapper is better refused by the adapter than by `readHeader`, so `rom info` and the doctor can still name it.
5. **Button names must be letters.** The pad's `keys`, `names` and the adapter's `buttons` take any strings, but a button named `1` breaks two things in the SDK: JavaScript puts integer-like object keys first (`Object.keys({ up: 1, '1': 2, start: 3 })` is `['1', 'up', 'start']`), so the controls overlay, the spoken pad label and the written `build-config.json` list it before the d-pad, and the press parser in `rom-check.mjs` is `/^([a-z]+)@(\d+)$/i`, so `romCheck.presses` can't name it. Name the buttons `one` and `two` and show `1` and `2` through the pad's `names` table, which is what the Game Gear kit does.
6. **Two aspects need nothing more than `display.aspects`.** `{ '10:9': null, '4:3': 4 / 3 }` with `defaultAspect: '10:9'` and a `pixelAspect` of `{ x: 6, y: 5, ratio: 1.2 }` on the adapter's constants (section 4). The doctor and the schema's `display.aspect` enum follow it. **Observed**: at 800 x 720 the 10:9 canvas is 800 x 720 (5x) and the 4:3 canvas is 768 x 576 (4x of 192 x 144).
7. **Measure `itch.titleFrame` and `romCheck.presses` in Node before trusting a default, then in the page.** The example game ignored early or late presses, and the plan's first guess for `titleFrame` was wrong twice. The method that settled it: press Start at frames 60, 70, ... 150 in Node and note where the picture changes and where it moves with no press at all (the window is between "Start acts" and "moves by itself"); then watch where check 3's press lands in the page. **Observed** in this VM: check 3 starts advancing at frame 31 in 5 of 5 runs of the framed page, so its press lands at `titleFrame + 31`. For the Game Gear kit's example, Start acts from frame 60 and the picture moves unaided from 140, so `titleFrame: 80` presses at 111 (about 25 frames inside the window), where 100 (131) left nine frames and the Game Boy kit's 500 fails. The 31 is a property of this VM and the SDK's current check, so measure it again if either changes. Scene steps (section 12) and `romCheck.presses` are frame counts of their own and need the same measuring, and the kit's browser specs should not press Start at a menu that ignores it.
8. **Run the source audits from the kit's first test file** (section 17). The Game Gear kit's `scratch-rule.test.mjs` is three tests and is the model.
9. **A README the CLI test reads.** The Game Gear kit's `cli.test.mjs` parses every `npm run <script>` and `<command> <suite> <verb>` in `README.md`, `game/README.md` and `example/README.md` and fails on a script or verb that doesn't exist, and a prose line like "the gg-itch command" counts as a suite named `command`. Write the command name followed by a suite and a verb, or by punctuation.
10. **A page-versus-Node parity spec is cheap with a synchronous core and worth having.** The kit's `boot.spec.mjs` runs one scripted press list through the built page and through the adapter in Node and compares the picture's hash and the frame count at every checkpoint, for each ROM. The same file loaded both ways is also what makes a golden hash in the unit test mean something.

A generated tone ROM (a header with a correct checksum plus a few Z80 opcodes, from `src/tests/fixtures/make-rom.mjs`) proves sound when the example game is silent, as both Squares ROMs are. Stereo panning was proven in Node only: the page's audio stats report one peak, not one per speaker, so a per-channel peak in the SDK's audio stats and a test that reads it is an SDK change nobody has made **(unverified in the browser)**.

