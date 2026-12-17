# Verdict — 03-placeholders-credits, r1, verifier v1

**Overall: PASS**, with one test-adequacy concern and one M9 caveat (both below). No product source was touched. Mutations were run only on a throwaway copy under `$TMPDIR/itch-io-console-kit/kit-polish-03-verify/mut`. Probe scripts and raw suite output are in `tmp/verifier-r1-v1/`.

## DoD1: placeholder and null metadata omitted. PASS

- `npm run test:unit` gave 566 tests, 566 pass, 0 fail.
- Probe `tmp/verifier-r1-v1/probe2.mjs` builds the fixture `example/` with placeholder, null and blank/undefined metadata, for both the itch and electron targets (mac).
  - Result: the README and the about HTML contain no `&lt;`, `<copyright>`, `<itch…`, "No copyright", "No privacy policy", "No about" or "No contact" in any of the 6 combinations.
- A section with an empty body renders no heading. Probe `p3.mjs` (all values unset or placeholder, `credits.claude=false`, no about text, no privacy text) printed `false false false false true`.
  - There is no credits, privacy, about-text or `<h3>Credits` markup, and the licences section is still there.
- The false "about screen says the same" sentence is gone. The test at `notices.test.mjs:237` covers the no-policy case, and the existing assertion still checks that a game with a policy points at it.
- Mutation checks on the copy:
  - Restoring `if (config.copyright)` in notices made the M4 placeholder test fail (113 pass, 1 fail).
  - Putting the policy sentence back unconditionally made the "false sentence" test fail.
  - Both mutations were caught.

## DoD2: doctor warnings. PASS

- The new test (`doctor.test.mjs:515`) uses a config with `copyright='<copyright>'`, `shareUrl=null` and `contactEmail='<contact-email>'`. It gets warn on `copyright-set`, `share-url-set` and `contact-email`, each message naming its key, and `errors` is empty.
- The test "example/: every check is ok (33 of 33)" passes, so `example/` is still all-ok.
- Mutation: making `share-url-set` always pass turned the doctor test red.

## DoD3: credits switches. PASS

- Probe results with each switch off alone:

| Switch off | README changed | About "Built with" | About "How this was made" | `texts.ai` |
|---|---|---|---|---|
| `kit` | yes | gone | kept | kept |
| `claude` | yes | kept | gone | null |
| `emulator` | no | kept | kept | kept |

- With all three off, `licenceFiles` is deep-equal to the default for both itch and electron. It still includes `NOTICE.console-kit` and the fakecore licence (probe output: `licenceFiles equal itch true true true`, same for electron).
- The about HTML keeps every `data-licence` expander (test at `notices.test.mjs:270`).
- All-true and `credits: undefined` give a README byte-identical to the default (test at `notices.test.mjs:244`).
- Mutation: removing the `credit.kit` gate on "Built with" made the M9 about test fail.

## DoD4: no regression. PASS

- Unit: 566 pass, 0 fail.
- Browser: 43 passed (`tmp/verifier-r1-v1/browser.txt`).
- Electron: 6 passed, 3 skipped (`tmp/verifier-r1-v1/electron.txt`).
- All three match the baseline.

## Deviation assessments

### `credits.emulator` near-inertness: acceptable for Stage A, but a real M9 shortfall in "separate switches"

- With `credits.kit=true`, setting `credits.emulator=false` changes nothing anywhere. I confirmed this in the probe: `off: emulator readme changed false`.
- The emulator is named only in two places. One is the licence expander, which must stay. The other is `licenceSentence`, which is kit-supplied and mixes kit and emulator in one sentence.
- So the switch only has an effect when `credits.kit` is also false. In that case it chooses between "This game runs on X." and no sentence.
- The independence M9 asks for is therefore not delivered. It needs a Stage-B kit-contract change that splits `licenceSentence`.
- The builder documented this in `docs/kit-contract.md` and HANDOFF, and the legal side is safe because every licence file ships regardless.
- Verdict: accept for Stage A. Make the Stage-B split an explicit tracked item, and don't describe M9 as fully delivered.

### Null path for `copyright` and `contactEmail`: placeholder path solid, true-null path only partly covered

- The fixture schema rejects null `copyright` and `contactEmail`.
- The doctor test therefore uses placeholders for those two, and the null wording of their messages ("is not set; …") is never executed through a full config.
- Null is exercised in the notices test (`notices.test.mjs:224`, which injects null directly) and in my probe. The about-screen null path was only probed for the same values, not through the real schema.
- `isSet` treats null, undefined, blank and placeholder identically, and the doctor code is a simple ternary.
- A consumer hitting null after the Stage-B schema change should therefore behave the same. This is a test-adequacy gap, not a defect.
- Recommended follow-up in Stage B: a doctor test with a schema that allows null.

## Test-adequacy concerns

1. **Surviving mutation, minor.** Removing the `credit.claude &&` gate in `about-screen.mjs` is not caught by any test (114 pass, 0 fail).
   - The M9 about test only goes through `collectTexts`, which already nulls `ai`, so the about-screen gate is untested.
   - The gate is redundant in the build pipeline, but `renderAbout` is a public page API.
   - Suggested fix: one `renderAbout` test passing `texts.ai` together with `credits.claude=false`.
2. There is no browser or Electron assertion that the real built about screen omits placeholders. Coverage is unit-level only. This is acceptable because the output is a pure function.

## Console neutrality. PASS

- A grep of `placeholder.mjs`, `about-screen.mjs`, `notices.mjs`, `shell-texts.mjs` and `doctor.mjs` for console or emulator facts (NES, Game Boy, Game Gear, binjgb, mastersystem) found only false positives such as "feature" and "licence".
- `placeholder.mjs` has no imports and no console facts.
