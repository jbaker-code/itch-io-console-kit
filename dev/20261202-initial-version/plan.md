# PRD: itch-io-console-kit — the shared core the per-console build kits depend on

This is the **initial-version build plan**. Its companion is the research folder [`../20261202-initial-research/`](../20261202-initial-research/): [notes.md](../20261202-initial-research/notes.md) (how the NES kit is built and where the seams are) and [carve-map.md](../20261202-initial-research/carve-map.md) (the file-by-file extraction). Source material: the NES kit at `../../../itch-io-nes-kit`, whose [docs/prd.md](../../../itch-io-nes-kit/docs/prd.md) and [docs/source-layout.md](../../../itch-io-nes-kit/docs/source-layout.md) this plan carves from. Conventions applied (read before building anything here, in a later session): Jason's `build-and-ship` docs (`npx --no-install jbc doc conventions/build-and-ship/README.md`), `project-structure/code-design.md`, `project-structure/sync-protocol.md`.

**Last updated:** 2026-12-02. **State:** design. Nothing is built yet; this document and the carve map describe the intended shape. When code exists and a doc disagrees, fix the doc in the same change.

## 1. What this is and why it exists

The NES kit was built as the first of a family. Its own PRD says so in as many words: "the same steps, with a different emulator adapter, produce the Game Boy one, the Game Gear one, and so on," and it left an open question (prd.md line 148) about promoting the generic parts into a shared convention "after the second console repo proves the recipe." This repo is the answer to that question, one step further than a convention: the roughly five-sixths of the NES kit that knows nothing about the NES becomes one npm package, and each per-console kit depends on it and supplies only the parts that are specific to its console.

The goal is that a new console kit is a small repo: an emulator vendored in, an adapter that implements the one interface the SDK already defines, a theme, a controller diagram, a console-facts module, an example ROM, and the licence paperwork. Everything else, the shell UI, the single-file build, the itch kit, the Electron apps, the doctor, the config walk, the CLI shape, comes from this package.

Decisions locked with Jason at the start of this effort:

- **The kits consume the SDK as a real npm dependency and inline its modules out of `node_modules`.** No per-kit copy of the shell. The single-file inliner is generalised to fold modules across the package boundary (section 3b). This is the mechanism Jason asked for.
- **Scope is Game Boy (DMG and Color) and Game Gear.** The Nintendo DS is dropped. DS breaks the model the other three share, dual screens against a single-canvas shell, touch input, ROMs far larger than itch's 200 MB per-file and 500 MB extracted limits allow a base64 inline to carry, and a heavy GPL WASM core. Keeping DS out is what lets the single-canvas, inlined-ROM design stand unchanged.

## 2. Who owns what

| Concern | SDK (this package) | A per-console kit |
| --- | --- | --- |
| The adapter **interface** + `validateAdapter()` | ✅ owns | depends on it |
| The adapter **implementation** (`createJsnesAdapter` and its kin) | — | ✅ owns, vendored emulator behind it |
| The vendored emulator + its LICENSE/VERSION | — | ✅ owns (sets the licence tier) |
| Console facts (resolution, aspect, fps, buttons, ROM-variant list) | — | ✅ owns (`nes.mjs` and its kin), surfaced through the adapter |
| ROM header parsing (iNES, GB header, GG header) | the headless-boot framework calls it | ✅ owns the header module (`rom.mjs`) |
| The config schema (`schema.mjs`): the kit's config keys, defaults and validators | the config/doctor engines consume it | ✅ owns (tier B, kept per-kit) |
| The shell: `runtime/*`, `screens/*`, base/overlay/start/about CSS, `platform`, `testhooks`, the boot wiring | ✅ owns | — |
| The per-console **theme** CSS and **controller-diagram geometry** | the diagram shell, the theme contract | ✅ owns the theme file and the pad layout |
| The build library (`src/build/*`): config engine, inliner, single-file, names, notices, doctor engine, png/image, deterministic, move-aside, build-all, release, dev-server, game-folder, shell-texts, icon, itch-*, electron-* | ✅ owns, consumes a kit-provided schema + rom module | `schema.mjs` + `rom.mjs` are kit-owned (tier B) |
| The CLI dispatcher and suite routers | ✅ owns (as a factory) | a thin `bin/` that names its own command |
| The Electron shell (`main.js`, `window-state.js`, builder config) | ✅ owns | — |
| The itch frame and listing template | ✅ owns | fills the template per game |
| The Press Start 2P font | ✅ owns (shared) | — |
| The fallback icon | a generic default | ✅ may override |
| The example ROM and game folder | — | ✅ owns |
| README licence statement, `docs/emulators.md`, `docs/licensing.md`, the bin name | the templates | ✅ owns the filled-in truth |

