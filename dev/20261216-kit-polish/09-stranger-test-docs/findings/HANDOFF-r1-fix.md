# HANDOFF r1 fix (bug-fixer)

1. #2 `config set` on an init file: `src/build/config.mjs` `flattenConfig` skips leading-underscore keys (validation), `orderLikeSchema` keeps them first (so `serializeConfig` preserves `_comment`). The stranger `todo` is now a real test (passes). Unit test in `config.test.mjs`.
2. #4 `title-set` doctor check (warn, `isSet`). Null titles are filled from the ROM name by `resolveConfig`, so only a placeholder warns. Test in `doctor.test.mjs`; example report is now 34 ok.
3. #5 `single-file.mjs` drops unset/placeholder `copyright`, `contactEmail`, `shareUrl` from the embedded config. Stranger step 4 now scans the embedded config of every built .html (unescaped), asserts it saw >= 2; `.html` as a whole is not scanned (`<!doctype html>` matches the marker rule). Unit test in `single-file.test.mjs`. CHANGELOG, docs/testing.md updated.
4. electron-router usage text reworded.
5. CHANGELOG "Jason's habits" -> "Developer-specific habits".

Results: npm test unit 611/611, browser 50, electron 7 passed 3 skipped, test:stranger 11/11. No mutation run on the new step-4 config scan (unverified).
