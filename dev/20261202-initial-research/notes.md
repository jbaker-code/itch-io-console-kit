# Research notes: how the NES kit is built, and where it splits

The investigation behind the [carve map](carve-map.md) and the [build plan](../20261202-initial-version/plan.md). Written 2026-12-02 from a read of `../../../itch-io-nes-kit` at its 2026-12-01 state (built: 488 unit, 37 browser, 9 Electron tests green). Files are cited as `path:line` against that tree.

## The headline finding

The NES kit was designed from the start to be one of a family, and it shows in the code, not just the prose. Its PRD states the family intent outright and even flags (prd.md:148) promoting the generic parts upward "after the second console repo proves the recipe." The architecture put the console-specific knowledge behind a single documented interface and kept the shell, the build and the tooling ignorant of the console. That is why this carve is a extraction job and not a rewrite: the seams already exist, and three of the four we need are already parameterised in the code.

Roughly five-sixths of the source is console-agnostic. The console-specific remainder is small and well-fenced: the vendored emulator, the adapter that wraps it, a console-facts module, the ROM header parse, the theme CSS, and the controller-pad geometry.

## The four seams, as the code already has them

**1. The shell depends on the emulator through one interface only.** `src/emulator/adapter.mjs` is the whole contract: `load`, `reset`, `frame`, `pixels`, `audioSamples`, `button`, and a frozen `constants` block (`width`, `height`, `pixelAspect`, `fps`, `buttons`, `mappers`), plus a `validateAdapter()` that checks shape. The shell never imports an emulator; it is handed an adapter object and calls only those members. In `src/shell/app.mjs` the coupling to the NES is a single import line (app.mjs:31, `import { createJsnesAdapter } from '../emulator/jsnes-adapter.mjs'`) and the one call that uses it (app.mjs:70, `const adapter = createJsnesAdapter()`). Everything downstream, display sizing, the audio ring buffer, input mapping, the loop pacing, reads from `adapter.constants` and the adapter's methods. Lift those two lines out as an injected argument and `app.mjs` is console-agnostic.

**2. The single-file inliner is already boundary-parameterised.** `src/build/inline.mjs` is a full ES-module tokenizer and fold engine. Its entry, `foldModules({ entry, boundary, root, read })` (inline.mjs:498), already takes the directory that every folded file must live under and already takes an injectable reader. It refuses bare specifiers deliberately (inline.mjs:484-487) and refuses files outside `boundary` (inline.mjs:489-490). The deliberate "the build only inlines the repo's own files" decision (nes prd.md:148,169) is enforced right here. To fold the shell out of a dependency we generalise `boundary` to a set of roots and let one bare specifier (the SDK package) resolve into `node_modules`. The fold engine itself, the scanner, the live-binding refusal, the getter emission, does not change.

**3. The CLI is a dumb dispatcher already built to be copied.** `src/tools/nes-itch.js` knows only a `SUITES` map and spawns `<suite>/nes-itch-<suite>-router.mjs` with everything after the suite passed through (nes-itch.js:59-78). It is explicitly modelled on claude-tpm's `tpm` dispatcher. Turning it into a `createDispatcher({ command, suites })` factory is a small change; the routers self-locate with `import.meta.dirname`, so moving them into the SDK does not break their paths.

**4. Naming is the only place the brand leaks into shared code.** `app.mjs` and the template carry `nes-itch`/`__nesItch`/`NesItchPlatform` in DOM ids (`#nes-itch-config`, `#nes-itch-rom`, `#nes-itch-stage`, …), the storage prefix (`nes-itch:<slug>:`, app.mjs:64), a CSS custom property (`--nes-itch-background`, app.mjs:61), the test-hook global (app.mjs:231) and the inliner's three tokens (inline.mjs:55-57). None of these are NES facts; they are shared machinery wearing a console's name. The carve renames them to one neutral prefix, consistently, across the shell, the template, the inliner, the test hooks and the browser tests.

## What is genuinely console-specific

- **The emulator** under `src/vendor/jsnes/`, which also fixes the licence tier. jsnes is Apache-2.0, so the NES kit is Tier A (permissive). A Game Boy or Game Gear emulator may be GPL, making that kit Tier B. This is exactly why the family is one-repo-per-console (nes prd.md:11,23-24): a README can then state one true licence.
- **The adapter implementation** (`jsnes-adapter.mjs`) and **console facts** (`nes.mjs`): resolution 256×240, 8:7 aspect, 60.0988 fps, the NES button list, the jsnes mapper list.
- **The ROM header.** The doctor reads the iNES header directly through `src/build/rom.mjs` (PRG/CHR sizes, mapper number) and checks the mapper against `adapter.constants.mappers`. Game Boy and Game Gear headers differ, so this cannot stay in the SDK as iNES code. The clean fix is to let the adapter describe its own ROM (the `describe(bytes)` seam), so the doctor asks rather than parses.
- **The theme** (`theme-nes.css`: grey, black, red, pixel font) and **the controller-pad geometry** drawn by `controller-diagram.mjs`.

