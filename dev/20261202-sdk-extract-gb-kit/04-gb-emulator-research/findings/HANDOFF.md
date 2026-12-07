# HANDOFF: 04-gb-emulator-research (researcher r1)

## TLDR

Pick **binjgb** (MIT, tier A) for the GB kit; **boytacean 0.15.0** (Apache-2.0, tier A with a boot-ROM caveat) is the runner-up. All four serious candidates (binjgb, boytacean, prismboy, WasmBoy raw core) plus serverboy loaded `squares.gbc` and `squares.gb` headless in Node and drew changing, multi-colour pictures over 700 scripted frames. Squares itself is silent in every emulator, so audio was proven on a sibling ROM (`gb-sounds.gbc`): binjgb peak 0.78, prismboy 0.87, WasmBoy and serverboy loud, boytacean very quiet raw values (peak 0.0012). Main risk with binjgb: it is not packaged (no npm or release, one maintainer, a prebuilt wasm two commits behind the source) and its CGB support is self-described as "hacky-but-passable". Nothing was run in a browser. Full reasoning and the licence table: `findings/emulator-survey.md`; commands and numbers: `findings/probe-log.md`.

## What is here

| File | What |
| --- | --- |
| `findings/emulator-survey.md` | recommendation first, ranked field, adapter-fit table (7 members x 5 emulators), inlining table, licence evidence (path, URL, version or commit, quoted line, bundled parts), candidates not ranked, sibling-project findings, risks |
| `findings/probe-log.md` | exact commands, the scripted run, result tables, cross-emulator picture agreement, per-emulator gotchas (what broke and the fix) |
| `findings/probe-output/*.txt` | raw JSON from each probe run (`<emulator>-<rom>.txt`) |
| `tools/probe-binjgb.mjs`, `probe-boytacean.mjs`, `probe-prismboy.mjs`, `probe-wasmboy.cjs`, `probe-serverboy.cjs`, `probe-lib.mjs` | the probes; each has a header comment with usage. `install-candidates.mjs` installs npm candidates into a scratch dir |
| `findings/questions.md`, `findings/tool-feedback.md` | open questions for the owner; tool friction |

## What the owner needs to decide

1. binjgb (MIT, hand-vendored from a pinned commit of `docs/`) or boytacean (Apache-2.0, npm-pinned, but a 1 MB wasm and a Nintendo DMG boot ROM inside it).
2. Whether the adapter interface may become async at creation (every wasm option needs async instantiation in a browser, by my reading; unverified in a browser), or the shell awaits a ready promise.
3. `constants.mappers` for Game Boy: keep the name and fill it with supported cartridge-type bytes, or rename.
4. Whether a pure-JS, no-wasm option (prismboy, third) is worth a second look despite its thin provenance.

## What I did not do (and how to settle it)

- Browser test of any candidate (CSP, sync vs async wasm compile, audio start). Build a throwaway HTML outside the repo and open it in Chromium and an itch iframe.
- Accuracy suites (Blargg, mooneye, cgb-acid2). Run those ROMs through the probes and compare.
- mGBA-wasm: installed and inspected, not run.
- Sound by ear.
- Did not verify the Nintendo origin of boytacean's `DMG_BOOT` / `CGB_BOOT` beyond opcode patterns and a hash I remember (unverified).

## Scratch

`/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gbres/` (126 MB): npm installs, binjgb and boytacean source tarballs, ROM copies. Safe to clear. Also `/tmp/dbg-*.mjs`, `/tmp/dbg-*.cjs` and `/tmp/fold-test.mjs` (small debug scripts outside the repo). Inside this folder, `tmp/researcher-r1/` holds first-pass outputs, frame PNGs (`png/`, `png-old/` from an earlier schedule) and a debug script; all of it is disposable. No git was run, nothing deleted, nothing written outside this phase folder and the scratch dir. The NES kit's `foldModules` was imported read-only for a trial fold of two glue files (no file written).
