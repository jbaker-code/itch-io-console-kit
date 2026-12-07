# Decisions

Mirrored as subtasks of tpm task #1000 for Jason's review.

- d1 (2026-12-03, accepted with the roster): researcher, planner, builder, verifier on opus; test-writer, documentarian, bug-fixer on sonnet.
- d2 (2026-12-03, orchestrator): working names: command `gg-itch`, storage prefix `gg-itch`, kit folder `../itch-io-game-gear-kit`. Why: matches `nes-itch` and `gb-itch`; punchlist #4.1 can still rename.
- d3 (2026-12-03, accepted with the roster): licence rule: permissive emulator → the train continues; copyleft only → the train halts for Jason.
- d4 (2026-12-03, orchestrator, from phase 01): emulator mohrt/mastersystem at f283b3c (MIT, tier A). Why: permissive, pure TypeScript, one 88 KB ES module that the SDK's foldModules already folds, synchronous, covers every adapter member, its own tests plus ZEXDOC/ZEXALL pass, and its pixels matched Sandopolis frame for frame over 2,501 frames on both ROMs. Sandopolis would add about 8 MB of base64 to every game. Accepted risk: one-month-old, single-author core with no npm package (probably AI-written, inferred); the kit vendors a pinned bundle and owns fixes. Fallback Sandopolis if mastersystem plays these ROMs wrong. Phase 01 question 2 (Sandopolis provenance) is moot with this pick; question 3 (pixel aspect) goes to the planner.
- d5 (2026-12-03, orchestrator): phase 02 scope: Game Gear `.gg` only; battery saves, Master System ROMs and Gear-to-Gear link decided and recorded by the planner in 02-gg-kit-build/findings/decisions.md.
- d6 (2026-12-03, orchestrator): vendoring method: bundle built by a kit script with a pinned esbuild run through npx in scratch, not a kit dependency; LICENSE, VERSION and sha256s vendored. Same shape as the GB kit's vendor-binjgb.mjs.
- d7 to d14 (2026-12-03): the planner's decisions D1 to D18 accepted with every question on its default; S1 approved, S2 skipped, S3 contingent. Details in 02-gg-kit-build/findings/decisions.md and the rulings in 02-gg-kit-build/plan.md.
- d15 to d17 (2026-12-03): titleFrame 100 -> 80 for a safe check-3 margin; builder B1-B5 accepted; GB kit's audit hit deferred. See the rulings on builder r1 in 02-gg-kit-build/plan.md.
- d18 to d24 (2026-12-03/04): stereo in Node only; no ROM licence file; README parser rule; one bug-fixer round for kit-only verifier concerns; follow-ups C3/C5/C6/C8; shared example icon; two SDK wording items. All in tpm task #1000.
