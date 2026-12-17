# Verifier r1 v1 verdict — 10-romzip-licenses

**Overall: PASS.** Every DoD row held under real builds and mutation. No FAIL. Concerns are minor (below). Raw logs are in `tmp/verifier-r1-v1/`.

## Row 1 — ROM zip target exists and is wired: PASS

Method: `npm run test:stranger` does a real `build all` (it spawns the `build rom` step) on the Fixture Pocket kit installed from packed tarballs. I then ran `unzip -l` on the real output in the run folder under `$TMPDIR/itch-io-console-kit/stranger/safe-to-delete/`.

```
dist/rom/stranger-game-rom.zip: HOW-TO-RUN.txt, game.fix, licenses/LICENSE.txt, licenses/NOTICE.txt, licenses/NOTICE.console-kit.txt, licenses/LICENSE.fakecore.txt
```

`releases/0.1.0/rom/stranger-game-rom.zip` also exists, so release owns and copies it. `names.mjs` (`romZip`), `output-set.mjs` (own set, `isOutput`, `structuralOutput`) and the `rom-zip` step in `planSteps` (`build rom`) are all registered. Stranger step 5 passed: the unrelated file is still foreign while the ROM zip is not. I did not run `build rom` as a standalone verb. It is covered only through `build all`'s spawn of it.

## Row 2 — How-to-run note neutral, with a kit hook: PASS

The real `HOW-TO-RUN.txt` was read: title, "plain Fixture Pocket ROM file", emulator and real-hardware lines, "licenses folder". `kit.name` is interpolated from the manifest. A grep of `rom-zip.mjs` and `notices.mjs` for NES/Game Boy/Game Gear/flash-cart/emulator names found nothing console-specific. "flash cartridge or a ROM loader" is generic wording. `define-kit.mjs:119` validates `texts.romHowToRun` (absent or a string). The unit test rejects `''` and `7`. The hook is appended after the default text, and `docs/kit-contract.md` §8 documents it.

Minor: the hook text is `.trim()`ed, so "verbatim" is true except for surrounding whitespace. This is cosmetic.

## Row 3 — licenses/ in every shipped output: PASS (Windows unverified, as the builder said)

- **itch zip:** no loose licence file. Root is `index.html`, `README.txt`, `privacy-policy.txt`. Everything else is under `licenses/`, and `licenses/NOTICE.console-kit.txt` ships.
- **mac-arm64 Electron zip:** `grep -iE '(licen|notice|copying|ofl)' | grep -v /licenses/` returned nothing. `licenses/` holds NOTICE.console-kit, NOTICE, LICENSES.chromium.html, LICENSE.electron.txt, OFL, LICENSE and LICENSE.fakecore.
- **ROM zip:** see Row 1.
- **Windows:** the unit test at `rom-zip.test.mjs:91-120` is real. It plants a loose `LICENSE.electron.txt` next to the exe and asserts four things: the content landed in `<app>/licenses/`, the original is gone from beside the exe, the missing chromium file is taken from the Electron zip, and nothing is loose in the folder root. It can fail. I did not cross-build Windows, so the real electron-builder layout is still **unverified**, as the builder stated.

## Row 4 — ROM zip stranger-clean: PASS (mutation-tested)

Stranger step 4 asserts the ROM zip is found, scanned, and contains `HOW-TO-RUN.txt` and `licenses/NOTICE.console-kit.txt`. It also asserts no loose licence file in the itch or ROM zip.

- **Mutation B:** I changed the default note's "To play it:" line to "To play it: mail <contact-email>". `test:stranger` went red (exit 1, 10 pass / 1 fail). The failing step was 4, with exactly `rom/stranger-game-rom.zip!HOW-TO-RUN.txt: placeholder <contact-email>`. Restored; md5 is back to the original.
- **Mutation A (unit):** I changed `entries.push({ name: f.zipPath … })` to use `f.name`, so the licences sit loose in the root. `rom-zip.test.mjs` went red on the contents test (4 pass / 1 fail). Restored.

The scan covers the ROM zip, and both pinning tests can fail.

## Row 5 — No regression: PASS

| Suite | Result |
|---|---|
| `npm test` (unit only; `package.json` `test` is `node --test src/tests/unit/`, not unit + browser + electron as the plan's wording implies) | 616/616, run **3 times**, all exit 0 |
| `npm run test:browser` | 50 passed |
| `npm run test:electron` | 7 passed, 3 skipped (non-host zips) |
| `npm run test:stranger` | 11/11 (116 s), before mutation; after restoring the file I did not re-run it |

The builder's unexplained 2-failure flake in the `itch-cli`/images tests did **not** reproduce in three full unit runs. It stays unexplained, and I can't rule it out. I note that the stranger suite and the browser build ran between the unit runs, with no failures.

## Concerns (none blocking)

1. A flake that was seen once and not explained should stay on the watch list. A load-ordering bug can't be excluded from three green runs.
2. The Windows layout is unverified. The unit test is sound but simulates electron-builder. The settling command is `<command> electron build --os win`, then `unzip -l`.
3. No test calls `build rom` as a verb on its own. It is exercised only through `build all` and stranger.
4. Deviation 1 (the `itch-verify.mjs` touch) is justified by the necessity the builder gave. A "licenses/ allowed" check exists in `itch-cli.test.mjs`. I did not mutation-test that one.

## Housekeeping

Nothing under the project was deleted. `rom-zip.mjs` is restored (md5 `5e15ef1b…` matches the original), with a backup at `tmp/verifier-r1-v1/rom-zip.mjs.orig`. The mutated stranger run folder was moved into `$TMPDIR/itch-io-console-kit/stranger/safe-to-delete/`. Disk was 14 GB free throughout, so no scratch pressure.
