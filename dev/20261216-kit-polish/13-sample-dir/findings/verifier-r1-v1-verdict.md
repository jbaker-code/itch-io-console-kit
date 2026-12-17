# Verdict: verifier r1 v1 (13-sample-dir)

OVERALL: PASS

| Row | Result | Evidence |
|-----|--------|----------|
| `npm test` | PASS | tests 652, pass 652, fail 0, skipped 0 (63 s) |
| `npm run test:browser` | PASS | 55 passed (baseline 55) |
| `npm run test:electron` | PASS | 7 passed, 3 skipped (baseline). `pretest:electron` built the mac arm64 fixture zip (114.8 MB); spec using `OWN_EXAMPLE = path.resolve(resolveSampleDir(KIT_ROOT))` ran green |
| `npm run test:stranger` | PASS | 11 tests, 11 pass, 0 fail |
| (a) no stray literal | PASS | `grep -rnE "(join\|resolve)\(.*'example'" src` outside tests: only `layout.mjs:14,16` (the resolver) and `config-router.mjs:244`, which is the `--example` option name passed to `one(opts,'example')`, with the default routed through `resolveSampleDir` |
| (b) exports map | PASS | `resolveSampleDir` is absent from `package.json` |
| Four sites routed | PASS | sample-router:41, config-router:244, doctor:75, electron.spec:54 (electron-router has no path literal, only the env flag) |
| (c) backward compat | PASS | `example/` still at root; all suites above green |
| Both layouts proven | PASS | `resolve-sample-dir.test.mjs`, 5 tests (example only, src/example only, both, neither, sample refusal). It ran inside the 652 green. |
| (d) neutral | PASS | no NES/GB/GG/binjgb words in layout, doctor, sample-router or config-router |
| (e) docs | PASS | kit-contract lines 23 and 522, CHANGELOG line 7 and testing.md line 11 describe the chain and the 647 to 652 count. CHANGELOG says "none of the three has yet" moved, so it does not overclaim. |

## Notes and concerns
- The task named `npm run build:electron:mac`. That script does not exist in this repo (npm "Missing script"). `npm run test:electron` runs `pretest:electron`, which builds the fixture zips including the mac one, so the Electron spec was fully exercised. Disk was 14 GB free before and after, so no sweep was needed.
- Optional mutation not done. I was told not to edit production code, and the test-writer already recorded a RED run for the fallback mutation.
- No flakes seen.
- The `electron.test.mjs:549` pin held, because the unit suite is green.
