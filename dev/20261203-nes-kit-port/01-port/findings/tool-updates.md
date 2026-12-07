# Tool updates, 01-port

## dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/frame-parity.mjs → dev/20261203-nes-kit-port/01-port/tools/frame-parity.mjs
**Why:** the 03 tool takes the SDK's licence entry out of the "new" page only, because its baseline was a pre-SDK build. Comparing two SDK builds (the kit against the copy) left the entry in the baseline side, so the stage DOM came out DIFFERENT for two byte-identical files.
**Original use cases preserved:** YES. A pre-SDK baseline has no SDK entry, so taking it out of both sides changes nothing for it (re-run here against the pre-rewire build: 24 of 24, DOM identical).
**New use case added:** the SDK entry is removed from both sides, so an SDK build can be the baseline.
**Promotion candidate:** YES, general-purpose, no task-specific assumption.

New tools (not forks): `tools/port.mjs` (moves, copies and saves aside the port; dry run without `--apply`) and `tools/build-single-to.mjs` (builds a kit's single file with the SDK's `buildSingleFile` to a file you name, so the read-only copy could be built without touching its `dist/`).
