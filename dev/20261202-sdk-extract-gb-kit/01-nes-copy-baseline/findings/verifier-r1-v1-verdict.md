# Verifier r1 v1 verdict - 01-nes-copy-baseline

OVERALL: PASS (with concerns below). Evidence in `tmp/verifier-r1-v1/` (manifest-now.txt, measure.log, measure.json not written by tool? see log).

| Row | Verdict | Command / observed |
|---|---|---|
| Original manifest exists, reproducible | PASS | `node tools/manifest.mjs ../itch-io-nes-kit > tmp/verifier-r1-v1/manifest-now.txt`; `cmp` vs `findings/nes-kit-original-manifest.txt` = IDENTICAL, 1095 lines. Original is unchanged. |
| Copy holds source, only deliberate edits | PASS | `node tools/compare-copy.mjs findings/nes-kit-original-manifest.txt tmp/nes-kit-copy`: CHANGED package.json, package-lock.json only; 302 compared, nothing missing. |
| Copy installs | PASS (not re-run) | node_modules present and all suites ran; install not repeated. |
| Suites pass | PASS | Full `node tools/measure-baseline.mjs --out ...` by me: unit 505 tests / 504 pass / 0 fail / 1 skip (280 s); browser 37/37 (86.7 s); electron 9/9, 0 flaky (236 s). All exit 0. |
| Build outputs recorded, deterministic | PASS | Same run: build:single twice both sha256 12255ed3...c4f0 = recorded; itch zip a3c2da9c... and itch-page.md 7db2f97a... match `baseline-build-hashes.txt`. Zip hash reproduced across the builder's build and my rebuild, which is mild evidence the itch zip is deterministic too (builder said unverified). |
| One-command re-measure | PASS | The tool reproduced all counts and hashes from a cold start, including the unit parser fix. |

## Points pressed
(a) 505 vs 488: legitimate. Original `docs/delivery-plan.md` says Train 3 = 488 unit, Train 4 = 505 unit + 37 browser + 9 Electron; README/prd still say 488 (stale docs). The 1 skip is the dev/ folder check, caused by the copy lacking `dev/` (builder's explanation; I did not inspect the test, but the skip is consistent).
(b) The parser fix after the only full run: now validated by my full run; counts reproduced.
(c) `links` flakiness: CONFIRMED and characterised. Three targeted reruns (`npx playwright test --config src/tests/electron/playwright.config.mjs -g links`): fail, fail, pass; failure is `locator.click: Timeout 30000ms`. It passed in my full suite run. So it is a real intermittent failure (~2/3 failing standalone in this VM), not a one-off. The builder's rAF-throttling diagnosis was not independently checked.
(d) Electron zips: the suite's `beforeAll` hard-fails without the mac zip; win zip tests skip ("SKIPPED, NOT PASSED") when absent, so 9 green needs `build:electron:win` too. This contradicts the plan's "do not build" constraint but is justified and disclosed. No zips in `findings/` (find confirmed). Zips (~470 MB) remain in the copy's dist/.
(e) see manifest row: PASS.

## Concerns
1. The Electron `links` test is intermittent here; a later phase must not treat one red as a regression, and "9/9 green" is not a stable claim. Recommend a retry policy in the phase that compares.
2. The plan expected 488; the plan/DoD numbers should be updated to 505/37/9 for later phases.
3. `measure-baseline.mjs` takes ~10 min and does not retry `links`; a flaky red fails the whole script (exit 1).
4. The plan constraint about not building Electron packages was violated out of necessity; plan should be amended.
5. I did not mutation-test the kit's tests (out of scope for a baseline copy); I did not re-run `npm install`.
6. Running measure rebuilt dist/ in the copy (permitted, copy only); hashes unchanged.
