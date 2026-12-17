# HANDOFF r1 fix — 07-init-sample-listing

1. DoD2: `src/tools/init/init-router.mjs` now looks for the legacy `build-config.json` in the project root, `paths.game` and the old `<project>/game/`, and passes the first hit to `planInit`, which skips the cfg with the existing "old settings file" message. Test: `init-sample.test.mjs` "a build-config.json in the game folder (new or old layout) also blocks the cfg…" (also runs `config get title` → `Old` in the new layout).

2. Null title: `src/build/init.mjs` writes `"title": "<Product Name>"` in the starter cfg when the default is null, and fills the starter listing from a config where null title/slug/version become `<Product Name>`, `<slug>`, `<version>` (slug also printed "null" in the listing URL and zip name). Chosen over changing `fillTemplate` because it stays inside init and leaves `itch listing --init` untouched. Test: "the starter cfg and listing show a <Product Name> placeholder, never the word null".

Suites: unit 599 pass / 0 fail (597 + 2); browser 43 passed; electron not run (nothing it exercises was touched).
