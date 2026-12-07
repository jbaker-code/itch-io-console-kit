# HANDOFF: documentarian r1 (2026-12-03)

## What was written

Kit (`../itch-io-game-gear-kit`): `README.md` (rewritten), `CLAUDE.md` (new), `docs/technical.md`, `emulators.md`, `licensing.md`, `publishing.md`, `alternatives.md`, `testing.md` (new), `docs/source-layout.md` (updated), `example/itch-listing.md` (embed section remeasured for this kit; the zip hash stayed `48d772f7...4ad2`). `docs/config-guide.md` regenerated and byte-identical. `LICENSE` is byte-identical to the Game Boy kit's Apache text; `NOTICE` is true as written (MIT example, SMSlib, devkitSMS startup code, m5x7) and was left alone. `game/README.md` untouched (its test passes).
SDK: `docs/kit-contract.md` (opening paragraph, section 16 titleFrame row, new section 18 for a pure-JavaScript emulator with no npm package), `docs/testing.md` (counts), `docs/source-layout.md` (Game Gear section), `README.md`, `CLAUDE.md` status line.
Phase folder: this file, `questions.md` items 9 to 11, `tmp/documentarian-r1/measure-embed.mjs`.

## What I ran (results)

- Fresh copy of the kit (no node_modules, dist, tmp; SDK symlinked beside it) under `$TMPDIR/itch-io-console-kit/documentarian-r1/p/`: `npm install` exit 0 (6.7 s); `npx playwright install chromium`; `npm run build` `built in 60.6s` (icon 4.1, single 1, zip 0.4, images 17.6, listing 0.2, electron mac 37.5); single file sha `01ca6ed5...7ebf` and itch zip `48d772f7...4ad2`, both byte-identical to the kit's own dist.
- `itch verify` 5 of 5 (17 s); `rom info` and `rom check` on the example; `doctor` 29 ok; on a bare ROM folder `22 ok, 6 warnings, 0 errors, 1 skipped`; `config init/set/get` (4:3 accepted, 16:9 and player2 refused with the quoted messages); `itch listing --init` (35 placeholders); `dev serve` (HTTP 200); `release`, `sync:version`, `build:check`, `config docs` (identical to committed guide); `npm run vendor:mastersystem` over the network (4 s, sha matched).
- ROM refusals one byte at a time (Master System region, no TMR SEGA, 4 KB, copier header, Codemasters, bad checksum): messages and exit codes are the ones in `technical.md`.
- Unzipped the itch zip and the Mac arm64 zip: `cmp` identical for LICENSE.txt, NOTICE.txt, LICENSE.mastersystem.txt, NOTICE.console-kit.txt, privacy-policy.txt; zip's index.html equals the single file; about screen has four licence entries.
- Embed measurement (`tmp/documentarian-r1/measure-embed.mjs`): same canvases as the Game Boy kit at 10:9; 4:3 gives 768 x 576 at 800 x 720.
- Final suite runs, one at a time: kit `npm test` 129/129 (20 s), kit `npm run test:browser` 60 passed (1.8m), SDK `npm test` 528/528 (248 s), SDK `npm run test:browser` 43 passed (1.0m). No Electron run (quoted: 8 passed, 2 skipped, 4.5m, test-writer). Link checker: kit 74 links 0 broken, SDK 38 links 0 broken. `cli.test` and `game-folder.test` pass with the new README.

## Discrepancies and things the next reader should know

- `findings/sdk-changes.md` S3 and builder question 6 still say `titleFrame: 100`; the manifest and tests say 80. Not edited (builder's record); noted in `questions.md`.
- The first-run `itch images` took 17.6 s, the second 5.8 s; cause not isolated.
- A README rule found the hard way: `cli.test.mjs` fails on any lowercase word after `gg-itch` in a README (a prose "the gg-itch command" counts as a suite). Written into the kit `CLAUDE.md` and SDK contract section 18.
- The Mac zip's app.asar contents were not opened by me; the docs cite the build's own `checked: 12 paths, app.asar ok`.

## Left unverified (marked in the docs)

Repo URL (guess); pixel shape on hardware; small-ROM checksum ranges; sound by ear; stereo in the page; Safari, Firefox; Windows zips and Windows install; esbuild on another OS; Node 20.11; mac-x64 launch; itch's real sandbox list and 720 px embed on a 13-inch laptop; frame boxes for Game Gear pictures (looked at screenshots only); Codemasters/Korean mappers; saveData hook; docs/alternatives.md web claims.

## Open for the owner

questions.md 9 (ship an MIT/devkitSMS licence file for the example ROM?) and 10 (per-channel peak in the SDK audio stats). No source or test file was edited.
