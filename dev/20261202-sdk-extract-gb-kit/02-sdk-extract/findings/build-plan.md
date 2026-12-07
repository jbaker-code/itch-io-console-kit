# Build plan: extracting `@codercowboy/console-kit`

Written by the planner, 2026-12-02. This is a proposal: the orchestrator and Jason own the final plan. The builder, test-writer and documentarian follow it and deviate only with a written line in `findings/deviations.md`.

Evidence labels used below: **observed** = I read the code or ran the command; **inferred** = reasoned from the code, not run; **unverified** = a guess with the check that would settle it.

Paths: `NES/` means `tmp/nes-kit-copy/src/` (the copy source, read-only). `SDK/` means this repo root. Everything is relative to `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit`.

## 0. TL;DR and the decisions

The carve map is right about which files move. It is thin on three things the real code forces: (1) the NES code reads one `root` for both its own files and the kit's files, so the SDK needs two roots; (2) every build engine imports `schema.mjs` / `rom.mjs` / `jsnes` / `nes.mjs` directly, so there has to be one injected object (the **kit**) that all of them receive; (3) the CLI runs each suite as a child process, so the kit has to reach the routers across a process boundary. The decisions that close those:

| # | Question | Decision |
|---|----------|----------|
| D1 | Neutral prefix | `console-kit` / `__consoleKit` / `ConsoleKitPlatform` / `CONSOLE_KIT_*`. Full table in section 5. |
| D2 | How per-kit inputs arrive | One **kit manifest**: `<kit>/src/kit.mjs`, default-exports a plain object (shape in section 2.1). Node side only. Browser side gets its data from one kit file, `<kit>/src/console.mjs`, imported by both the manifest and the inliner entry. |
| D3 | Fixture console | "Fixture Pocket": 96x64, 50 fps, 7 buttons (no Select), `.fix` ROMs, own schema/rom/theme/pad. Deliberately unlike the NES on every axis the SDK might have hard-wired. Section 7. |
| D4 | Finding files from `node_modules` | SDK-owned files: `import.meta.dirname` of an SDK module (observed: Node returns the symlink's real path for a `file:` dependency, so this is stable). Kit-owned files: from `kit.root`, which comes from the manifest. The inliner is told the SDK root; it never searches `node_modules`. Routers get the manifest path through env vars set by the dispatcher. Section 3. |
| D5 | Async adapter | Yes. `createAdapter()` may return a promise and `adapter.load(bytes)` may return a promise; `boot()` awaits only when it is handed a thenable, so a sync adapter boots in the same tick as today. Section 2.2. |
| D6 | Non-module assets (wasm, classic script) | Specify and implement now, as the last build step (S11), kept small. Reason: the Game Boy kit is gated behind the NES rewire (phase 03); an SDK gap found in phase 05 forces another SDK change and another NES re-gate. Section 2.7. If the builder runs out of time, S11 is the one step to defer, with a note. |
| D7 | Display aspects | The shell's `display.aspect` vocabulary becomes an injected table. Section 2.3. |
| D8 | Pad geometry | Data in a kit-owned `pad` object; SDK draws it. Section 2.4. |
| D9 | Theme and font | The SDK ships the Press Start 2P `@font-face` in its own `font.css`; the kit's `theme-<id>.css` sets only the `--ui-*` custom properties and the look. Section 2.5. |
| D10 | Inliner roots | `foldModules({ entry, roots, packages, root, read })`. Section 2.6. |
| D11 | Dispatcher | `createDispatcher({ command, tagline, kitFile })`. Section 2.8. |
| D12 | `vendor` suite | Moves to the SDK, driven by a `kit.vendor` spec. Section 2.9. |
| D13 | Optional tooling (`@playwright/test`, `electron-builder`, `@electron/asar`) | Resolved from the kit's `node_modules` first, SDK-relative as fallback, through one helper. They are `peerDependencies` (optional) plus `devDependencies` of the SDK; `dependencies` is empty. Section 3.4. |
| D14 | Existing player saves | `boot({ storagePrefix })` option so the NES kit can keep `nes-itch` and not orphan saved volume. Default `console-kit`. |
| D15 | "harness" vocabulary | Kept as is (`harnessRoot`, `harnessVersion`, `config.harness.version`, `data-testid="about-harness-version"`). It means "the kit". Renaming it buys nothing and costs a lot of churn. |

**Two things for the orchestrator before the builder starts** (also in section 10):

1. The Definition of Done grep (`grep -rni "nes-itch\|nesitch\|__nesItch\|jsnes\|iNES" src/`) is wrong as written. `-i` makes `iNES` match "lines", "routines", "pipelines", and so on, thousands of hits. The intended check is in section 5.3. Please ratify it before the verifier uses it.
2. `jsnes` is quoted in the NES schema prose and in the doctor's messages. Those strings are kit-owned and are expected to leave the SDK.

## 1. Target tree (the SDK)

Observed baseline: the NES `src/` is about 21.8k lines including tests. The SDK keeps the code, drops the emulator, and gains the kit seam, the fixture console and `docs/`.

```
package.json            name @codercowboy/console-kit, "type":"module", Apache-2.0, engines.node >=20.11, exports (2.10)
LICENSE  NOTICE         Apache-2.0 text; NOTICE names the SDK, not the NES kit
README.md  CLAUDE.md
docs/
  kit-contract.md       everything a kit supplies, exact shapes (documentarian; derives from section 2 here)
  source-layout.md      maps this tree
  technical.md          how the pieces fit (shell boot, fold, dispatcher)
  testing.md            the suites and how a kit runs them
src/
  index.mjs             Node-only barrel: defineKit, loadKit, validateAdapter, createDispatcher, SDK_ROOT
  kit/
    define-kit.mjs      defineKit(spec) -> frozen kit; KitError; the shape checks (2.1)
    load-kit.mjs        loadKit({ env, kitFile, command, root }) -> Promise<kit> (3.3)
    sdk-paths.mjs       SDK_ROOT, sdkPath(...parts), sdkVersion()
    kit-require.mjs     importFromKit(kit, specifier), requireFromKit (3.4)
    verify-kit.mjs      verifyKit(kit) -> Promise<problem[]>: facts vs a live adapter, pad vs buttons (2.1)
  emulator/
    adapter.mjs         validateAdapter, ADAPTER_METHODS, ADAPTER_CONSTANTS (unchanged; only the docstring changes)
  shell/
    boot.mjs            boot(options) (2.2). Import has no side effects.
    assets.mjs          createAssets({ doc, prefix }) (2.7)
    index.template.html neutral ids and tokens
    platform.mjs  testhooks.mjs
    runtime/            display audio input fullscreen storage loop   (display.mjs gains the aspects table)
    screens/            start-screen controls-overlay about-screen dialog markup controller-diagram  (pad injected)
    styles/             base.css overlay.css start-screen.css about.css font.css (new). No theme-*.css here.
  build/                everything in the carve map marked SDK, minus schema.mjs, rom.mjs, theme.
                        New: layout.mjs (path helpers over SDK_ROOT and kit.root), kit-assets.mjs (S11)
  itch/                 frame.html (size-generic), listing.template.md
  electron/             main.js window-state.js electron-builder.config.js
  assets/               fonts/ (PressStart2P, OFL.txt, SOURCE.md)  icon/cartridge.svg
  tools/
    dispatcher.mjs      createDispatcher (2.8). Replaces nes-itch.js
    README.md           the tool ledger
    lib/router-kit.mjs  the shared router prelude: loadKit, SUITE/ROOT, help text from kit.command
    build/build-router.mjs  doctor/doctor-router.mjs  config/config-router.mjs  rom/rom-router.mjs
    itch/itch-router.mjs  electron/electron-router.mjs  dev/dev-router.mjs  vendor/vendor-router.mjs
    release/release-router.mjs
  tests/
    unit/  browser/ (+lib/)  electron/  lib/png-decode.mjs
    fixtures/
      console/          the fixture console kit (section 7), a tiny kit-shaped project
      good/ no-rom/ two-roms/ bad-header/ bad-mapper/ dup-keys/ big-icon/ placeholder-text/ reserved-name/   (the NES config fixtures, ROM files renamed .fix)
      inline/           the fold fixtures (the jsnes-boot one stays out)
      png/
```

What does **not** come over: `emulator/jsnes-adapter.mjs`, `emulator/nes.mjs`, `vendor/jsnes/**`, `build/schema.mjs`, `build/rom.mjs`, `shell/styles/theme-nes.css`, `example/`, `game/`, `dist/`, `docs/emulators.md`, `docs/licensing.md`, `docs/evidence/**`, `docs/alternatives.md`, `docs/delivery-plan.md`, `docs/publishing.md` (NES-kit docs; the documentarian may lift generic paragraphs). `docs/config-guide.md` is generated from a schema, so it is a kit artifact.

## 2. Injection contracts (exact)

### 2.1 The kit manifest

`<kit>/src/kit.mjs`, a default export. `defineKit` is an optional identity-plus-validate helper a kit may wrap it in; the loader validates either way.

```js
export default {
  id: 'fixture',                       // /^[a-z][a-z0-9-]*$/. Used for tmp folder names and the default Electron appId stem.
  name: 'Fixture Pocket',              // the console's name in prose ("a <name> game")
  kitName: 'itch-io-fixture-kit',      // the kit's repo/package name: about screen "Built with", notices, AI statement
  repoUrl: 'https://example.invalid/itch-io-fixture-kit',
  root: path.resolve(import.meta.dirname, '..'),   // ABSOLUTE kit root: LICENSE, NOTICE, package.json, game/, example/, dist/
  romExtensions: ['.fix'],             // lower-case, with the dot; game-folder, doctor, rom router, error text
  schema,                              // `import * as schema from './build/schema.mjs'`. Exports required: see 2.1.1
  rom,                                 // `import * as rom from './build/rom.mjs'`. Exports required: see 2.1.2
  display: DISPLAY,                    // from src/console.mjs: { width, height, aspects, defaultAspect }  (2.3)
  theme: { default: 'fixture' },       // shell.theme fallback when the config has none
  pad: PAD,                            // from src/console.mjs (2.4)
  createAdapter,                       // () => adapter | Promise<adapter>. Node-side, headless. May be the same factory the entry uses.
  emulator: {                          // what the licence/credit machinery needs about the vendored core
    id: 'fakecore', name: 'fakecore', licence: 'Apache-2.0',
    licenceFile: 'src/vendor/fakecore/LICENSE',       // relative to root
    versionFile: 'src/vendor/fakecore/VERSION',       // relative to root, JSON { version }; may be absent
    licenceName: 'LICENSE.fakecore.txt',              // the name in the itch/electron zip
  },
  texts: {                             // kit-owned legal/credit prose. The SDK holds no licence-tier wording.
    aiStatement: '…',                  // replaces KIT_AI_STATEMENT (shell-texts.mjs:41)
    licenceSentence: ({ harnessVersion, emulatorLabel }) => '…',   // replaces the sentence at notices.mjs:146-149
    licenceCommentIntro: ['LICENCES. …'],                          // replaces lines 120-123 of shell-texts.mjs
  },
  shell: {
    entry: 'src/shell/entry.mjs',      // the inliner entry, relative to root
    styleDirs: ['src/shell/styles'],   // kit stylesheets, relative to root; theme-*.css live here
    assets: [],                        // 2.7; [] until a kit needs a wasm or a classic script
  },
  vendor: null,                        // or the update spec, 2.9
};
```

`defineKit` throws `KitError` whose `.problems[]` lists every violation (not just the first). It checks types and presence, not behaviour. `verifyKit(kit)` is the behavioural check, `async`, for kits' own test suites: it awaits `kit.createAdapter()`, then confirms `display.width/height` equal `adapter.constants.width/height`, every `pad.keys[].button` is in `adapter.constants.buttons`, `schema.BUTTONS` equals `adapter.constants.buttons` as a set, `rom.supportedVariants()` equals `adapter.constants.mappers`, `validateAdapter` passes, and every `kit.shell.styleDirs` entry exists.

#### 2.1.1 The schema module

The SDK imports no `schema.mjs`. It requires the kit's to export exactly the names the NES one does today: `SECTIONS, KEYS, KEY_INDEX, TYPES, CROSS_CHECKS, NAME_PLACEHOLDERS, BUTTONS, KEY_CODES, RESERVED_SCHEMES, schemeFromSlug, schemaEntry, defaultsObject, hasPlaceholder` (observed, `NES/build/schema.mjs:20`). `defineKit` checks they exist. **Observed consequence:** SDK code reads these config keys by name, so a kit's schema must define them all: `title slug version shareUrl rom display.aspect display.scaling display.background keymap.player1 keymap.player2 keymap.overlay keymap.fullscreen keymap.about keymap.pause keymap.volume features.startScreen features.controlsOverlay features.aboutScreen features.pauseOnBlur features.fullscreenButton shell.theme shell.startPrompt shell.controllerDiagram shell.volume copyright contactEmail privacyUrl privacyUpdated desktop.scheme desktop.appName desktop.appId desktop.background names.itchZip names.desktopZip names.desktopFolder targets` plus the four reserved v1.1 `features.*` switches the doctor looks up by a `(v1.1)` marker in the description. Export this list as `SDK_REQUIRED_KEYS` from `define-kit.mjs`; `defineKit` checks `KEY_INDEX` has all of them. The statement for the docs: "a kit's `schema.mjs` starts as a copy of the NES one; the value-level NES facts (the `.nes` extension, the aspect enum, the theme enum, the volume default, the `nes…game` scheme fallback, prose) change; the key set does not." This is tier B kept per-kit, exactly as the design says.

#### 2.1.2 The rom module

Keep what `rom.mjs` and `nes.mjs` export today, and add four members so the SDK doctor and rom router carry no NES words. Required members:

```
readHeader(bytes) -> header          throws RomError on a bad file
RomError                              class; the SDK tests `err instanceof rom.RomError`
formatSize(n) -> string
supportedVariants() -> number[]       what NES calls supportedMappers()
variantOf(header) -> number           NES: header.mapper
variantName(n) -> string              NES: mapperName(n); fallback `${variantWord} ${n}`
variantWord: 'mapper'                 the word the doctor and rom router print ("mapper 4 is not supported")
headerName: 'iNES'                    "has a valid iNES header"
describeHeader(header) -> string      the doctor's rom-header ok line; NES: "iNES, PRG 16 KB, CHR 8 KB, NROM, vertical mirroring"
```

`header.fileSize`, `header.warnings[]` stay required (the `rom-size` check reads them). `isSupportedVariant(n)` is optional and defaults to `supportedVariants().includes(n)`. The NES kit's mapper vocabulary stays "mapper" (variantWord) as the design requires; only the plumbing is neutral.

### 2.2 `boot` (seam 3a)

`src/shell/boot.mjs`:

```js
export { boot };

/**
 * boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix, assetsPrefix }) -> Promise<void>
 *   createAdapter  required. ({ assets }) => adapter | Promise<adapter>. `assets` is the 2.7 reader ({ has, bytes, text }).
 *   aspects        required. { [name]: null | number }: the display.aspect vocabulary (2.3).
 *   pad            required. The 2.4 pad object. The start screen and the controls overlay draw it.
 *   defaultTheme   required. string; stage.dataset.theme = config.shell.theme || defaultTheme.
 *   storagePrefix  optional, default 'console-kit'. localStorage keys are `${storagePrefix}:${slug}:ui:v1`.
 *   assetsPrefix   optional, default 'console-kit-asset-'. The data-block id prefix (2.7).
 * Reads #console-kit-config, -texts, -rom; publishes window.__consoleKit; shows a boot failure in
 * #console-kit-error and logs it. Never throws: the returned promise resolves after the failure is shown.
 * Importing this module does nothing (code-design C2); only calling boot() touches the document.
 */
```

Behaviour to preserve (observed, `NES/shell/app.mjs`): the body of `boot()` moves over as is, with these edits only:

- `const made = createAdapter({ assets })`; if `made` is thenable, `await` it, else use it directly. Same for `adapter.load(rom)`. The function keeps a sync path: when both are sync, everything up to `loop.start()` runs in the same tick as the call, so every existing browser test that reads state right after load behaves as before. (This is the whole reason for "await only when thenable".)
- Call `validateAdapter(adapter)` after creation (new; the error text names the first missing member). NES passes today (`emulator.test` validates it).
- `aspect = config.display?.aspect ?? defaultAspect` where `defaultAspect` is the first key of `aspects`. (The NES literal `'8:7'` goes away.)
- `stage.dataset.theme = config.shell?.theme || defaultTheme`.
- `master = typeof config.shell?.volume === 'number' ? config.shell.volume : 1` (the NES literal default `4` is a kit schema default; the schema always supplies the value, so the fallback only matters when a config bypasses the schema. Use 1: neutral gain).
- `pad` is passed to `createStartScreen` and `createControlsOverlay`.
- `config.harness.name` / `.repoUrl` feed the about screen (see 2.4/5); `createAboutScreen` stops importing a repo constant.
- The trailing `try { boot() } catch` of `app.mjs` is dropped: the caller (the kit's `entry.mjs`) calls `boot(...)` and `boot` handles its own failure.

The kit's entry (inliner entry), exactly this shape:

```js
import { boot } from '@codercowboy/console-kit/shell/boot.mjs';
import { createAdapter } from '../emulator/fixture-adapter.mjs';
import { DISPLAY, PAD, THEME_DEFAULT } from '../console.mjs';
boot({ createAdapter, aspects: DISPLAY.aspects, pad: PAD, defaultTheme: THEME_DEFAULT });
```

`src/tests/unit/shell-boundary.test.mjs` is rewritten: no file under `src/shell/` imports anything from `emulator/` other than `adapter.mjs` (and `boot.mjs` is the only module that touches `document`/`window`/`localStorage`/`AudioContext`/`requestAnimationFrame`). Add: no file under `src/shell/` imports a path containing `vendor`, `jsnes`, `schema`, `rom.mjs`.

### 2.3 Display aspects (observed gap, not in the carve map)

`display.mjs` hard-codes `ASPECTS = ['8:7','4:3']` and treats `8:7` as "as drawn" and `4:3` as "height x 4/3" (`NES/shell/runtime/display.mjs:24-35`). `electron-app.mjs` hard-codes the same map and `BASE_HEIGHT = 240` (`:29-31`). A Game Boy picture is 160x144; its shapes differ. New contract: an `aspects` table, `{ [name]: null | number }`, where `null` means "as drawn (width x height)" and a number is the displayed width/height ratio. The NES table is `{ '8:7': null, '4:3': 4/3 }`. Signatures:

```js
shownSize({ width, height, aspect, aspects })        // throws RangeError naming aspect and the allowed names
fitScale({ width, height, aspect, aspects, scaling = 'integer', availWidth, availHeight })
createDisplay({ canvas, width, height, aspect, aspects, scaling = 'integer' })
```

`aspect` has no default inside `display.mjs` any more (`boot` supplies it). The numbers in the ratio branch: `Math.round(height * ratio)` for the width, which equals the current `Math.round((height * 4) / 3)` for 4/3. The build side reads the same table from `kit.display`: `appPackage` uses `kit.display.aspects[aspect] ?? width/height`, `BASE_HEIGHT = kit.display.height`, `PICTURE` goes away. Browser and Node get one source because both `entry.mjs` and `kit.mjs` import the one `src/console.mjs`.

### 2.4 Controller diagram (seam, geometry as data)

`controller-diagram.mjs` keeps the drawing shell and loses every NES caption. Observed: the NES SVG is a fixed list of parts; only the keycaps and the leads depend on the config. New pad object (kit-owned, browser-safe, lives in `console.mjs`):

```js
export const PAD = {
  className: 'console-pad',          // the <svg class>; theme CSS targets .stage[data-theme=…] .console-pad
  title: 'NES controller',           // aria-label prefix: `${title} keys. ${spoken}.`
  viewBox: '0 0 400 200',
  bodyMarkup: '<rect class="pad-body" …/>…',   // static SVG drawn first (everything in the NES function that is not a keycap or a lead, including the dpad-icon path)
  leads: [[172, 100, 139], [280, 116, 139], [228, 100, 161], [324, 116, 161]],   // [x, y1, y2] -> <line class="pad-lead">
  keys: [                              // keycaps, drawn in this order, after the leads
    { button: 'up',   x: 102, y: 146, anchor: 'middle' },
    …
  ],
  names: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', select: 'Select', start: 'Start', b: 'B', a: 'A' },  // ordered; the text list's order
  readmeOrder: ['a', 'b', 'start', 'select'],  // buttons after the D-pad, in the README controls text (2.4.1)
};
```

`controllerSvg(player1, pad)` and `controlsList(player1, pad)`: same output for the NES pad as today, byte for byte, as a unit test the test-writer must keep (feed the NES pad data in a fixture file to prove it; the fixture console has its own pad). The `C` colour constants move into the NES `bodyMarkup` (they are decoration); `keycap` and `lead` helpers stay in the SDK and use fixed neutral colours passed in `pad.colors = { light, edge }` (keycap fill and lead stroke; `light` was `#e4e4e4`, `edge` `#777777`). `BUTTON_NAMES` export is replaced by `pad.names`. The SVG class `nes-pad` becomes `pad.className`.

#### 2.4.1 README controls text (notices)

`controlsLines(config)` in `notices.mjs` (observed, `:88-100`) lists the D-pad, A, B, Start, Select and checks `BUTTONS.every(...)` from the schema. New: `controlsLines(config, { pad, buttons })`. D-pad = the buttons among `up down left right` that exist in `buttons`; "other" = `pad.readmeOrder` filtered to `buttons`. The fixture has no Select, so a test proves the line is omitted and no `undefined` prints. `buttons` is `kit.schema.BUTTONS`.

### 2.5 Theme and font

Observed: `theme-nes.css` carries the `@font-face` with `url("../../assets/fonts/…")` (`:4-10`) and the single-file builder resolves that url against the kit's `src/assets` (`single-file.mjs:62-80`). With the SDK in `node_modules`, the font is SDK-owned, so:

- New `SDK/src/shell/styles/font.css` holds the `@font-face` (url `../../assets/fonts/PressStart2P-Regular.ttf`). It sorts into the "rest" group.
- `inlineCssUrls` accepts a relative `url()` whose target is under `<sdkRoot>/src/assets/` or under `<kit.root>/src/assets/` (a kit may ship its own font). Any other `url()` is refused with the existing message, which now names both allowed folders.
- A theme file is `theme-<id>.css` in one of `kit.shell.styleDirs`. **Theme contract** (observed in the CSS): the SDK's screens use only these custom properties, all of which a theme must set on `.stage[data-theme="<id>"]`: `--ui-font --ui-read-font --ui-text --ui-muted --ui-panel --ui-raised --ui-raised-hover --ui-border --ui-light --ui-accent --ui-accent-hover --ui-focus --ui-backdrop --ui-size-s --ui-size-m --ui-size-l`. It also styles `.ui-button`, `.ui-button--primary`, `.ui-dialog`, `.dialog-title`, `.dialog-close`, `kbd`, `.hotkeys`, `.controls-list`, `.toast` and the pad class. `docs/kit-contract.md` lists this. A theme-completeness unit test (test-writer) checks the fixture theme defines every property.
- Stylesheet order: `base.css` first, then every `theme-*.css`, then the rest, each group by code-point order of the file name; SDK and kit files are merged into the same ranking. A kit file with the same name as an SDK file is an error. `/* ── <label> */` header: SDK files are labelled `@codercowboy/console-kit/src/shell/styles/<f>`, kit files `<kit-relative path>`.
- Background variable `--nes-itch-background` becomes `--console-kit-background` in `base.css`, `start-screen.css`, `boot.mjs`.

**Selecting a theme** is unchanged in behaviour: `shell.theme` in the config (an enum in the kit's schema) picks `data-theme`; `kit.theme.default` and `boot({ defaultTheme })` are the fallback.

### 2.6 The inliner (seam 3b)

Observed: `foldModules({ entry, boundary, root, read })` (`inline.mjs:498`) refuses every bare specifier (`resolveSpecifier`, `:484-487`) and every file outside the single `boundary` (`:489-490`), realpaths both sides. Labels use `rel(file)` relative to `root`. New signature:

```js
foldModules({
  entry,                        // abs path of the kit's entry module
  roots,                        // string[] of abs dirs a folded file may live under: [<kit>/src, <sdkRoot>/src]
  packages = {},                // { '@codercowboy/console-kit': { dir: <sdkRoot>, exports: <the package.json exports map> } }
  root = roots[0],              // labels are relative to this
  read = (f) => fs.readFileSync(f, 'utf8'),
})
```

Rules (all new behaviour; everything else in the fold engine is unchanged):

1. A specifier starting `./` or `../` resolves as today and must land under one of `roots` (checked on the real path, as now).
2. A bare specifier is allowed only if its package name (scope included) is a key of `packages`. It resolves through that package's `exports` map: an exact key, or a `*` pattern key (`"./shell/*": "./src/shell/*"`), nothing else (no conditions, no arrays: the SDK map uses string targets only, and the resolver throws `InlineError` if it meets another form). A subpath with no match is refused: `import "@codercowboy/console-kit/build/x.mjs" is not exported by @codercowboy/console-kit`. A bare specifier with no `packages` key keeps today's exact refusal text ("is a bare specifier; the single file can only fold relative imports of files under …"), extended with the allowed package names.
3. The resolved target must exist, end `.js`/`.mjs`, and its real path must sit under a root (so `<sdkRoot>/src` must be in `roots`; the single-file builder always passes it).
4. Module labels in the folded output and in the "Folded by …" comment: a file under `roots[0]` is labelled relative to `root`; a file under the SDK root is labelled `@codercowboy/console-kit/src/<path under src>`; so the build bytes do not depend on where `node_modules` is. Tie-break when roots overlap (the fixture kit lives inside the SDK tree): the longest matching root wins.
5. The SDK root is **supplied by the single-file builder from `SDK_ROOT`** (D4), never found by walking `node_modules`. Consequence: the fold works identically whether the SDK is a `file:` symlink, a registry install or this repo itself. One test (test-writer) additionally folds a kit-shaped project under `os.tmpdir()` whose `node_modules/@codercowboy/console-kit` is a symlink to this repo, to prove the real shape.
6. Reserved prefix becomes `__consoleKit` (the `__nesItch` error text in the "reserved" fixture follows).
7. Template tokens `<<console-kit:css>>`, `<<console-kit:app>>`, `<<console-kit:title>>` (exported as `CSS_TOKEN`, `APP_TOKEN`, `TITLE_TOKEN`).

Known limit, state it in `docs/technical.md`: the fold refuses `import.meta`, dynamic `import()`, `export let`, import attributes, cycles, and top-level `await` is **unverified** (grep `inline.mjs` for how `await` at module top level is treated; a wasm adapter built from an Emscripten ES module will probably use all of these). That is a kit-phase finding, and the S11 asset mechanism exists so a kit can avoid folding the emulator glue.

### 2.7 Assets: non-module files (D6, implement in S11)

`kit.shell.assets = [{ name, file, kind }]`, `file` relative to `kit.root`, `kind` is `'binary'` or `'script'`. Names match `/^[a-z0-9][a-z0-9._-]*$/`.

- `binary`: written by `single-file.mjs` as `<script type="text/plain" id="console-kit-asset-<name>" data-encoding="base64">` (76-char lines, same as the ROM), emitted after the ROM block in `name` order.
- `script`: the file's text becomes a classic `<script id="console-kit-asset-<name>">` placed after the data blocks and before the module script, so it runs first and may set globals the adapter reads. The build refuses `</script`, `<!--` and `--` problems the same way the inliner does, and refuses a non-UTF-8 file.
- `src/shell/assets.mjs`: `createAssets({ doc, prefix = 'console-kit-asset-' })` -> `{ has(name), bytes(name) -> Uint8Array (cached), text(name) -> string | null }`. `boot` builds one and passes it to `createAdapter({ assets })`. `bytes()` of a missing name throws an Error naming it.
- The dev server serves `/assets/<name>` and `dev-boot.mjs` writes the same blocks (a script asset becomes a `<script>` element appended before the module import). The Electron app needs nothing (it ships the single file).
- Determinism: block order is `name` order, bytes are verbatim.
- Cost estimate: about 120 lines of code, 6 unit tests, one fixture asset pair (a 16-byte `.bin` and a one-line script setting `globalThis.__fixtureGlue = 42`) that the fixture adapter reads to prove both kinds arrive. If this step is cut, the plan to record in `deviations.md` is "phase 05 must add it before the GB adapter can ship a wasm".

### 2.8 The dispatcher and the routers (seam 3c)

Observed: the dispatcher spawns each suite router as a child (`nes-itch.js:71-77`); each router computes its own `ROOT` from `import.meta.dirname` and imports `schema.mjs`/`rom.mjs`/`jsnes-adapter.mjs` directly (router lines 37-48 of config/rom/electron). So the kit must cross a process boundary.

```js
// src/tools/dispatcher.mjs
export { createDispatcher, SUITE_TABLE };
createDispatcher({
  command,              // 'gb-itch'. Used in help and every router message.
  tagline,              // one line for the top help
  kitFile,              // ABSOLUTE path of the kit manifest (<kit>/src/kit.mjs)
  suites = SUITE_TABLE, // { name: [routerPath relative to src/tools, blurb] }; a kit may add a suite or drop one
  bin = process.argv[1],// absolute path of the kit's bin file, handed to routers that re-invoke the CLI
}) -> { run(argv) -> number /* exit code */, help() -> string }
```

`run` keeps today's behaviour exactly: no args or `help`/`--help`/`-h` prints the menu, exit 0; an unknown suite exits 2 with `<command>: unknown suite '<x>' (try <command> --help)`; otherwise `spawnSync(process.execPath, [router, ...rest], { stdio: 'inherit', env })` and returns the child's status. The child env adds `CONSOLE_KIT_KIT=<kitFile>`, `CONSOLE_KIT_COMMAND=<command>`, `CONSOLE_KIT_BIN=<bin>`. The kit's `bin/gb-itch`:

```js
#!/usr/bin/env node
import path from 'node:path';
import { createDispatcher } from '@codercowboy/console-kit/tools/dispatcher.mjs';
const d = createDispatcher({ command: 'gb-itch', tagline: 'wrap a homebrew Game Boy ROM; build the itch.io zip and desktop apps',
  kitFile: path.resolve(import.meta.dirname, '../src/kit.mjs'), bin: import.meta.filename });
process.exitCode = d.run(process.argv.slice(2));
```

(A plain `node` script, not the NES bash shim: it is the file `package.json` `bin` points at. The bash PATH shim `bin/nes-itch` is not needed once `bin` is a node script; the kit may keep it.)

`src/tools/lib/router-kit.mjs` is the one prelude every router uses (replaces the repeated `SUITE`, `DEFAULT_VERB`, `ROOT` lines):

```js
const { kit, command, root, bin } = await loadKit();       // from env; throws a readable error if CONSOLE_KIT_KIT is unset
```

`loadKit({ env = process.env, kitFile, command, root, bin })` (`src/kit/load-kit.mjs`): `kitFile` defaults to `env.CONSOLE_KIT_KIT`; `await import(pathToFileURL(kitFile))`, `defineKit(mod.default)`, then returns `{ kit, command, bin, root }` where `root = env.CONSOLE_KIT_ROOT ? resolve(env.CONSOLE_KIT_ROOT) : kit.root`. `CONSOLE_KIT_ROOT` replaces the NES-only `NES_ITCH_ROOT` (observed only in the electron router and the tests) and now works for every suite: it is how the tests aim a router at a scratch project. A router that re-invokes the CLI (build all, build -> itch/electron/icon, itch -> icon, electron -> icon) spawns `process.execPath, [bin, <suite>, ...]` instead of `ROOT/src/tools/nes-itch.js`. Error: if `bin` is unset it falls back to the router's sibling dispatcher path, which cannot know the kit, so it fails with a clear message instead.

Router file names drop the `nes-itch-` prefix (`build/build-router.mjs`, etc.). Every router's `USAGE`/help strings use `command`, never a literal.

### 2.9 The `vendor` suite (D12)

Observed: `vendor-router.mjs` is jsnes-specific: package name, the `src/` subfolder, the exclusion of `src/browser/`, `*.d.ts` and `src/index.js`, a browser/Node global scan, and the pin check against `package.json` `devDependencies`. A wasm core (binjgb ships a `.js` + `.wasm`) needs a different copy rule. New `kit.vendor`:

```js
vendor: {
  package: 'jsnes',                 // npm package copied from <root>/node_modules/<package> (or --from)
  dir: 'src/vendor/jsnes',          // target, relative to root (or --to)
  from: 'src',                      // subfolder of the package to copy ('' = the package root)
  include: (rel) => boolean,        // rel is '/'-separated inside `from`. NES: !rel.startsWith('browser/') && !rel.endsWith('.d.ts') && rel !== 'index.js'
  refuseGlobals: /\b(window|document|navigator|localStorage|globalThis|self|require)\b|\bprocess\./,   // or null (a wasm glue file legitimately names globals)
  checkImports: true,               // `verify` resolves relative imports inside the tree (JS cores only)
  licenceFile: 'LICENSE',           // file in the package copied beside the tree
}
```

The tree-hash `VERSION` format, `update` (pin check, staging under `os.tmpdir()`, move-aside of the old tree) and `verify` are unchanged and generic. The SDK tests drive it with a fake npm package built under `os.tmpdir()`. Kits whose `vendor` is `null` get a polite "this kit has no vendored emulator" from the verbs.

### 2.10 `package.json`

```json
{
  "name": "@codercowboy/console-kit",
  "version": "0.1.0",
  "description": "The console-agnostic core of the itch.io emulator kits: shell, single-file build, itch kit, Electron apps, doctor, CLI factory.",
  "type": "module",
  "license": "Apache-2.0",
  "author": "Jason Baker",
  "engines": { "node": ">=20.11" },
  "exports": {
    ".": "./src/index.mjs",
    "./package.json": "./package.json",
    "./shell/*": "./src/shell/*",
    "./emulator/adapter.mjs": "./src/emulator/adapter.mjs",
    "./kit/*": "./src/kit/*",
    "./build/*": "./src/build/*",
    "./tools/dispatcher.mjs": "./src/tools/dispatcher.mjs",
    "./tests/*": "./src/tests/*"
  },
  "files": ["src", "docs", "LICENSE", "NOTICE", "README.md"],
  "peerDependencies": { "@playwright/test": "1.65.0", "electron": "45.0.0", "electron-builder": "25.1.8" },
  "peerDependenciesMeta": { "@playwright/test": { "optional": true }, "electron": { "optional": true }, "electron-builder": { "optional": true } },
  "devDependencies": { "@codercowboy/claude-tpm": "file:../../tpm-workspace/claude-tpm-current", "jason-code": "file:../../jason-code", "@playwright/test": "1.65.0", "electron": "45.0.0", "electron-builder": "25.1.8" },
  "scripts": { … section 8 }
}
```

- The two existing devDependency `file:` paths in the root `package.json` today are `../../tpm-workspace/claude-tpm-current` and `../../jason-code` (observed). Keep them verbatim.
- `dependencies` is absent: zero runtime dependencies. `jsnes` appears nowhere, including `package-lock.json` (the NES kit's lockfile has it; this repo's must not).
- `./tests/*` is exported so a kit can run the SDK's browser/electron Playwright configs from `node_modules` (`playwright test --config node_modules/@codercowboy/console-kit/src/tests/browser/playwright.config.mjs`). Whether kits should be able to run the SDK's browser specs against their own example ROM is open question Q3; the export is harmless and keeps the door open.
- Name in the root `package.json` changes from `itch-io-console-kit` (observed) and `"type"` from `commonjs` to `module`. No other repo tool depends on `"type"` being commonjs: **unverified**; check `node_modules/.bin` use by `jbc`/`tpm` with `npx --no-install jbc doc conventions/project-structure/code-design.md` after the change, in S0.
- Install: `npm install --no-save` is not used; the builder runs `npm install` once in S0 to add the three Playwright/Electron devDependencies. If the install cannot reach the network from this VM, copy `tmp/nes-kit-copy/node_modules` selectively is **not** allowed (it would carry `jsnes`); instead report the blocker. **Unverified:** whether the registry is reachable. Check first: `npm view @playwright/test@1.65.0 version`.

## 3. Finding files (D4)

### 3.1 Two roots

Every engine function that took `root` and read both SDK-owned and kit-owned files now takes the kit root as `root` (unchanged meaning for `game/`, `example/`, `dist/`, `tmp/`, `LICENSE`, `NOTICE`, `package.json`, `src/vendor/**`, kit styles) and reaches the SDK's own files through `src/build/layout.mjs`:

```js
export { SDK_ROOT, sdkPath, SHELL_TEMPLATE, SHELL_STYLES_DIR, FONT_LICENCE, FALLBACK_ICON, ITCH_FRAME, ITCH_LISTING_TEMPLATE, ELECTRON_SHELL_DIR };
// SDK_ROOT = path.resolve(import.meta.dirname, '../..')   (layout.mjs lives at SDK/src/build/)
```

Table of the reads that move from `root` to `SDK_ROOT` (observed):

| File read | Old | New |
|---|---|---|
| shell template | `root/src/shell/index.template.html` (single-file.mjs:44, dev-server.mjs:75) | `SDK_ROOT/src/shell/index.template.html` |
| stylesheets | `root/src/shell/styles/*.css` | `SDK_ROOT/src/shell/styles/*.css` plus each `kit.shell.styleDirs` |
| fold entry | `root/src/shell/app.mjs` | `path.join(root, kit.shell.entry)` (kit-owned) |
| font file and licence | `root/src/assets/fonts/…` (notices.mjs:35, shell-texts.mjs:35, itch-images.mjs:79) | `SDK_ROOT/src/assets/fonts/…` |
| fallback icon | `root/src/assets/icon/cartridge.svg` (icon.mjs:25) | `SDK_ROOT/src/assets/icon/cartridge.svg`; a kit may override with `kit.shell.fallbackIcon` (relative to root); optional field |
| itch frame, listing template | `root/src/itch/…` (itch-images.mjs:78, itch-listing.mjs:28) | `SDK_ROOT/src/itch/…` |
| Electron shell files | `root/src/electron/{main.js,window-state.js}` (electron-app.mjs:59, electron-router) | `SDK_ROOT/src/electron/…` |
| emulator licence and VERSION | `root/src/vendor/jsnes/{LICENSE,VERSION}` | `root/<kit.emulator.licenceFile / versionFile>` |
| move-aside default root | `path.resolve(import.meta.dirname, '../..')` (move-aside.mjs:26) | must be the kit root: take `root` from the caller; refuse to guess |
| config default harness root | `DEFAULT_HARNESS_ROOT` (config.mjs:25) | removed; `harnessRoot` is required |

The dev server's `resolveRequest` today serves `src/shell/<path>` then `src/<path>`. New: `/styles/<f>` from the merged style dirs; `/<path>` from `SDK_ROOT/src/shell` then `SDK_ROOT/src`; then, for the entry's imports, `<kit.root>/src` mounted under `/kit/` (the entry module is served as `/kit/shell/entry.mjs`, and dev-boot imports that path instead of `/app.mjs`); SDK package imports `@codercowboy/console-kit/…` inside the entry are **rewritten on the fly to `/sdk/…`** by the dev server (a one-line `replace` over `.mjs` responses, limited to that exact scope; same exports resolution as 2.6). Nothing outside the two `src/` trees is reachable (404), as today.

### 3.2 `import.meta.dirname` through a symlink: observed

I ran a probe (a symlinked `node_modules/@scope/x` -> a sibling directory, imported by package name): `import.meta.dirname` printed the real directory, not the symlink path. So `SDK_ROOT` is correct for `file:` links, registry installs and this repo. Scratch: `tmp/planning-r1/symlink-probe/`. Node 26.13.0 on this VM; the package floor is `>=20.11` (`import.meta.dirname` landed in 20.11 per the NES kit's own floor, which already relies on it, observed).

### 3.3 Kit manifest discovery by the routers

The dispatcher sets `CONSOLE_KIT_KIT` (see 2.8). Routers call `loadKit()`. A test that runs a router file directly sets the same variable. There is no cwd search and no walking up for a `package.json`.

### 3.4 Optional tooling resolved from the kit (D13, observed risk)

Observed: `import('@playwright/test')`, `import('electron-builder')`, `import('@electron/asar')` and `createRequire(root/package.json)('@playwright/test')` appear in the routers, `version-check.mjs`, `electron-package.mjs` and `doctor.mjs`. From the SDK's real path (a `file:` link points at this repo), a bare `import('@playwright/test')` resolves against **this repo's** `node_modules`, not the kit's: two Playwrights, two versions possible. `src/kit/kit-require.mjs`:

```js
importFromKit(kit, specifier) -> Promise<module>   // createRequire(path.join(kit.root,'package.json')).resolve(specifier) -> import(pathToFileURL(resolved)); on MODULE_NOT_FOUND falls back to import(specifier) from the SDK
```

`@electron/asar` is a transitive dependency of `electron-builder` (observed: not in any package.json devDependencies of the NES kit): resolve it with `createRequire(<resolved electron-builder>)` first, kit root second, SDK last. All 7 call sites go through this helper. The doctor's `dev-deps` and `playwright-chromium` checks read the kit's package.json and use the same resolution. This is also where phase 03's "does the NES copy pick the right Playwright" gets answered.

## 4. What every module needs from the kit (the threading table)

Two patterns, so the builder does not invent a third:

- **Schema-bound factory** (modules whose whole body closes over the schema): `config.mjs` -> `createConfigEngine(schema)`, `names.mjs` -> `createNames(schema)`, `config-walk.mjs` -> `createConfigWalk(schema)`, `config-guide.mjs` -> `renderConfigGuide({ schema, kit, command, … })`. Each returns the old export names bound to that schema; non-schema exports (`ConfigError`, `CONFIG_FILE`, `slugify`, `titleFromRom`'s pure parts) stay plain exports. A memoised `configFor(kit)` / `namesFor(kit)` (WeakMap on `kit.schema`) is the way other modules get the bound API. Why: `config.mjs` has about 15 exported helpers that all read `KEYS`/`KEY_INDEX`; threading a schema parameter through each one would change every test call site.
- **`kit` named parameter**, last, everywhere else: `buildSingleFile({ root, gameDir, kit })`, `pageData({ root, gameDir, kit })`, `listGameFolder(dir, { kit })`, `resolveGameFolder({ cwd, root, game, kit })`, `buildNotices({ …, kit })`, `collectTexts({ …, kit })`, `licenceComment({ root, kit })`, `doctorReport({ root, cwd, game, json, only, kit, node, freeDisk })`, `gatherContext({ …, kit })` (it sets `ctx.kit`; the 20 checks read `ctx.kit`; the tests that build a `ctx` by hand add one), `runRomCheck({ adapter, … })` (already takes the adapter; keep), `createDevServer({ root, gameDir, kit, port, host })`, `renderImages({ …, kit })`, `runVerify({ …, kit })`, `planZip` / `stageApp` / `appPackage(config, { kit })`, `planIcons`/`renderAll` (icon: `kit` only for the fallback icon override), `releaseSnapshot({ …, kit })` (it calls `sceneNames`; no kit facts, but takes `kit` for symmetry only if the builder finds a need; do not add it speculatively), `versionCheck({ root, kit })`, `checkSingleFiles({ root, distDir, kit })`, `buildAll({ root, dispatcher, …})` (the existing injected `spawn`/`dispatcher` already isolate it; `dispatcher` becomes the `[bin]` array).

| Module | Takes from the kit | Observed hard-wiring it replaces |
|---|---|---|
| `game-folder.mjs` | `romExtensions`, reserved zip names from `emulator.licenceName` | `'*.nes'` (:27), `isRomName` (:53), reserved `LICENSE.jsnes.txt` (:38), messages `no .nes file` (:120-121) |
| `config*.mjs`, `names.mjs` | `schema` | `schema.mjs` imports |
| `doctor.mjs` | `schema` (V11 features list, computed lazily from `ctx.kit.schema`, not at import), `rom` (all of 2.1.2), `createAdapter`, `emulator`, `romExtensions`, `command` for the hint strings | imports at :41-49; messages `iNES`, `jsnes`, `.nes` (:247, :276, :567); `nes-itch config set …` hints (:386, 400, 430, 446) |
| `rom-check.mjs` | nothing (already adapter-driven) | doc comment only |
| `notices.mjs` | `schema.BUTTONS`, `pad`, `emulator`, `texts.licenceSentence`, `kitName`, `repoUrl` | `KIT_FILES` jsnes entry (:47), the sentence (:146-149), `BUTTONS` (:38), `REPO_URL` import from about-screen (:37). `KIT_FILES` and `BUILD_NAMES` become `kitFiles(kit)` / `buildNames(kit)` functions. |
| `shell-texts.mjs` | `kitName`, `emulator`, `texts.*` | `jsnesVersion`, the 'harness' licence entry name `itch-io-nes-kit` (:96), comment intro (:119-130), `KIT_AI_STATEMENT` (:41) |
| `single-file.mjs` | `shell.entry`, `shell.styleDirs`, `shell.assets` | `ENTRY`, `SHELL_DIR` |
| `electron-app.mjs` | `display`, `name` | `PICTURE`, `BASE_HEIGHT`, `an NES game` (:41), `nesItch` package key -> `consoleKit` |
| `itch-verify.mjs` | `createAdapter`, `display` (embed default size) | `createJsnesAdapter` (:29,98), `DEFAULT_EMBED` "3x the NES picture" (:42) -> `{ width: display.width * 3, height: display.height * 3 }` |
| `itch-images.mjs` + `itch/frame.html` | `display` | frame size hard-coded 256x240 in the HTML (`frame.html:17-26`), see below |
| `release.mjs`, `itch-listing.mjs`, `itch-zip.mjs` | `kitName` for the AI statement; `itch-zip` passes `kit` to notices | strings only |
| `version-check.mjs`, `deterministic.mjs` | `kit` only for tooling resolution / banner command name | banner regex `GENERATED by nes-itch build single` -> `GENERATED by console-kit build single` (the banner text is part of the output, not the command name; keep it constant so `parseBanner` is command-independent) |
| tools routers | `kit`, `command`, `root`, `bin` | section 2.8 |

**Itch frame (observed gap, a deviation from the carve map's "as-is").** `frame.html` fixes the picture to 256x240 with CSS sizes `384x360` (cover) and `512x480` (social) and `width="256" height="240"` on the `<img>`. A 160x144 Game Boy picture would be stretched. Change: `__frame.set({ …, frameSize: { width, height } })` sets `img.width/height` and a CSS `aspect-ratio`, and the cover/social rules become boxes (`max-width`/`max-height` the old numbers, `width:auto;height:auto`) so the picture keeps its shape; the border then follows the image. `renderImages` passes `kit.display`. For the NES pad of numbers the old sizes are reproduced exactly (384x360 is 256x240 x 1.5), which a unit test pins. Everything else in the itch images pipeline is generic.

## 5. Naming

### 5.1 The prefix

Neutral prefix: **`console-kit`** (kebab) / **`__consoleKit`** (JS reserved/global) / **`ConsoleKit`** (PascalCase) / **`CONSOLE_KIT`** (env). Working name from the design, confirmed: it is short, it names the package, it is not a console.

### 5.2 Rename table (old -> new, every file, observed by grep)

Counts are from `grep` over `tmp/nes-kit-copy/src` and are a guide, not a promise: the builder re-greps. "(T)" = also present in NES tests that move or are rewritten; the rename applies there too.

| Old | New | Files (non-test unless marked) |
|---|---|---|
| `__nesItch` (window global; reserved identifier prefix) | `__consoleKit` | `shell/app.mjs`->`boot.mjs`, `shell/testhooks.mjs`, `build/inline.mjs`, `build/itch-verify.mjs`, `build/itch-images.mjs`, `tools/dev/…-dev-router.mjs`, `tools/README.md`; (T) single-file, testhooks, inline, itch-cli unit tests; all browser specs, `lib/page.mjs`, `TESTS.md`, electron spec; fold fixture `inline/refuse/reserved/entry.mjs` |
| `__nesItchNs`, `__nesItchDefault`, `__nesItchM<n>` (generated names) | `__consoleKitNs`, `__consoleKitDefault`, `__consoleKitM<n>` | `build/inline.mjs` (derived from `RESERVED_PREFIX`); (T) inline.test |
| `nesItch` (Electron `package.json` key) | `consoleKit` | `electron/main.js` (`PKG.nesItch`), `build/electron-app.mjs`, `tools/electron/…-router.mjs:130`; (T) electron.test |
| `NesItchPlatform` / `PLATFORM_NAME` | `ConsoleKitPlatform` | `shell/platform.mjs`, `shell/app.mjs`; (T) platform.test |
| `nes-itch-config` `-texts` `-rom` `-stage` `-screen` `-start` `-about` `-overlay` `-toast` `-error` (DOM ids) | `console-kit-…` same suffix | `shell/index.template.html`, `shell/app.mjs`, `shell/screens/{start-screen,about-screen,controls-overlay}.mjs`, `build/{single-file,dev-server,itch-images,itch-verify,version-check}.mjs`, `tools/dev/…`; (T) single-file, itch-zip, dev-server, screens, itch-cli unit tests; boot/audio/layout/config/wiring/screens/itch browser specs |
| `nes-itch-about-title`, `nes-itch-overlay-title` (aria ids) | `console-kit-about-title`, `console-kit-overlay-title` | `screens/about-screen.mjs`, `screens/controls-overlay.mjs` |
| `--nes-itch-background` | `--console-kit-background` | `shell/app.mjs`, `styles/base.css`, `styles/start-screen.css`; (T) single-file.test |
| `nes-itch:<slug>:` (storage prefix) | `${storagePrefix}:<slug>:`, default `console-kit` | `shell/app.mjs`; the doc line in `runtime/storage.mjs`; (T) electron.spec |
| `<<nes-itch:css>>` `:app` `:title` | `<<console-kit:css>>` etc. | `shell/index.template.html`, `build/inline.mjs`, `build/single-file.mjs`; (T) single-file, inline tests |
| `__nes-itch/dev-boot.mjs` (dev route) | `__console-kit/dev-boot.mjs` | `build/dev-server.mjs`; (T) dev-server.test |
| `nes-itch` as the command in help/error/hint text (about 480 hits, all strings and comments) | the injected `command` (`kit`-provided at run time; in comments, the word "the CLI") | every file in `build/` and `tools/`; routers print `${command} <suite> …` |
| `nes-itch-<suite>-router.mjs` | `<suite>-router.mjs` | `tools/*` and the SUITE table |
| `nes-itch.js` | `dispatcher.mjs` | `tools/`; (T) cli, electron, rom-check, itch-cli unit tests that spawn it |
| `NESITCH_TEST`, `NESITCH_USER_DATA`, `NESITCH_GAME`, `NESITCH_ELECTRON_DIST` | `CONSOLE_KIT_TEST`, `CONSOLE_KIT_USER_DATA`, `CONSOLE_KIT_GAME`, `CONSOLE_KIT_ELECTRON_DIST` | `electron/main.js`, `tools/electron/…-router.mjs`; (T) electron.test, electron.spec |
| `NES_ITCH_ROOT`, `NES_ITCH_FILE`, `NES_ITCH_SRC`, `NES_ITCH_MOVE_ASIDE`, `NES_ITCH_MAIN_JS` | `CONSOLE_KIT_ROOT`, `CONSOLE_KIT_FILE`, `CONSOLE_KIT_SRC`, `CONSOLE_KIT_MOVE_ASIDE`, `CONSOLE_KIT_MAIN_JS` | electron router (ROOT), and the tests/browser libs: `browser/lib/env.mjs`, `playwright.config.mjs`, `dev.spec.mjs`, `TESTS.md`; move-aside, built-file-links, cleanup-guards, electron unit tests |
| `nes-harness` (tmp folder / mkdtemp prefixes, 40+ hits) | `console-kit` | `build/{electron-package,itch-zip,itch-verify,version-check}.mjs`, `tools/{itch,dev,rom,electron,vendor}/…`; many tests |
| `nes-pad` (SVG class) | `pad.className` (`console-pad` for the fixture; the NES kit keeps `nes-pad` and styles it in its theme) | `screens/controller-diagram.mjs`, `styles/theme-nes.css` (kit); (T) screens.test, screens/config browser specs |
| `REPO_URL`, `itch-io-nes-kit` (about "Built with", notices, AI statement, licence comment) | `config.harness.repoUrl` / `.name` in the page; `kit.repoUrl`, `kit.kitName`, `kit.texts.*` in the build | `shell/screens/about-screen.mjs`, `build/{notices,shell-texts,itch-listing}.mjs` |
| `jsnes` in code and messages | `kit.emulator.name`, `kit.rom.variantWord` etc. | `build/{doctor,notices,shell-texts,game-folder,itch-verify}.mjs`, `tools/rom/…`, `tools/vendor/…` |
| `NES`/`nes`/`.nes`/`iNES`/`8:7` in code and messages | `kit.name`, `kit.romExtensions`, `kit.rom.headerName`, the aspects table | see section 4 |
| `GENERATED by nes-itch build single` (output banner) | `GENERATED by console-kit build single` | `build/single-file.mjs` (`BANNER_RE`), `build/deterministic.mjs`; (T) single-file, build-check tests |
| `'NES'` start-screen fallback title (`start-screen.mjs:43`) | `config?.title \|\| 'Game'` | `screens/start-screen.mjs` |
| `<canvas width="256" height="240">` in the template | `width="1" height="1"` (`createDisplay` sets the real size before first paint) | `shell/index.template.html`. **Inferred**: no visible flash because the stage is `hidden`-free but the canvas is resized synchronously during `boot`; the browser layout spec checks it. |
| `data-theme="nes"` in the template | `data-theme=""` (boot sets it) | `shell/index.template.html` |

Kept on purpose: `harness*` identifiers (D15), `data-testid` values, `ui:v1`, the `ui-*` classes and `--ui-*` properties (theme contract), `pad-*` classes.

### 5.3 The check that replaces the DoD grep

```
grep -rniE 'nes-itch|nesitch|jsnes|nes-harness' src/ package.json
grep -rnE '\biNES\b|\bNES\b|\.nes\b' src/
```

Both must print nothing except the files `findings/carve-ledger.md` lists as deliberate (a test that asserts the old names are gone, and the NES pad fixture used for the byte-for-byte diagram test if the test-writer keeps one; that fixture should live in `src/tests/fixtures/nes-pad.mjs` and is the one place `NES` may appear). `-i` on `iNES` is wrong because it matches "lines" (observed by reasoning; confirm with `grep -rnic ines src | head`). The verifier should run these two commands.

## 6. Order of work for the builder (each step leaves `npm test` runnable)

A rename helper is allowed as a throwaway under `tmp/builder-r1/` (not shipped): it applies the section 5.2 token table to a copied file. Apply it at copy time, then edit by hand for the seams. Do not copy-then-rename in two passes; do it once per file.

Gate for every step: `npm test` (all unit tests present at that step) is green; the step's new tests are named in the step. Record each carved row in `findings/carve-ledger.md` as you go (one line per carve-map row: `done` / `deviated: <why, pointer to deviations.md>`).

- **S0 Scaffold.** `package.json` (2.10), `LICENSE` (copy the NES `LICENSE`, Apache-2.0 text), `NOTICE` (rewrite: names `@codercowboy/console-kit`, 2026, Jason Baker, mentions no emulator), `src/index.mjs` stub, `src/tests/unit/` empty, `npm install` for the three dev dependencies. Check `npx --no-install jbc doc conventions/project-structure/code-design.md` still prints after the `"type"` change. Gate: `node --test src/tests/unit/` runs and finds zero tests.
- **S1 Leaf modules and their tests, unchanged but for the rename.** `emulator/adapter.mjs` (+ a new `adapter.test.mjs` lifted from the `validateAdapter` part of `emulator.test.mjs`), `shell/runtime/{audio,input,loop,fullscreen,storage}.mjs`, `shell/platform.mjs`, `shell/testhooks.mjs`, `shell/screens/{markup,dialog}.mjs`, `build/{png,image,move-aside}.mjs` and their unit tests (`audio, input, loop, fullscreen, storage, platform, testhooks, png, move-aside`). `testhooks.test` uses a tiny in-file fake adapter, not the jsnes one. `move-aside.mjs` loses its default root (3.1). Gate: those tests green.
- **S2 Kit contract and the fixture console data.** `src/kit/{define-kit,load-kit,sdk-paths,kit-require,verify-kit}.mjs`, `src/build/layout.mjs`. The fixture console (section 7) as far as the data side: `console.mjs`, `build/schema.mjs`, `build/rom.mjs`, the adapter, `kit.mjs`, the theme file, `LICENSE`, `NOTICE`, the vendor stand-in. New unit tests: `define-kit.test.mjs` (every KitError path, `SDK_REQUIRED_KEYS`), `load-kit.test.mjs` (env discovery, `CONSOLE_KIT_ROOT` override), `fixture-adapter.test.mjs` (deterministic frames, audio, buttons, async factory variant), `verify-kit.test.mjs`. Gate: green, and `verifyKit(fixtureKit)` returns `[]`.
- **S3 Pure build engines on the kit.** `config.mjs` (+walk, guide), `names.mjs`, `game-folder.mjs`, with their tests ported to the fixture (`config, config-cli [CLI part waits for S6], game-folder, names, display`). `display.mjs` gets the aspects table here (with `display.test.mjs`). Fixture config folders (`good`, `bad-*`, `dup-keys`, ...) land with `.fix` ROMs. Gate: green.
- **S4 The page: boot, screens, template, CSS, inliner, single file, dev server (seams 3a, 3b, 3d).** In this order: `inliner` (2.6) + `inline.test` and the fold fixtures; `screens/*` with the pad (2.4) + `screens.test`; `shell/boot.mjs`; template and CSS (2.5); `single-file.mjs` + `single-file.test`; `shell-texts.mjs`, `notices.mjs` + their tests; `dev-server.mjs` + `dev-server.test`; `shell-boundary.test` rewritten. Gate: a unit test builds the fixture single file in memory and asserts the data-block ids, the banner, determinism (two builds, same sha256), and no `console-kit-asset` blocks when `shell.assets` is empty.
- **S5 Doctor, rom-check, icon, itch, release, version-check, deterministic, build-all.** `doctor.mjs` (checks read `ctx.kit`), `rom-check.mjs`, `icon.mjs`, `itch-{zip,listing,scenes,images,verify}.mjs`, `release.mjs`, `version-check.mjs`, `deterministic.mjs`, `build-all.mjs` with tests (`doctor, rom-check generic part, icon, itch-zip, itch-game-listing, release, build-all, build-check, built-file-links`). `importFromKit` (3.4) goes in with the first caller. Gate: green.
- **S6 Dispatcher, routers, vendor (seam 3c).** `tools/dispatcher.mjs`, `tools/lib/router-kit.mjs`, the nine routers, `tools/README.md`, the fixture's `bin/fixture-itch`. `cli.test`, `config-cli.test`, `itch-cli.test`, `vendor.test` (generic, fake package). Gate: the fixture bin prints help under its own name (`fixture-itch --help` starts with `fixture-itch`) and `fixture-itch config get title --game <fixture example>` returns a value (the DoD's "dispatches a real verb").
- **S7 Electron shell and packaging.** `electron/{main.js,window-state.js,electron-builder.config.js}`, `electron-app.mjs`, `electron-package.mjs`, the electron router with `electron.test`. Gate: green (this unit suite stubs electron-builder, observed in the NES tests via fake `node_modules`).
- **S8 itch frame generalisation (section 4, "Itch frame").** `frame.html`, `itch-images.mjs`, pin the 256x240 sizes in a unit test. Gate: green.
- **S9 Package gate.** Create a scratch project under `os.tmpdir()` that depends on this repo by `file:` path (a tiny `package.json`, `npm install --offline` not needed: just `ln -s` the repo into `node_modules/@codercowboy/console-kit`), and from it import the four DoD things through `exports`: `@codercowboy/console-kit/shell/boot.mjs` (the `boot` function), `@codercowboy/console-kit/emulator/adapter.mjs` (`validateAdapter`), `@codercowboy/console-kit/build/single-file.mjs` (the build library) and `@codercowboy/console-kit/tools/dispatcher.mjs` (`createDispatcher`). This becomes `src/tests/unit/package-exports.test.mjs` (the test-writer finishes it; the builder lands the first version here). Gate: green; `grep` check 5.3 clean.
- **S10 Handoff to the test-writer.** At this point all unit tests that travel with code are green and the ledgers are current. The builder writes its section of `findings/HANDOFF.md`: what remains for the browser and Electron suites.
- **S11 Assets (2.7).** Last, so a time overrun costs only this. `kit-assets.mjs`/`assets.mjs`, single-file and dev-server wiring, the fixture's asset pair, 6 tests.

Builder size estimate (inferred): S1-S3 about 1 hour, S4 about 1 hour (the inliner and boot are the careful parts), S5-S8 about 1 hour, S9-S11 about 30 minutes. It is tight against 3 hours; the plan puts the cuttable work last (S8, S11).

### Where the builder will want to stop and ask, and the answer

- "The test builds a `ctx` by hand and has no `kit`." Add `kit: fixtureKit` to the hand-built ctx; do not make `ctx.kit` optional.
- "A function used `root` for both SDK and kit files." Split per the 3.1 table; if a table row is missing, SDK-owned = anything that ships in this package.
- "Should `config.harness` carry the SDK version?" Add `harness: { version, name: kit.kitName, repoUrl: kit.repoUrl }` only; the SDK version is not shown anywhere (the NES banner only names the kit's version). Record in deviations if you disagree.
- "`NES/build/doctor.mjs` mentions 'the example's splash fades in at frame 160' in a comment." That is NES-game trivia; the fixture ROM's boot is simple, change the comment.
- "A message needs the console's name." `kit.name`. A message needs the extension: `kit.romExtensions.join(' or ')`.

## 7. The fixture console

Lives at `src/tests/fixtures/console/`, a complete tiny kit-shaped project that the tests copy (a few KB) into a scratch dir under `os.tmpdir()` when they need to build or write output (`dist/`, `tmp/`), so the repo never accumulates artifacts. Every dimension differs from the NES so a stray NES assumption shows up as a test failure, not a silent pass:

| Fact | NES (what the SDK was hard-wired for) | Fixture Pocket |
|---|---|---|
| Picture | 256x240 | 96x64 (3:2) |
| Frame rate | 60.0988 | 50 |
| Pixel aspect | 8:7 | 1:1 |
| Aspect table | `{'8:7': null, '4:3': 4/3}` | `{ '3:2': null, '16:9': 16/9 }`, default `'3:2'` |
| Buttons | 8 incl. Select | 7: `up down left right a b start` (no Select) |
| ROM extension | `.nes` | `.fix` |
| "Mappers" | numbers from jsnes | `[1, 2, 3]` ("cart type"; `variantWord: 'cart type'`) |
| Header | iNES, 16 bytes | `FIXT` magic, 8 bytes |
| Theme | `nes` | `fixture` (different `--ui-*` values, no `@font-face`) |
| Sample rate / audio | jsnes, DC offset | 48000 Hz centred square, no DC |
| Players | 2 | 1 (`keymap.player2` null) |

Files (all kit-owned, all under `fixtures/console/`):

```
package.json            { "name": "itch-io-fixture-kit", "version": "0.0.1", "type": "module", "engines": {"node":">=20.11"} }  no dependencies
LICENSE  NOTICE         short fixture texts, no "--" runs (the HTML comment rule)
bin/fixture-itch        the 2.8 bin, command 'fixture-itch'
src/kit.mjs             the manifest (plain object; no import of the SDK, so it loads from any copy)
src/console.mjs         DISPLAY, PAD, THEME_DEFAULT: browser-safe data
src/build/schema.mjs    the NES schema's key set with the value-level edits (.fix, '3:2'/'16:9', theme 'fixture', volume 1, 'fix…game')
src/build/rom.mjs       readHeader, RomError, formatSize, supportedVariants, variantOf, variantName, variantWord, headerName, describeHeader
src/emulator/fixture-adapter.mjs   createAdapter({ assets } = {}), a deterministic fake core (below)
src/shell/entry.mjs     the 2.2 entry (imports the SDK by package name)
src/shell/styles/theme-fixture.css
src/vendor/fakecore/LICENSE, VERSION   a stand-in "emulator" licence + version, so notices/doctor/vendor paths run
example/                build-config.json, game.fix, icon.svg, about.md, privacy-policy.txt, README.md, itch-listing.md
make-rom.mjs            a re-runnable generator for every ROM the tests use (committed output, small)
```

The fake core (observed need: the doctor boots 120-240 frames and needs the picture to change; the browser specs need a start-screen-independent "game" that reacts to input and makes sound; the NES specs lean on "Start changes the picture"):

- ROM format: `FIXT` (4 bytes), cart type (1 byte, valid 1 to 3; 9 is "unsupported"), flags (1 byte: bit 0 = throws on frame 5, bit 1 = flat black forever), seed (1 byte), then at least 1 byte of payload. `readHeader` throws `RomError` for a wrong magic, under 8 bytes, or an empty payload.
- Deterministic state: `frame` counter, `scene` ('title' until `start` is pressed, then 'play'), `x`, `y` (moved by d-pad each frame while held), `tone` (toggled by `a`). `pixels()` is a pure function of `(seed, scene, frame, x, y, tone)`: the title is horizontal stripes shifting every 4 frames (never one colour), play is a 6x6 square at `(x, y)` over a checker. `audioSamples()` returns `round(48000 / 50)` samples per `frame()` of a +-0.25 square wave at 440 Hz (880 Hz when `tone`), centred (no DC), `sampleRate` 48000, with the same ring-buffer cap behaviour as the contract. `button(player, name, down)` validates player 1 only and the 7 names (throws `RangeError` like the contract).
- `createAdapter` has an async variant: `createAdapter({ assets, delayMs })` returns a promise when `delayMs` is given. The kit manifest's `createAdapter` is sync; the async path is exercised by `boot` tests and one browser spec using a second entry (`entry-async.mjs`) built into a variant file.
- Fixture folders: `example/` is the passing game. The config fixtures (`good`, `no-rom`, `two-roms`, `bad-header`, `bad-mapper`, `dup-keys`, `big-icon`, `placeholder-text`, `reserved-name`) are lifted from the NES ones with `.nes` -> `.fix`; the ROM bytes come from `make-rom.mjs` (header-only valid files, as the NES fixtures are 0-byte placeholders where the test only needs a name).

Why a fake core rather than a stripped real one: the SDK must not depend on an emulator (DoD), and a stripped real core would drag the licence question into this repo.

**Honest limit (state in `docs/testing.md`):** the fixture proves the SDK has no NES assumption on the axes in the table. It does not prove the SDK handles a real Game Boy (a wasm core, a different audio rate, a 160x144 picture). Those are phase 05's risks; this plan lists the ones it can see in section 9.

## 8. Tests: the split

### 8.1 Scripts

```
"test":            "node --test src/tests/unit/"
"test:unit":       "node --test src/tests/unit/"
"pretest:browser": "node src/tests/browser/lib/build-fixture.mjs && node src/tests/browser/lib/check-chromium.mjs"
"test:browser":    "playwright test --config src/tests/browser/playwright.config.mjs"
"pretest:electron":"node src/tests/electron/lib/build-fixture-zips.mjs"
"test:electron":   "playwright test --config src/tests/electron/playwright.config.mjs"
```

There is no `pretest: build check` (the NES one checks committed `dist/`; this repo commits none). `build-fixture.mjs` copies the fixture kit to `os.tmpdir()/console-kit/fixture-kit/`, builds its single file with the fixture bin (`fixture-itch build single`), and writes it to `os.tmpdir()/console-kit/fixture-kit/dist/single-file/<slug>.html`; `lib/env.mjs` reads that fixed path unless `CONSOLE_KIT_FILE` is set. Deterministic path, no shared state between processes (observed constraint: npm `pre` scripts cannot pass env). The suites never build themselves (test-design T15). `build-fixture-zips.mjs` runs `fixture-itch electron build --os <host>` inside that copy (the Electron suite needs the zips; they stay in `os.tmpdir()`, never committed). `test:electron` reads them through `CONSOLE_KIT_ELECTRON_DIST`.

Disk: observed `df -g /` free 14 GB (not the 3 GB floor). Electron's unpacked app is the big item; keep one run folder and let the OS clear it.

### 8.2 Unit tests (observed counts and signals from imports; the builder confirms by reading the file before classifying)

| NES test file | Home | Notes |
|---|---|---|
| audio, display, fullscreen, input, loop, move-aside, platform, png, storage | SDK, as is | display gains aspects cases; none use jsnes except audio (3 mentions: comments/fake data, check) |
| names | SDK, bound to the fixture schema | |
| config, config-cli, game-folder, schema-engine parts | SDK on the fixture | `.nes` -> `.fix` |
| schema.test | **kit** (NES) | the schema's own key list/default validity; the SDK gets `define-kit.test` + `SDK_REQUIRED_KEYS` instead |
| rom.test | **kit** | iNES header |
| emulator.test | **split**: `validateAdapter` + constants shape cases -> SDK `adapter.test.mjs`; the jsnes and mapper cases -> kit | |
| apu-probe | **kit** | jsnes + the probe ROM |
| rom-check.test | **split**: `parsePresses`, `defaultFrames`, `countColours`, `runRomCheck` on fake adapters -> SDK; the jsnes gate schedule (`GATE_SCHEDULE`, `example/squares.nes`, `m30.nes`, `jam.nes`) -> kit | |
| inline.test | SDK, minus the `jsnes-boot` fixture case (that stays with the kit); plus the cross-package cases | new: the 2.6 rules 1-7 |
| single-file, notices, dev-server, doctor, itch-zip, itch-game-listing, itch-cli, icon, release, build-all, build-check, built-file-links, cleanup-guards, cli, electron | SDK on the fixture | the fixture folder replaces `example/`; "one-hundred-squares" slugs become the fixture slug; the 22 `sq` mentions in electron.test and 25 in release.test are the slug and scene names, rewritten against `SCENES` for the fixture (itch-scenes' per-slug table is game data: see Risk R7) |
| testhooks, screens, shell-boundary | SDK | fake adapter; screens.test uses fixture pad |
| vendor | **split**: generic engine tests with a fake package -> SDK; the jsnes tree tests -> kit | |
| (new) define-kit, load-kit, verify-kit, fixture-adapter, package-exports, boot (with a fake document), assets, fold-across-package, controller-diagram-nes-pad | SDK | the seam tests |

Baseline to compare to (observed from `../01-nes-copy-baseline` per the epic plan): 505 unit (504 pass, 1 skip), 37 browser, 9 Electron. The SDK count will differ; the ledger must account for every NES test file so no test is silently lost. `findings/test-ledger.md` format: one line per NES test file, `file | home (SDK/kit/dropped) | what changed | any assertion weakened (none, or why)`.

### 8.3 Browser suite (10 spec files + lib), SDK on the fixture build

Carried over: `audio, boot, config, dev, itch, keyboard, layout, runtime, screens, wiring` (observed: 10 spec files plus `lib/`; the epic baseline says 37 tests). They assume the NES example's behaviour (`TITLE_FRAME = 500`, "Start changes the picture", squares-specific scenes). The fixture game is built so those behaviours exist: the title is stable and non-flat from frame 1, `start` switches to play, `a`/d-pad change the picture hash. Changes: `ROOT/FILE/SLUG` env names (5.2), `lib/variants.mjs` builds from the fixture example through `buildSingleFile({ root: scratchKitCopy, gameDir, kit })`, layout specs recompute their expected pixel sizes from `DISPLAY` (96x64: integer scale tops at the window height) instead of 256x240. One new spec, `boot-async.spec.mjs`, boots the async-adapter variant and checks `window.__consoleKit` appears, the start screen shows, frames advance.

### 8.4 Electron suite (9 tests)

`electron.spec.mjs` reads zips of the game folder the build uses (`game/` else `example/`). Against the fixture: it reads the scratch kit copy's zips via `CONSOLE_KIT_GAME`/`CONSOLE_KIT_ELECTRON_DIST`. If Electron cannot run here the test-writer records the exact reason (the NES baseline ran 9 green on this VM; the `links` test is flaky because animation frames are throttled, rerun once before treating as real).

## 9. Risk map

Ordered by how badly they would hurt.

**R1. The kit object is the one seam everything rests on, and I have not built it.** Observed: every engine imports `schema`/`rom`/`jsnes`/`nes` statically; there are ~15 call chains. A mistake in the threading (a missed `kit` argument) shows up as a runtime `undefined`, not a type error. Mitigation: S2 makes `defineKit`/`verifyKit` and the fixture before any engine moves, so every later step tests against a real kit; the two patterns in section 4 are the only two allowed. The grep in 5.3 catches stragglers.

**R2. The 4:3-and-8:7 vocabulary reaches into the Electron window, the display, the schema prose, the doctor.** Observed in four places (display.mjs, electron-app.mjs, schema, tests). I made it a table (2.3). Residual risk: a fifth place I did not grep (itch listing prose "256x240"?). Check: `grep -rn "256\|240" src/build src/shell src/itch src/electron` after S8.

**R3. The inliner cannot fold what a real GB core will want to be.** `inline.mjs` refuses dynamic `import()`, `import.meta`, `export let`, cycles, import attributes, `<!--`; top-level `await` is unverified. Emscripten and wasm-bindgen glue usually trips several. This is not an SDK-phase failure but it is the single most likely thing to stall phase 05. Mitigation: S11 (script and binary assets) lets a kit embed the glue as a classic script and the wasm as bytes without folding it. Settling check, which the test-writer can do in an hour at the end and which would de-risk phase 05: fold a small hand-written ES module that uses `export const x = await …` at top level and see the error.

**R4. Phase 03 (NES copy consuming the SDK) is where drift will show up, and the SDK phase creates the drift on purpose.** Intentional changes the NES copy will see: the neutral rename (accepted by the epic), `@font-face` moving out of the theme (D9), the pad class and the aspects table, the config `harness.name/repoUrl` additions, `GENERATED by console-kit build single`, the itch frame generalisation, `description` text in the Electron package. Each is small; list them in `deviations.md` so phase 03 can pre-explain the diffs. The one with player-visible effect is the storage prefix: D14 gives the NES kit a way to keep `nes-itch`.

**R5. `file:` dependency and symlink behaviour in phases 03/05.** Observed: `import.meta.dirname` follows the symlink (good); the inliner never walks `node_modules` (good). Not covered: npm may *copy* a `file:` dependency instead of linking (npm 7+ links; **unverified** for the npm in this VM: check `npm --version` and the result in S9). A copy still works (SDK_ROOT is wherever the copy is); but the copy would pick up this repo's `package.json` `devDependencies` file-links and, with `files`, would drop `src/tests` only if listed. Settled by the S9 scratch project, which installs by `npm install file:` into `os.tmpdir()` rather than hand-linking when the registry is reachable.

**R6. Two copies of Playwright / Electron / electron-builder.** Observed risk in 3.4; mitigated by `importFromKit`; the fallback path hides a misconfiguration (the kit works against the SDK's copy). The doctor should print which copy it used. Add it to the `playwright-chromium` ok line.

**R7. Game-specific data inside "SDK" files.** `itch-scenes.mjs` carries `'one-hundred-squares'` scene steps (observed). That is game data, not SDK. Decision: the per-slug `SCENES` table moves out: `sceneFor(slug, { scenes = {} })`, and `kit.itch.scenes` (optional) supplies the table; the SDK default (press Start, then 300 and 1200 frames) stays. The NES kit's phase 03 supplies the squares scenes. Add `itch: { scenes }` to the manifest shape as an optional field. The test-writer rewrites `release.test` / `itch-game-listing.test` slug mentions accordingly. Open question Q4 if Jason would rather keep the squares scenes in the SDK.

**R8. Test-count churn hides lost coverage.** Mitigation: the test ledger, one line per NES test file, every assertion weakened named. Observed: the 12 largest unit test files (doctor 768, electron 518, single-file 400, cli 343, emulator 339, inline 291, rom-check 265, audio 257, config-cli 249, itch-cli 247, release 204) are where an assertion could silently change meaning when `.nes`/`jsnes` strings are parameterised. The builder keeps the exact assertions and changes only the fixture inputs; where an expected string contained "jsnes", the new string comes from the fixture's `emulator.name`.

**R9. The doctor's boot and mapper checks assume the adapter is cheap and sync to create.** `bootRom` calls `(ctx.createAdapter ?? createJsnesAdapter)()` synchronously (observed `:141`). With D5 (async adapters) the doctor, `rom check`, `itch-verify` must `await`. That makes `runDoctor` async or `bootRom` memoise a promise; the doctor's `checks` have a sync `run(ctx)` contract (observed, with `bootMemo` as a WeakMap). Decision: keep `run(ctx)` sync and pre-compute the boot in `gatherContext`'s async twin: `gatherContext` becomes `async`, awaits `kit.createAdapter()` once and the load, and stores `ctx.boot = { frames, threw, varied }` computed eagerly **only when** a ROM and a supported variant exist. The checks then read `ctx.boot`. Tests that hand-build a `ctx` supply `boot` directly (simpler than today's fake adapters). **Inferred**: this is the smallest change; the alternative (async checks) touches 20 checks. Flag to the builder: this is the one place the async decision costs real work (about 40 lines, 8 test edits).

**R10. `build all` and the routers re-invoke the CLI.** Observed: build-router spawns the dispatcher by path `ROOT/src/tools/nes-itch.js` (`:69, 227, 239`), itch-router at `:148`, electron-router at `:111`. New: `CONSOLE_KIT_BIN`. If the env is missing (a router run directly) the failure must be a clear message, not `ENOENT` (2.8).

**R11. The browser suite's coupling to the NES example is the largest rewrite.** About 1,600 lines of browser specs (observed line counts) depend on `squares` semantics. The fixture ROM is designed to supply the same hooks (2.7/7). Budget: the test-writer's 2 hours is enough only if the fixture game exists on day one, so the builder's S2 must land the fake core with the title/play behaviour, not as a stub.

**R12. Dev server rewriting `@codercowboy/console-kit/...` on the fly (3.1)** is new machinery and is only needed for `dev serve`. If it proves fiddly, the fallback is for `dev serve` to serve a *folded* page (rebuild on each request) and lose the unbundled-edit property for the SDK part. Record the fallback in `deviations.md` rather than spending the budget.

**R13. `jbc` / tpm tooling after `"type": "module"`.** Unverified (section 2.10). One command in S0 checks it.

**R14. Licence paperwork.** `LICENSE` copied from the NES kit is Apache-2.0 text (observed present; the NES `NOTICE` references the NES kit and jsnes, so it must be rewritten, not copied). The Press Start 2P OFL font and its `OFL.txt`/`SOURCE.md` travel with the SDK (design: SDK-owned, shared). The SDK's NOTICE must credit the font. The builder reads `tmp/nes-kit-copy/NOTICE` and `src/assets/fonts/SOURCE.md` and writes accordingly.

## 10. Open questions (human decisions, not blockers)

- **Q1.** Ratify the corrected grep (5.3).
- **Q2.** `harness*` vocabulary stays (D15). Say if you want `kit*` for the public API names while the names are still free (it is a mechanical sed at S3, free now, painful after phase 03).
- **Q3.** Should kits be able to run the SDK's browser/electron specs against their own example ROM (a shared conformance suite)? The design's section 5 says a kit is done when "the SDK's shared test suite passes against its example ROM". The specs I plan assume fixture-game behaviour, so that sentence is not delivered by this phase. Proposal: this phase makes the Playwright configs env-driven (`CONSOLE_KIT_ROOT/FILE`), exported through `./tests/*`; a conformance subset (boots, start key, frames advance, hotkeys, no overflow) is a follow-up after phase 03. Ask if you want it in this phase.
- **Q4.** itch scenes (R7): per-kit data (my proposal) or keep squares in the SDK.
- **Q5.** SDK version in the page's About screen ("Kit version X" shows the kit's; show "SDK vY" too?) Not planned.
- **Q6.** `description` in the Electron `package.json` (`<title>, a <name> game`): "a NES game" vs "an NES game". Cosmetic; builder picks.

## 11. Role handoffs

- **Builder:** S0-S11 above; `findings/carve-ledger.md` (every carve-map row, plus the extra rows this plan adds: `display.mjs` aspects, `layout.mjs`, `kit/*`, `frame.html`, `itch-scenes.mjs`, `font.css`), `findings/deviations.md` (start with the list in R4 and R7, R9, R12).
- **Test-writer:** the seam tests (named in the DoD and S2/S4/S6/S9), the browser and Electron suites on the fixture build, `findings/test-ledger.md`. Also the NES-pad byte-for-byte diagram test (2.4) and the theme-completeness test (2.5).
- **Documentarian:** `README.md` (what it is, Apache-2.0, how a kit consumes it), `CLAUDE.md`, `docs/kit-contract.md` (derive from section 2 here; every shape exact; list the config keys of 2.1.1 and the theme contract of 2.5), `docs/source-layout.md` (section 1), `docs/technical.md`, `docs/testing.md`. Every command in the docs must be run. Read `npx --no-install jbc doc conventions/project-structure/documentation-standards/README.md` first.
- **Verifier:** walks the DoD with the corrected grep (5.3); additionally runs the S9 scratch project from a clean `os.tmpdir()` folder.
