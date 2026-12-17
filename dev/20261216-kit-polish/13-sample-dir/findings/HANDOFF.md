# HANDOFF builder r1 (13-sample-dir)
- Resolver `resolveSampleDir(kitRoot)` in `src/build/layout.mjs` (build-side so doctor can import it; tools import it too; NOT in package.json exports). example/ first, then src/example/, else example/ (error phrasing).
- Routed: sample-router.mjs, config-router.mjs (--example default), doctor.mjs isKitExample, src/tests/electron/electron.spec.mjs OWN_EXAMPLE (the CONSOLE_KIT_SAMPLE consumer). electron-router.mjs has no literal path (only the env flag; its comment says example/, left alone).
- Edited existing test: `src/tests/unit/electron.test.mjs:549` regex pinned the literal `OWN_EXAMPLE = path.resolve(KIT_ROOT, 'example')`; now pins `path.resolve(resolveSampleDir(KIT_ROOT))`.
- Scratch proof: temp root with only src/example/ -> returns <root>/src/example; nonexistent root -> <root>/example.
- `npm test`: 647 pass, 0 fail. Electron/browser/stranger suites NOT run by me (spec change is only exercised there).
- Not done (for test-writer/documentarian): Fixture Pocket both-layouts test, docs (kit-contract, source-layout? no new file, CHANGELOG, CLAUDE.md status, testing.md). dev-router.mjs:13 comment left (says pass --game <kit>/example; still true).

# HANDOFF test-writer r1
- Added `src/tests/unit/resolve-sample-dir.test.mjs` (5 tests): resolveSampleDir with only example/, only src/example/, both (example/ wins), neither (returns <root>/example, creates nothing); plus the `sample` verb in a scratch Fixture Pocket copy with example/ renamed aside -> exit 1, stderr names `<resolved>/example does not exist` and "the kit has no example game" (no build spawned). Scratch roots under scratchDir(SDK_ROOT,'resolve-sample-dir'). The delete audit forbids a bare rmSync, so the test renames rather than deletes.
- Mutation check: inserted `return path.join(kitRoot,'example');` at the top of resolveSampleDir -> the "only src/example/" test went RED (4 pass / 1 fail); reverted (layout.mjs restored, verified).
- `npm test` after additions: 652 tests, 652 pass, 0 fail, 0 skipped (baseline 647 + 5).
- NOT run by me: Electron/browser/stranger suites. The `electron.spec.mjs` OWN_EXAMPLE change and `electron.test.mjs:549` pin still need the Electron suite run by the verifier.
- No production bug found.

# HANDOFF documentarian r1
- Edited: `docs/kit-contract.md` (tree row line 23 and section 20 `sample` paragraph: fallback chain, `example/` wins, no manifest field), `CHANGELOG.md` (new 2026-12-17 entry above the batched round; says it enables a move, none of the kits has moved yet), `docs/testing.md` (647 to 652, 59 to 60 files, three places), `docs/source-layout.md` (layout.mjs row, unit file count 60 with the new test file), `CLAUDE.md` (one phrase in the status line). `docs/technical.md` untouched: it does not enumerate layout.mjs exports and its `example/` mentions describe the fixture.
- Verified: `node --test src/tests/unit/resolve-sample-dir.test.mjs` 5 pass; scratch roots via `resolveSampleDir`: only src/example gives `<root>/src/example`, both gives `<root>/example`, neither gives `<root>/example`; `npm test` 652 tests, 652 pass, 0 fail, 0 skipped; `ls src/tests/unit/*.test.mjs | wc -l` is 60.
- Not verified (unverified): browser, Electron and stranger counts left as recorded; the verifier re-runs Electron (`npm run test:electron`).
