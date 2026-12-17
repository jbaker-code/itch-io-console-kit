# HANDOFF — 03-placeholders-credits (r1, builder)

M4 and M9 are built. Unit 566/566 (baseline 558 plus the new tests), browser 43/43, electron 6 passed / 3 skipped (the non-host zips, as before). Raw outputs: `$TMPDIR/itch-io-console-kit/kit-polish-03/` (`browser.txt`, `electron.txt`).

## Files
- New: `src/shell/placeholder.mjs` (`PLACEHOLDER`, `isSet`: the one shared rule, page-safe, no imports, reachable through the `./shell/*` export).
- Changed: `src/shell/screens/about-screen.mjs`, `src/build/notices.mjs`, `src/build/shell-texts.mjs`, `src/build/doctor.mjs`, `docs/kit-contract.md` (new "Credits switches and unset metadata" under section 8), `docs/source-layout.md`.
- Tests: `screens.test.mjs` (the old "missing text says so" test now asserts omission), `doctor.test.mjs` (IDS +2, 31 to 33 checks, new warn test), `notices.test.mjs` (7 new tests).

## DoD checks
1. **Unset/placeholder metadata omitted** — PASS. `node --test src/tests/unit/notices.test.mjs src/tests/unit/screens.test.mjs`: README with placeholder strings and with null has no Copyright / Get the game / Contact headings, no `Privacy policy:` line, no `<...>`; the about HTML has no "No about text / No privacy policy / No copyright / No contact", no `about-text`/`privacy`/`credits` sections and no `<h3>` for them when empty. With no policy the README has no "The about screen inside the game says the same."; with one it still points at the file. Mutation: reverting `isSet(config.copyright)` to `config.copyright` in notices turned the suite red (fail 1), restored (fail 0).
2. **Doctor warns** — PASS. New checks `copyright-set` and `share-url-set`; `contact-email` now also warns when unset. Test: a config with `copyright='<copyright>'`, `shareUrl=null`, `contactEmail='<contact-email>'` gives three warns naming each key and no errors; the `good` fixture is ok.
3. **Credits hide text, keep licence files** — PASS. Tests: all-true README is byte-identical to today's and to no `credits` key; `credits.claude=false` drops "How this was made" (README, and `collectTexts().ai` is null, about HTML lacks it); `credits.kit=false` drops the kit sentence and the about "Built with" line; all three off: `licenceFiles` deep-equals the default for itch and electron, includes `NOTICE.console-kit.txt` and `LICENSE.fakecore.txt`, and the about HTML keeps every `data-licence` expander and `texts.licences` is unchanged.
4. **No regression** — PASS: unit 566/0, browser 43 passed, electron 6 passed / 3 skipped.

## Deviations and judgement calls
1. **`credits.emulator` has little to hide.** The about screen names the emulator only inside its licence expander, which must stay, so the switch hides nothing there (adding a new emulator credit line would have changed the default output). In the README, `licenceSentence` is kit-supplied and names the kit and the emulator in one sentence, so it cannot be split: it shows while `credits.kit` is true. With `credits.kit=false` and `credits.emulator=true` a neutral "This game runs on X." replaces it; with both false only the licence-file pointer remains. Net: `credits.emulator=false` changes the README only when `credits.kit` is also false. Documented in `docs/kit-contract.md`. To make it independent, the kit contract would need `licenceSentence` split into two functions (a Stage-B kit change; flagging it for Jason).
2. **Doctor: two new checks, not folded.** Count is now 33. `share-url-set` returns ok on the kit's own `example/` (the existing `isKitExample` precedent), whose `shareUrl` is null, so "example: every check ok" holds.
3. **Fixture schema rejects null `copyright`/`contactEmail`** (kit-side default flip is Stage B), so the doctor test uses `<placeholder>` for those and `null` for `shareUrl`. The null branch of the copyright/contact messages is therefore not exercised through a full config (**unverified**: set the kit schema to allow null, then `doctor`).
4. `itch-listing.mjs` untouched: its `fillTemplate` already guards placeholders.
