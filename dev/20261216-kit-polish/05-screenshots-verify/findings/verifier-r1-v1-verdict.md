# Verdict — 05-screenshots-verify r1 v1

**Overall: PASS** (one small real bug to fix, not a blocker; one verification limit noted).

Evidence files: `tmp/verifier-r1-v1/{unit,browser,electron,new}.txt`, `tmp/verifier-r1-v1/probe.mjs`.

## DoD rows
1. **Config shots drive images/listing/release — PASS.** `npm run test:unit` → tests 584, pass 584, fail 0. `node --test src/tests/unit/itch-screenshots-config.test.mjs` → 7/7, including the real-Chromium `itch images` test (3 configured shots, distinct) and the precedence test config → kit scene → default. I read `src/build/itch-scenes.mjs`: `shotsFor` uses `config.itch.screenshots` when non-empty, else `kit.itch.scenes[slug]`, else `DEFAULT_SCENE`. Callers: grep shows `itch-images.mjs`, `itch-listing.mjs` and `output-set.mjs` all use `shotsFor`/`sceneNames` with `sourceFor(config, kit)`. `release.mjs` no longer touches itch-scenes (`release-router` → `planSnapshot` → `output-set`), so no half-migrated path.
2. **Console-neutral validation — PASS.** Probe: `validateShots` with `buttons` given rejects `['wait',-1]`, a bad `tap`, and unknown kind `bogus`, each as `shot 1, step N: …`. A button name is checked only when `buttons` is passed (`sourceFor` passes `kit.schema?.BUTTONS ?? null`). `['tap','zz',1,1]` with no buttons → `[]`. No console word in `itch-scenes.mjs`.
3. **Per-game presses/titleFrame — PASS.** Test "rom check presses": cfg beats the kit and the SDK default, env `ITCH_IO_KIT_VERIFY_ROM_CHECK_PRESSES` beats the file, `--presses` beats all. `itch verify` uses `config?.verify?.titleFrame ?? kit.itch.titleFrame ?? TITLE_FRAME`; the env override has a passing test. Cosmetic: the comment at `rom-router.mjs:51` names the env var `…VERIFY_ROMCHECK_PRESSES`, but the working name is `…VERIFY_ROM_CHECK_PRESSES`.
4. **"Nothing after Start" is a note — PASS.** `itch-title-frame.test.mjs` passes: slow-start ROM gives `PASS 3`, exit 0, no `FAIL`. The safety property holds: `itch-cli.test.mjs:128` (an index.html that throws only when framed) still demands exit 1 and `FAIL 3 … boom when framed`, and it is green. In the source, `lines.push(...problems)` then `if (lines.length) return fail(lines)` precedes the note; the `catch` and the missing-frame path also fail. **Limit:** my mutation attempt (editing `itch-verify.mjs` in place) was denied by the permission system, so I did not independently mutation-test it. I rely on the existing `itch-cli` test above plus the builder's reported mutation run. Source was never mutated (`cmp`-clean by construction).
5. **No regression — PASS.** Unit 584/584; browser 43 passed; electron 6 passed + 3 skipped (matches the 6+3 baseline). I ran electron myself.

## Known gaps, true severity
- **One configured shot → listing row 3 repeats shot 2's file name: real but small bug.** Source: `'screenshot-3-file': shot3?.name ?? shot2.name` in `itch-listing.mjs`. A one-shot game would ship a listing draft with a row 3 pointing to a file `itch images` never produced. The listing is a draft the author edits, so it is not a build-breaker, but it is wrong output for a plausible stranger game. **Recommend a bug-fix now:** drop row 3 when there is one shot, or leave the placeholder.
- **Caption with `<…>`:** low. Captions for shots 2 and 3 go in through a single replace pass, so they are not rescanned. Only captions for shot 4 and later are pasted into the template before the placeholder pass, so a caption such as `<slug>` or `<version>` in one of those would be replaced, and an unmatched `<x>` stays as is. Also a `<!-- -->` in such a caption would be stripped. It is an unlikely caption, so cosmetic.
- **`itch.screenshots` not env-settable whole; validation at run time:** acceptable. The button names need the kit, so load-time validation cannot be complete. The error is clear (`shot N, step M`) and fires in `images`, `listing` and `release`. A concern only if someone wants a fail-fast `doctor` check later.

## Deviations
1. `output-set.mjs` as the real caller — correct; the plan named the wrong file. No concern.
2. `doctor.mjs` unchanged — plausible (no press schedule there; builder grep). I did not independently re-grep. No concern.
3. `sourceFor` instead of changing `sceneFor` — fine, backward compatible; the `sceneFor` doc comment is slightly misleading but harmless.
4. `rom check` reads only the project cfg stack — consistent with Phase 02 deviation 6; low.

## Test adequacy
Each DoD row has a test that would fail if it broke (precedence, shape-only validation, press precedence, note-not-FAIL, framed-error FAIL). **Gap:** no test for a single configured shot's listing output, which is how the row-3 bug got through.

## Console-neutrality
`itch-scenes.mjs` has no console facts. The default scene uses the button name `'start'`, which is the generic SDK button, as in the pre-existing default. I did not scan the other changed files exhaustively.