## The licence point, stated plainly

The SDK must be permissive and must bundle no emulator. A permissive SDK folds cleanly into a GPL kit's bundle; a GPL SDK would force even a Tier A kit to GPL. Since the SDK contains no emulator, it never pulls a copyleft core in, and each kit's bundle takes its own emulator's tier. Apache-2.0 for the SDK keeps the door open to both tiers.

## Why Nintendo DS was dropped (recorded for the next session)

DS violates the assumptions the NES/GB/GG kits share: two screens against a single-canvas shell, a touch surface the input layer has no concept of, ROMs of 16–256 MB that cannot be base64-inlined under itch's 200 MB-per-file and 500 MB-extracted limits, and a heavy, typically GPL WASM core. Supporting it would mean redesigning the shell, the input model and the delivery format, i.e. a different product. Jason's call (2026-12-02) was to drop it and keep the proven single-canvas, inlined-ROM model for the three cartridge-era consoles.

## Portability tiers (and what we are deliberately not doing)

Jason's call on 2026-12-02: only the already-portable code (tier C) moves into the SDK; tiers A and B both stay per-kit. Tier B is the notable one, because those are NES specifics that *could* be generalised into the shared core with real rework, and we are choosing not to, so each kit keeps its own copy instead.

**Tier A — inherently per-kit, never shared (and shouldn't be).** The vendored emulator and its licence tier, the adapter implementation, the console-facts module, the theme CSS, the controller-pad geometry, and the example ROM. These are the kit's whole reason to exist; each reaches the SDK only as data, through the adapter and the theme contract.

**Tier B — NES specifics living inside otherwise-shared code; portable only with rework, so left per-kit.**

- The **config schema** (`schema.mjs`) carries NES facts as constants: the eight-button set (Game Boy matches it by luck, Game Gear does not, with two buttons and Start and no Select), the `display.aspect` enum `8:7`/`4:3`, the hard-coded `.nes` extension, `shell.theme` locked to `nes`, a literal `nes…game` fallback scheme, the jsnes `shell.volume` default of 4, and NES resolution in the prose. Generalising it would mean turning the one schema source into a console-parameterised builder. Instead the schema stays a per-kit file, and the SDK's config and doctor *engines* consume whatever schema the kit hands them.
- **ROM-header parsing** (`rom.mjs`, iNES) and the doctor's mapper check stay per-kit; the SDK doctor's boot framework calls the kit's rom module rather than growing an adapter `describe()` seam. This retires the seam-3e question: we are not adding it.
- The **"mapper" vocabulary** is left as it is, not renamed to a neutral ROM-variant term.
- The **jsnes audio tuning** (the 90 Hz DC-blocker that exists for jsnes's −0.76 offset and uncentred squares, the gain default of 4) stays with the kit, carried in its schema defaults and adapter; the SDK audio runtime keeps its generic, parameterised form and simply receives those values.
- **Two-player input** is a TV-console assumption; a handheld kit leaves `keymap.player2` null and the shared code is unaffected, so nothing moves.

**Tier C — already portable, and all that actually moves to the SDK.** Every runtime (display, audio, input, loop, fullscreen, storage) is already driven off `adapter.constants` and the adapter's methods; fps pacing already reads `adapter.constants.fps` (NES 60.0988 vs Game Boy ~59.73 is just a different number); and the single-file build, the inliner, the itch kit, the Electron pipeline, names, notices and release are console-agnostic as they stand.

The one consequence for the SDK's surface: the config engine (`config.mjs`, the walk, the guide generator) and the doctor engine stay in the SDK but take the kit's schema (and its rom module) as inputs rather than importing a baked-in NES schema. That injection is a light wiring change, not the heavy schema-parameterisation of tier B that we ruled out.

## Confidence

The shell and build seams are read-confirmed in the code, not inferred. With tier B ruled out, the carve introduces no new adapter interface and no schema builder: the SDK is the tier-C code plus the four seams in [plan.md §3](../20261202-initial-version/plan.md#3-the-boundary-the-hard-part) (inject the adapter, the inliner across `node_modules`, the dispatcher factory, neutral naming). The one mechanical point to confirm in Phase 1 is that the SDK's config and doctor engines cleanly take a kit-provided schema and rom module by injection.
