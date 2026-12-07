# Punchlist — 20261202-sdk-extract-gb-kit

> ORCHESTRATOR-WRITE-ONLY.

## Pending

Nothing pending in this epic. Follow-ups for a later train or for Jason:

- SDK: `itch verify` check 3 passes for a game with an animated title even when Start is not yet accepted (05 verdict concern 3); strengthen the check.
- SDK: `vendor` suite shows on the help menu with npm-copy wording when `kit.vendor` is null and both verbs exit 1; hide it or reword it. `src/tools/dispatcher.mjs` uses `gb-itch` as its example command name (cosmetic).
- SDK: no adapter hook for battery saves or the cartridge clock; binjgb has `_emulator_read_ext_ram`, `_emulator_write_ext_ram`, `_emulator_was_ext_ram_updated`.
- GB kit: +RAM mapper types (MBC1, MBC3, MBC5) have bank-switch probes only, no RAM read-back probe; the left/right swap goes away if the wasm is ever rebuilt from 666cb0c source; the example icon is the NES art; the repo URL is a guess.
- NES copy: Windows zips not rebuilt after SDK change S8 (stale ones moved to `tmp/nes-kit-copy/tmp/safe-to-delete/`; `npm run build:electron:win` there rebuilds them); it carries copies of some SDK test helpers; `docs/technical.md` and `docs/prd.md` still describe the old tree in places.
- Unverified everywhere: Safari, Firefox, Windows zips run on Windows, sound by ear, itch real sandbox list, any Color game other than squares.
- Port the rewired NES copy back to the real NES kit; Game Gear kit.

## Done

- 2026-12-02 05 gb-kit-build: PASS with minor concerns (05-gb-kit-build/findings/verifier-r1-v1-verdict.md). ../itch-io-gb-kit plays squares.gbc and squares.gb on binjgb.
- 2026-12-02 03 nes-copy-consume: PASS with concerns (03-nes-copy-consume/findings/verifier-r1-v1-verdict.md). SDK gaps G1, G2, G5, G6 fixed.
- 2026-12-02 02 sdk-extract: PASS with concerns (02-sdk-extract/findings/verifier-r1-v1-verdict.md). Open for later: C2/C3 no test for a working second pad or licence-text keyboard focus; C6 NES words left in the adapter API (`constants.mappers`, doctor id `rom-mapper`) by design; itch frame boxes sized for a 16:15 picture.
- 2026-12-02 Jason approved binjgb for the GB kit
- 2026-12-02 01 nes-copy-baseline: PASS with concerns (01-nes-copy-baseline/findings/verifier-r1-v1-verdict.md). Carry to 03: retry the Electron `links` test once before calling a regression; the Electron suite needs the mac and win zips built; measure-baseline.mjs takes about 10 minutes and has no retry.
- 2026-12-02 04 gb-emulator-research: researcher delivered findings/emulator-survey.md (binjgb recommended, boytacean runner-up)
- 2026-12-02 epic scaffolded, pre-task accepted ("all defaults")

## Cut

- Game Gear kit (later train)
