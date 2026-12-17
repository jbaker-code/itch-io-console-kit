# Verifier r1 v1 verdict: 06-storage-prefix (M6)

Overall: PASS, with one non-blocking concern (the dead config key, ruled below).

## DoD1: manifest field and default: PASS

`src/kit/define-kit.mjs:128` validates `shell.storagePrefix` (`/^[A-Za-z0-9._-]+$/`) and line 146 defaults it to `console-kit`. The new unit test `define-kit.test.mjs:98` covers all three cases: omitted gives `console-kit`, the fixture gives `fixture-itch`, and `'a b:'` and `5` throw `KitError` naming storagePrefix. `npm run test:unit` gave tests 587, pass 587, fail 0.

## DoD2: page and test share the manifest prefix: PASS

`electron.spec.mjs:58` is `${kit.shell.storagePrefix}:${config.slug}:ui:v1`, with no literal. The fixture defines one `STORAGE_PREFIX` constant, used by `kit.mjs:45` and by all three `shell/entry*.mjs` files, which pass it to `boot()`. `boot.mjs:97` builds the same `${storagePrefix}:${slug}:` prefix. `boot.mjs` was not changed, which is correct.

## DoD3: save test passes with a non-console-kit prefix: PASS

`npm run test:electron` gave 6 passed, 3 skipped. Test 2 is "save: the volume choice survives a quit and relaunch…" and it passed. The fixture saves under `fixture-itch`.

The test pins the key. Line 143 reads `localStorage.getItem(UI_KEY)` and expects `{volume:0.5}`. With a mismatched key it would get null, and `toEqual` would fail. Line 167 expects `{}`, so a wrong key would fail there too. I reasoned about this and did not mutate source, because the hard rule forbids leaving source mutated. This is a code-reading argument, not a run.

## DoD4: no regression: PASS

| Suite | Result |
|---|---|
| unit | 587 pass, 0 fail |
| browser | 43 passed |
| electron | 6 passed, 3 skipped |

That matches the baseline, with the one new unit test. Disk was 12 GiB free before the electron build. Logs are in `tmp/verifier-r1-v1/` (`browser.log`, `electron.log`).

## SDK neutrality: PASS

The SDK default stays `console-kit` in `define-kit.mjs` and `kit-config-defaults.json`. `fixture-itch` appears only under `src/tests/`. I grepped `src/build`, `src/electron`, `src/itch` and `src/tools`. Nothing outside `base-schema.mjs` and the defaults JSON mentions `storagePrefix`.

## Two-sources ruling

Real consumer trap, but small and cheap. Recommendation: fix now (a small follow-up), and do not leave it at documentation alone.

Evidence that the config key is dead:
- The grep above shows nothing in `src/` reads `config.shell.storagePrefix`. It is declared in `base-schema.mjs:52` and `kit-config-defaults.json:28`.
- It is validated and settable by `itch-io-kit config set` and the `ITCH_IO_KIT_SHELL_STORAGE_PREFIX` env var, so it looks live.
- A consumer who sets it sees no change in their save namespace. Nothing warns them. That is a silent no-op knob.
- The docs sentence in kit-contract §9 admits this, but a consumer reading `config list` never sees that sentence.
- Documentation alone is not enough. The risk of changing the prefix is orphaned saves, which is a reason to keep it out of consumer config, not a reason to leave a no-op knob that implies it works.

Fix: remove the key from the config layer, so the prefix is manifest-only. It is the config owner's job, because it is out of Phase 06's bounds.

Touches:
- `src/build/base-schema.mjs`: drop the line-52 row, and drop `shell.storagePrefix` from the header comment on line 6.
- `src/build/kit-config-defaults.json`: drop the `shell.storagePrefix` entry. If the `shell` block is then empty, drop the block.
- `src/tests/unit/kit-config.test.mjs`: lines 140, 197, 217 and 233-234 reference it. Update the key list and the assertions.
- `docs/kit-contract.md`: §19 line 506 and the §9 sentence on line 278.
- `docs/source-layout.md:47`: drop the mention.

Defer is acceptable only if this phase is the last before consumers get the config verbs, and it is not. Phase 02 already shipped `config set`, so fix it before publish.

## Other notes

- No tests were harmed. No product source was mutated, and nothing was run with git or rm.
- Stage B note (builder's): each kit must put its prefix in `console.mjs` and import it in both `kit.mjs` and `entry.mjs`. Nothing in the SDK enforces that the two agree. A kit that sets the manifest prefix but forgets to pass it to `boot()` would silently save under `console-kit`. A possible future `verifyKit` or doctor check would catch that. This is a low-severity test-adequacy gap and not a blocker.