## 3. The boundary, the hard part

Four seams carry the whole carve. Three of them the NES kit already half-built; one is a mechanical rename done consistently.

### 3a. The shell seam: inject the adapter, don't import it

`src/shell/app.mjs` has exactly one console-specific line: `import { createJsnesAdapter } from '../emulator/jsnes-adapter.mjs'` (app.mjs:31). Everything else it imports is generic shell. So `app.mjs`'s body becomes an SDK function, `boot({ createAdapter, ... })`, that takes the adapter factory as an argument, and each kit ships a tiny entry module under its own `src/` that reads:

```js
import { boot } from '@codercowboy/console-kit/shell/boot.mjs';
import { createAdapter } from '../emulator/gambatte-adapter.mjs';
boot({ createAdapter });
```

That entry module is the inliner's entry point. It lives under the kit's `src/` (so it is inside a boundary), it imports the SDK boot (one allowed bare specifier, section 3b) and its own adapter (a relative import inside the kit). The shell already depends on nothing but the adapter interface, so no screen or runtime module changes.

### 3b. The inliner across the package boundary

`src/build/inline.mjs` already takes `foldModules({ entry, boundary, root, read })`, where `boundary` is the single directory every folded file must sit under and bare specifiers are refused outright. Two changes make it fold across the dependency:

1. `boundary` becomes a set of allowed roots: the kit's `src/` **and** the resolved SDK package directory in `node_modules`. The `inside()` check passes if the file is under any of them.
2. Exactly one class of bare specifier resolves instead of being refused: an import of the SDK package (`@codercowboy/console-kit/...`), resolved to its location in `node_modules`. Every other bare specifier is still refused with the same message.

The CSS/APP/TITLE template tokens and the `__nesItch` reserved identifier prefix are renamed to neutral SDK names (section 3d) so the fold is console-agnostic. Nothing else in the fold engine, the tokenizer, the live-binding analysis, the getter emission, needs to change. The vendored emulator is still folded as ordinary modules the adapter imports, now out of the kit's own `src/vendor/`.

### 3c. The CLI dispatcher factory

`src/tools/nes-itch.js` is a dumb dispatcher that knows a `SUITES` map and spawns `<suite>/nes-itch-<suite>-router.mjs`. It becomes `createDispatcher({ command, tagline, suites })` in the SDK, and the suite routers move to the SDK parameterised by the kit's command name (used only in help text and error strings; the router files self-locate with `import.meta.dirname`). Each kit's `bin/<name>-itch` is a few lines that call the factory with its own command name (`gb-itch`, `gg-itch`) and tagline. The npm-script aliases (`npm run build:itch` and the rest) stay identical across kits, which is the point of keeping them (conventions L9).

### 3d. Neutral naming

The NES kit brands its DOM ids, storage prefix, CSS custom properties and globals with `nes-itch` / `__nesItch` / `NesItchPlatform`: `#nes-itch-config`, `#nes-itch-rom`, `#nes-itch-stage`, `--nes-itch-background`, `window.__nesItch`, the `nes-itch:<slug>:` storage prefix, and the inliner's three tokens. These are shared machinery, not NES facts, so they take one neutral prefix in the SDK (working name `console-kit` / `__consoleKit` / `ConsoleKitPlatform`). The rename spans `app.mjs`/`boot.mjs`, `index.template.html`, `inline.mjs`, `testhooks.mjs` and the browser tests, and must be consistent or the page will not wire up. It is mechanical, but it is the easiest place to leave a straggler, so it is its own carve-map line.

### 3e. ROM header parsing — considered and kept per-kit (no SDK seam)

Ruled out on 2026-12-02. The NES doctor reads the iNES header directly (`src/build/rom.mjs`: PRG/CHR sizes, mapper number) and checks it against `constants.mappers`, and the Game Boy and Game Gear headers differ. Generalising this would have meant a new `describe(bytes)` method on the adapter. We are not doing it: `rom.mjs` and the config schema stay per-kit (tier B in the [research notes](../20261202-initial-research/notes.md)), and the SDK's doctor and config engines consume the kit's rom module and schema by injection. No new adapter interface, and `constants.mappers` is left as it is. This is listed here so the decision is visible beside the seams it was weighed against; it is not a seam.

## 4. Licensing posture

