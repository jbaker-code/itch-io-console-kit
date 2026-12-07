# Questions for Jason (planner r1, 2026-12-03)

None blocks the build: each has a default the plan proceeds on, and changing any of them later is small.

1. **The example ROMs' licence line.** squares-game-gear is MIT, so the kit's NOTICE will say the example ROM is MIT (Copyright 2026 Jason Baker) and that it links devkitSMS's SMSlib (public domain) and startup code (GPL with a linking exception) and draws m5x7 (CC0) tiles. Is that right, or do you want the ROM shipped in the kit under Apache-2.0 like the Game Boy kit's? **Default:** MIT, as the source repo says (D10).
2. **Display aspect default.** `10:9` square pixels (what you see in Gearsystem) or `4:3` (what most sources say the LCD was)? Both are offered. **Default:** `10:9` (D1).
3. **Repo URL.** `https://github.com/jbaker-code/itch-io-game-gear-kit` (like the NES and GB kits) or under `codercowboy` (as the squares READMEs credit you)? **Default:** `jbaker-code` (D9).
4. **Scope.** Battery saves, Master System ROMs and the Gear-to-Gear link are out (D5, D7, D8); Codemasters and Korean mappers are refused (D6). Want any of them in? **Default:** out.
5. **Copier-header ROMs.** Refuse a ROM with a 512-byte copier header, or strip it with a warning? **Default:** refuse (D4).

## Builder r1 (2026-12-03)

None blocks the train; each is something the owner or a later round may want to change.

6. **`itch.titleFrame`: 100 (D11) or about 80?** With 100, `itch verify` check 3's Start press lands at frame 131 in the page (5 of 5 runs, `tools/r1-check3-window.mjs`, `builder-r1-evidence/r1.json`). There the picture is still without input until about frame 135, so the check really sees Start skip the intro. From about 136 the intro animates by itself, so a run that starts check 3 five frames later than this VM did would still pass without proving the press did anything. 80 would land the press near frame 111, with about 25 frames of still picture on each side. **Default:** 100, as D11 and the rulings say. One line in `src/kit.mjs` and its pin in `kit.test.mjs` to change.
7. **The lab's first picture is plain white.** `square-lab.gg` shows nothing but white until button 2 is pressed after about frame 450 (observed in Node and in Chromium). The kit's tests press button 2 at frame 470 before they look for a multi-colour picture. Nothing to decide unless that is not how the lab is meant to start.
8. **The Game Boy kit's one scratch finding.** The SDK's new scratch audit flags `itch-io-gb-kit/src/tests/unit/schema.test.mjs:92` (`cwd: os.tmpdir()` for a child process). Not edited in this phase (the rulings say the NES and GB kits adopt S1 later). **Default:** fix it when the GB kit adopts the audit.

## Test-writer r1 (2026-12-03), settled

6. **`itch.titleFrame`: settled at 80** (see HANDOFF.md, test-writer section, and `test-writer-r1-check3.json`): the press lands at frame 111 in the framed page and the picture moves by itself at 140. `sdk-changes.md` S3 and the builder's item 6 above still say 100: they are the builder's record and were not edited.

## Documentarian r1 (2026-12-03)

None blocks. Each is something a doc says is open.

9. **Do the MIT text and the devkitSMS startup code's exception ship as files?** The example ROMs are MIT and link devkitSMS's SMSlib (public domain) and its startup code (GPL with an exception for programs linked against it). The kit's `NOTICE` says so and `NOTICE.txt` ships in every zip, on the about screen and in the licence comment, but no separate licence file for the ROM or for devkitSMS ships (`docs/licensing.md` says it is open). Decide whether a ROM-licence file belongs in `example/`, where a user's own `LICENSE.txt` would ship as `LICENSE.game.txt`. No code change is needed to add one.
10. **A per-channel peak in the SDK's audio stats.** Stereo panning is proven in Node only. Closing it in the browser needs an SDK change (a left and a right peak in `audioStats`) with an SDK test, then a browser assertion in the kit's `audio.spec.mjs`. The docs mark the browser side **(unverified)**.
11. **The Game Boy kit's `example/itch-listing.md` and docs are untouched.** Nothing here needed it. (Questions 8 stands: its `schema.test.mjs` line 92 is the one scratch-audit finding.)

## Bug-fixer r1: C9 items that need an SDK change (not made)

- **Doctor label for the checksum warning.** The SDK's `rom-size` check (`src/build/doctor.mjs`, describe "the file is as long as the header says") prints every header warning, so a wrong stored checksum shows under `rom-size`. The kit only supplies the warning text through `readHeader`. Fixing the label means a separate check or a neutral describe in the SDK. Left as is.
- **`vendor verify` message.** "this kit has no vendored emulator (kit.vendor is null)" is the SDK's wording for `vendor: null`, and `config-cli.test.mjs` asserts it. The kit vendors by script, so the wording reads oddly, but the kit cannot change it without an SDK change. The kit docs already explain it (`docs/emulators.md`, `docs/source-layout.md`).
