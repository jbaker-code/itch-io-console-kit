# Kit inventory: what is left in `tmp/nes-kit-copy` and why it is the kit's

Written 2026-12-02 by the builder, from `find` over the copy after the rewire (everything except `node_modules/`, `dist/`, `tmp/`, the vendored jsnes tree's file list and `docs/evidence/`). Paths are relative to `tmp/nes-kit-copy/`. "Kit-owned" means the SDK contract (`docs/kit-contract.md` at the project root) names it as something a kit supplies, or it is the kit's own game, docs or licence.

## Source (`src/`, 8 files + the vendored tree)

| File | Why it is kit-owned |
| --- | --- |
| `src/kit.mjs` | The manifest (contract section 1): id, names, `.nes`, schema, rom module, display, theme default, pad, `createAdapter`, emulator record, licence wording, shell entry and style dir, `romCheck`, `itch.scenes`, `vendor`. New in this phase. Plain object, imports nothing from the SDK. |
| `src/console.mjs` | The NES facts the manifest (Node) and the page entry (browser) share: `DISPLAY` (256 x 240, aspects `8:7` and `4:3`), `PAD` (the controller drawing, class `nes-pad`), `THEME_DEFAULT`. Contract sections 4 and 5. New in this phase; the pad data came from the SDK's `fixtures/nes-pad.mjs` golden. |
| `src/shell/entry.mjs` | The inliner entry (contract section 9): the SDK's `boot()` called with the jsnes adapter, the NES aspects and pad, `defaultTheme`, and `storagePrefix: 'nes-itch'`. Replaces the old `app.mjs`. |
| `src/shell/styles/theme-nes.css` | The theme (contract section 9). Edited: the `@font-face` block is gone, the SDK's `font.css` declares the face. |
| `src/build/schema.mjs` | The config schema (contract section 2, tier B: stays in the kit on purpose). Unchanged: it already had all 35 keys the SDK reads by name and all 13 required exports. |
| `src/build/rom.mjs` | The iNES / NES 2.0 header reader (contract section 3). Edited: added `supportedVariants`, `variantOf`, `variantName`, `variantWord = 'mapper'`, `headerName = 'iNES'`, `describeHeader` and `infoRows` (the doctor and `rom info` text they print is the old text, word for word). |
| `src/emulator/nes.mjs` | NES console facts (screen, fps, buttons, mapper names, `supportedMappers()` read from the vendored tree). Unchanged, byte-identical to the baseline. |
| `src/emulator/jsnes-adapter.mjs` | The jsnes implementation of the SDK's adapter interface (contract section 6). Unchanged. |
| `src/vendor/jsnes/` (39 files) | The pinned emulator with its `LICENSE` and `VERSION` (contract sections 7 and 11). Unchanged; the folded modules are byte-identical to the baseline's (`output-diff.md`). |

## Top level, example and game

| Path | Why |
| --- | --- |
| `bin/nes-itch` | The CLI (contract section 13): three lines around `createDispatcher`. Replaces a bash shim and `src/tools/nes-itch.js`. |
| `package.json`, `package-lock.json` | The kit's own; `@codercowboy/console-kit` is a `file:../..` dependency, `bin` points at `bin/nes-itch`, scripts call `node bin/nes-itch`. |
| `example/` (8 files) | The example game folder the tests build and the SDK falls back to (contract overview). |
| `game/README.md`, `game/.gitkeep` | The user's folder and its notes. `README.md`'s reserved-names sentence gained `NOTICE.console-kit.txt` (a test caught that). |
| `LICENSE`, `NOTICE` | The kit's own, read into every zip and the about screen. |
| `README.md`, `CLAUDE.md`, `.gitignore`, `backup.sh` | The kit's docs and housekeeping. README and CLAUDE.md updated to say what moved. |
| `docs/` | The kit's own docs (prd, emulators, licensing, publishing, technical, delivery plan, alternatives, `config-guide.md` generated from its schema, `source-layout.md` rewritten to the new tree, `evidence/`). `licensing.md` and `publishing.md` got the SDK's licence row and `NOTICE.console-kit.txt`. |

## Tests (`src/tests/`)

| Path | Why it stays |
| --- | --- |
| `unit/` (10 files, 105 tests) | `apu-probe`, `emulator` (jsnes adapter and `nes.mjs`), `rom`, `schema`, `rom-check` (the NES schedule against the gate screens, mapper 30, `skipColumns: 8`), `vendor` (the vendor spec run against real jsnes), `game-folder` (README table and `.gitignore`), `config-cli` (`config docs` and the NES `rom info` rows), `cli` (the kit's nine suites, the shim, npm scripts against `docs/source-layout.md`), plus two new files: `kit` (manifest, verifyKit, storage prefix, exports-map-only imports, no SDK file copied back, theme) and `kit-build` (example config, real jsnes fold = native, jam ROM). |
| `browser/` (10 specs, 37 tests, `lib/`, `TESTS.md`) | Playwright over the built NES example: the jsnes probe ROM audio, two pads, the 8:7 and 4:3 shapes, this kit's licence list and repo link, the `nes-itch:` storage key. Names moved to the SDK's neutral ones. |
| `electron/` (1 spec, 9 tests) | The desktop app for real, run against this kit's built zips. The SDK's own spec (fixture console) is the base of this file. |
| `fixtures/` (`good`, `bad-header`, `no-rom`, `reserved-name`, `roms/apu-probe.nes`, `jsnes-boot/entry.mjs`) | The NES ROMs and game folders the kept tests read. |
| `lib/png-decode.mjs` | A tiny reference PNG decoder the rom-check test reads the frames back with. |

## What went (moved to `tmp/safe-to-delete/nes-kit-copy-removed/`, 173 files)

| Moved | Replaced by |
| --- | --- |
| `src/shell/` except the theme: `app.mjs`, `index.template.html`, `platform.mjs`, `testhooks.mjs`, `runtime/` (6), `screens/` (6), `styles/` (base, about, overlay, start-screen) | the SDK's `src/shell/` (`boot.mjs` replaces `app.mjs`) |
| `src/build/` except `schema.mjs`, `rom.mjs`: the 26 engine files | the SDK's `src/build/` |
| `src/tools/` (the dispatcher, nine routers, ledger) | the SDK's `createDispatcher` and routers |
| `src/electron/`, `src/itch/`, `src/assets/` (font, cartridge icon) | the SDK's copies |
| `src/emulator/adapter.mjs` | the SDK's `emulator/adapter.mjs` |
| `bin/nes-itch` (bash shim) | the node `bin/nes-itch` |
| 29 unit test files and 7 fixture folders (`bad-mapper`, `big-icon`, `dup-keys`, `inline`, `placeholder-text`, `png`, `two-roms`) | the SDK suite (see `test-reconciliation.md`) |

Nothing was deleted: the moved files are in `tmp/safe-to-delete/nes-kit-copy-removed/` in the same relative layout. The baseline copy of the unit tests is also kept in `os.tmpdir()/nes-baseline-copy` for the reconciliation run.