The SDK is **Apache-2.0** and **bundles no emulator**. That is deliberate. The NES kit is Tier A (permissive, matching jsnes), but a Game Boy or Game Gear kit may have to use a GPL emulator and become Tier B (copyleft). A permissive SDK can be consumed by a GPL kit without trouble: the kit's shipped bundle takes the emulator's licence, and permissive code folded into it is fine. The reverse would not be: a GPL SDK would force every kit, including a Tier A one, to be GPL. So the SDK stays permissive and emulator-free, and each kit states its own one true licence at the top of its own README, exactly as the per-repo-per-console decision intended. Nothing here is legal advice, and `docs/licensing.md` in each kit says so in those words.

## 5. The per-console kit recipe (revised)

This replaces section 5 of the NES PRD. A kit no longer reimplements the recipe; it depends on the SDK and supplies the console-specific parts. A kit is done when the SDK's shared test suite passes against its example ROM and its own console tests pass.

1. **Pick the emulator, write `docs/emulators.md`, set the tier.** Verify every licence from the real LICENSE file or package manifest, never from memory. Record the triggers that would make the kit revisit the choice.
2. **Write `docs/licensing.md`** from the tier.
3. **Vendor the emulator** into `src/vendor/<emulator>/` with its LICENSE and a VERSION file, and a `vendor update` verb (from the SDK) that copies it from the npm package.
4. **Write the adapter** (`src/emulator/<impl>-adapter.mjs`) implementing the SDK's interface: `load`, `reset`, `frame`, `pixels`, `audioSamples`, `button`, and `constants`. Verify it headless in Node where the emulator allows.
5. **Write the console-facts module**, the per-kit **`schema.mjs`** (the kit's config keys, defaults and validators) and **`rom.mjs`** (the kit's ROM-header parse), the **theme CSS** (`theme-<console>.css`) and the **controller-diagram geometry** for the pad.
6. **Provide an example ROM** the kit has the right to ship, and a fallback icon if the generic one is wrong for the console.
7. **Fill the templates**: README with the licence summary above Install, `bin/<name>-itch`, `build-config.json` for the example, the itch listing.
8. Everything else, the shell, the build, the doctor, the config walk, the itch kit, the Electron apps, the tests, comes from the SDK.

## 6. Rollout

Phased so that the carve is proven on a console that already works before any new console is attempted.

- **Phase 0, design (this document + the carve map).** Done when Jason signs off on the boundary and the map.
- **Phase 1, extract the SDK and make the NES kit consume it.** Move the generic code into this repo, apply the four seams of section 3, and refactor the NES kit to depend on the SDK with **zero behaviour change**. The NES kit's existing suite (488 unit, 37 browser, 9 Electron tests green on 2026-12-01) is the acceptance gate: the same single file, the same itch zip, the same Electron apps, byte-for-byte where the build is deterministic. This is the safest possible first move, because the regression oracle already exists.
- **Phase 2, the Game Boy kit (DMG and Color).** The second console proves the SDK is genuinely reusable and not just NES code in a different folder. Emulator choice and tier decided in its own `docs/emulators.md`.
- **Phase 3, the Game Gear kit.** The third console, by which point the recipe should be routine.

Each phase runs as claude-tpm workflow trains with their folders under `dev/`; the live plan for each is its `dev/<train>/00-epic-plan/`.

## 7. Open questions and decisions

| Status | Item | Note |
| --- | --- | --- |
| open | SDK package name and bin-factory naming | working name `@codercowboy/console-kit`; the per-kit commands are `gb-itch`, `gg-itch`. To confirm with Jason. |
| resolved (2026-12-02) | ROM-header handling stays per-kit; no adapter `describe()` seam | tier B ruled out; the SDK doctor calls the kit's `rom.mjs`. Section 3e. |
| resolved (2026-12-02) | `constants.mappers` is not renamed | tier B ruled out; left as the NES adapter has it. |
| open | Whether the Press Start 2P font ships from the SDK or each kit inlines its own | shared default from the SDK; a kit may want a different pixel font. Default to SDK-owned, overridable. |
| locked (2026-12-02) | Inline the SDK from `node_modules`, not a per-kit vendor/sync copy | Jason: a true npm dependency. |
| locked (2026-12-02) | Scope is GB (DMG + Color) and Game Gear; DS dropped | DS breaks single-canvas, touch, ROM-size and GPL-WASM assumptions. |
| locked (2026-12-02) | SDK is Apache-2.0 and bundles no emulator | so a Tier B (GPL) kit can consume it; section 4. |
| locked (2026-12-02) | Tier B NES specifics stay per-kit; only already-portable code moves to the SDK | the config schema, the ROM-header module, the mapper vocabulary and the jsnes audio tuning are left per-kit rather than reworked into a parameterised core. See the research notes' "Portability tiers". |
