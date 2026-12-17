# Bug-fixer r1 handoff

Fixes for the verifier r1-v1 kickback, in `src/build/itch-listing.mjs` (`fillTemplate`):

1. One configured shot: row 3 is now dropped (no `screenshot-3-file` value, no row 3), so the listing names only files `itch images` produced. Two or more shots are unchanged.
2. Caption safety (done, not deferred): the extra rows for shot 4+ are inserted after the placeholder pass through a marker, so a caption such as `<slug>` stays as written.
3. `src/tools/rom/rom-router.mjs:51` comment now says `ITCH_IO_KIT_VERIFY_ROM_CHECK_PRESSES`.

Tests added to `src/tests/unit/itch-game-listing.test.mjs` (one-shot listing; shot-4 caption with `<slug>` and `<version>`). Unit 586 pass (584 + 2). Browser: see report. Electron not run (nothing it exercises was touched).
