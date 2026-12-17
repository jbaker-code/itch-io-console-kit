# Verdict: 09-stranger-test-docs, round r1, verifier v1

**Overall: PASS, with fixes recommended before the push gate (#2 and #4, small) and a narrowing of the step 4 exclusion.** No FAIL on a DoD row.

## DoD rows

| Row | Result | Evidence |
|---|---|---|
| Stranger test enforces the six steps | PASS (read) | `src/tests/stranger/stranger.test.mjs` steps 1 (no ROM: non-zero exit and a before/after `snapshot` deepEqual, before and after `init`), 2-3d (neutral `makeRom`, `build all`/`check`/`itch verify`/`electron test` each `status === 0`), 4, 5 (build.json and release exclude `trailer.mp4`, `extras/notes.txt`), 6a/6b (hash snapshot of pre-existing files, existing `dist` script kept). Not weakened except where noted under #5. Uses the Fixture Pocket kit. |
| Isolated, real stranger, df-gated, cleans up, not in `npm test` | PASS (read) | `stranger-env.mjs`: `npm pack` of SDK and fixture kit, `npm install --offline <tarball>` into an empty project (a real install, not a symlink; only the optional packagers are symlinked in, offline, same pattern as `build-fixture-zips.mjs`, disclosed). Scratch only via `scratchDir(SDK_ROOT,'stranger',id)`, child `TMPDIR` inside the run. `diskGate()` at 3 GB with a 5 GB warning. Cleanup is `fs.renameSync` to `stranger/safe-to-delete/` (no rm). `package.json` `test` is `node --test src/tests/unit/`; `test:stranger` is separate. I did NOT re-run the suite (7.9 GB free, builder's two measured runs 58 s/105 s, ~480 MB). |
| Step 4 has a real floor | PASS | `assert.ok(zips.length >= 2)` and `scanned > 20 && texts > 10` before the empty-hits assert. Builder reported 572 entries, 28 texts, 3 zips. |
| M7 pin by tag + CHANGELOG | PASS | `CHANGELOG.md` exists (Unreleased kit-polish entry plus 0.1.0); README lines 45-61 give `#vX.Y.Z` for the core and for the kits. |
| N8 `file:` gotcha | PASS | README "Linking a local checkout" (line ~71 "Go back to the tag before you commit"), `docs/technical.md`. The `npm ls` "invalid" claim is honestly marked unverified. |
| Five docs match code | PASS with nits | Spot-checked: config stack and `paths.*` (kit-contract s19, matches `config.mjs` `loadConfig(dir,{projectRoot})` at line 168), manifest-only `storagePrefix` (kit-contract line 58, 262-276), `init` field and `sample` (s20, `SUITE_TABLE` line 394), touch auto-show (line 184), "never a fallback" for `example/` (line 23). `docs/testing.md` counts 608 / 50 / 7+3 match my runs. Stale wording grep: the named spots are cleared. |
| No regression | PASS | `npm test` is unit only: `ℹ tests 608 / pass 608 / fail 0`, 97 s. `npm run test:browser`: `50 passed (32.9s)`. `npm run test:electron`: `7 passed`, 3 skipped (14.4 s). Baseline matches. |

The builder's `electron.spec.mjs` fix is sound: line 54 now `loadConfig(GAME, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT })`, the same shape the build passes (`config.mjs:168` signature), and the electron suite is green after it. Outside the stated write list but justified (an SDK file consumers run, CLAUDE.md "fix gaps in the SDK").

## Finding #5 adjudication (the key one)

I reproduced it. Fixture kit copy with an SDK symlink, `init`, a ROM, `title` set, everything else left as `init` wrote it, `build single`. The built `stranger-game.html` carries this in its `console-kit-config` block:

`"shareUrl":"https://\u003citch-user>.itch.io/\u003cslug>"`, `"copyright":"Copyright \u003cyear>, \u003ccompany>."`, `"contactEmail":"\u003ccontact-email>"`.

Ruling: **a real, minor leak, not an acceptable "code comment" exclusion as the suite words it.** The shipped file does contain `<placeholder>` data (not a comment; the `<contact-email>` comment in `placeholder.mjs` is not in the HTML, `grep` finds only the escaped config values). It is inert to a player: the about screen guards on `isSet` (`about-screen.mjs:71-73`) and I did not see it rendered, so M4's player-visible promise holds. But it is visible in view-source and to anything reading `window.__consoleKit`, and the DoD says search all of `dist/` for a leftover placeholder. The cause is that `init` seeds the cfg with the fixture schema's placeholder strings and the SDK embeds them as given (the kit-side flip to null is Stage B per build-plan). The exclusion is honest and commented, but it is broader than needed and turns the "no leftover placeholder" claim into "no leftover placeholder outside code".

Recommendation (not a gate blocker): either strip or null the placeholder-valued metadata keys when embedding the config (SDK, console-neutral, small), or narrow the stranger exclusion so it exempts only the known metadata keys inside the embedded config block and still fails on any other `<marker>`. At minimum the CHANGELOG/testing doc should say the embedded config still carries them. The asar I did not unpack (the shell comment claim is plausible, source only, no real data).

## Severity of #2, #3, #4

- **#2 `config set` on the `init` file: reproduced, FIX BEFORE THE PUSH GATE.** `init` then `config set title=X` printed `unknown key "_comment"` and `itch-io-kit.cfg not written`, exit 1. The file's own `_comment` says "A leading underscore key like this one is ignored", so it contradicts itself, and `config set` is the first command the doctor and README steer a stranger to (`fixture-itch config set contactEmail=...`). This is a first-run trap on the headline path. The suite sidesteps it by hand-editing and records a `todo`, which is honest, but a todo is not a fix.
- **#4 placeholder `<Product Name>` title: reproduced, FIX BEFORE THE PUSH GATE (small).** With the starter title `doctor` reports 27 ok, 6 warnings (desktop scheme, itch-listing, contact-email, copyright, share-url, text-placeholders) and no title warning; the title is the one placeholder that kills a build, late (after six stages). A `title-set` doctor check, like the M4 ones, is cheap. Without it the doctor is silent on the one placeholder that matters most.
- **#3 `itch verify` check 4 needs `<W>`/`<H>`: DEFER.** By design ("stays a placeholder"), `itch verify` fails with a clear message and the doctor already warns on the listing's 44 placeholders. A `defaultEmbed(kit)` fill is a nice-to-have. I did not run check 4 end to end after a full build (kept disk use low); the reproduced part is that the listing carries `<W>`/`<H>` and the doctor flags the listing.

## "Left alone" stale spots

- `doctor.mjs:636` `sourceText` has an unreachable `example:` branch: dead code, harmless, DEFER.
- `src/tools/electron/electron-router.mjs:283` usage text says "the game is game/ or example/, as for the build": a false printed sentence (example is never a fallback now). Trivial one-line fix; defer is acceptable but cheap to fold in with #2/#4.
- `src/tools/dispatcher.mjs:40` `config` blurb says `build-config.json: walk, init, get, set, schema, docs`: stale (the default file is now `itch-io-kit.cfg`), minor, DEFER.
- `src/tests/unit/electron.test.mjs:512,528` comments still say "game/ or example/": test comments only.

## Voice scan

No hits for the usual LLM-isms (delve, leverage, seamless, robust, comprehensive, crucial, streamline) or em dashes in the CHANGELOG, README or technical.md. One nit: the CHANGELOG says "Jason's habits" in a changelog otherwise in first person ("I'd call it"); a consumer reading it doesn't know who Jason is. Minor.

## Test adequacy

Step 4's sentinels and placeholder scan are real but the exclusion (#5) means the embedded config is unchecked. Steps 1 and 6 have no mutation run (builder says so); I did not run one either (cost). The `config set` todo test is a good pattern: it will go green when #2 is fixed.

## Cleanup and cost

Disk 7.9 GB before and after. My scratch (460 KB) is in `tmp/verifier-r1-v1/scratch-moved`. No product source touched. The builder's `$TMPDIR/itch-io-console-kit/stranger/safe-to-delete/` (about 2 GB) is still there for Jason to clear.
