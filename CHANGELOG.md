# Changelog

What changed in `@jbaker-code/itch-io-console-kit`, newest first. There are no tags: a kit tracks the head of `main` (see "Track `main`" in [README.md](README.md)), and its `package-lock.json` holds the commit until the next `npm update`. So read the newest entry here, the "Breaking" part first, before you run `npm update`. Entries are dated, not numbered.

## The sample folder can live under `src/` (2026-12-17)

The core finds a kit's sample game at `example/` or at `src/example/`, so a kit can ship its sample in the published tarball. `resolveSampleDir(kitRoot)` in `src/build/layout.mjs` returns `<root>/example` if it exists, else `<root>/src/example`, else `<root>/example` (so the "no example" error still names the old path). If both exist, `example/` wins. The `sample` verb, the `--example` default of `config`, the doctor's check for the kit's own example and the Electron spec all use it. Nothing in a kit has to change: a kit that keeps `example/` at its root behaves as before, and no manifest field was added. This is what lets a kit move the folder, and none of the three has yet. Five new tests in `resolve-sample-dir.test.mjs` (647 to 652 unit tests). See [docs/kit-contract.md](docs/kit-contract.md) section 20.

## Batched core round for the three kits (2026-12-17)

The gaps the NES, Game Boy and Game Gear kits each hit, fixed once in the core. Console-neutral, each with a test. One behaviour change to read before you update.

### Breaking, and what to do about it

- **`rom check --game <dir>` now reads that folder's legacy `build-config.json`, and a folder that has one while the project has an `itch-io-kit.cfg` is an error.** It used to ignore the folder's file for `verify.romCheck.presses`. Now the schedule comes from it, and having both files stops with the both-files error (exit 1), the same rule `build single --game` already had. A test that runs `rom check --game <dir>` on a game folder with an old `build-config.json` while the project has a config file needs a legacy-free folder, or the old file moved into `itch-io-kit.cfg`.
- **Kits go red until they adapt.** The built page no longer carries source comments, so a kit's stranger allow-list that pins a hit count for the placeholder words now sees zero, and a single file a kit committed no longer matches a rebuild. Rebuild it, and drop the allow-list entries.

### Fixed

- **The single file ships no source comments.** The inliner strips every `//` and `/* */` comment from the folded modules, except a `/*!` banner and a block holding `@license` or `@preserve`. A one-word comment in the console-kit `storage.mjs` and others that leaked "one-hundred-squares", `<contact-email>`, `<itch-user>` and `<placeholder>` into every built page are gone with the rest, and the fixture's single file is 260598 bytes, was 301263. A check that the code is the same before and after throws an `InlineError` naming the file if the strip ever misreads a token. See [docs/technical.md](docs/technical.md).
- **`rom check` has a default schedule that fits the console.** The fixed `start@60,a@60` is now derived from the adapter's buttons: tap Start when there is one, then the first action button in the pad's order. A console with no Start gets only the action tap. The order is still `--presses`, the game's `verify.romCheck.presses`, the kit's, then the default. `DEFAULT_PRESSES` is still exported.
- **`<command> electron test` honours a `paths.game` set in `itch-io-kit/itch-io-kit.cfg` or the environment.** The spec read only the project-root file. `layeredConfig` and `layeredPaths` in `src/tools/lib/router-kit.mjs` are the shared calls now.
- **The touch pad wraps its Select/Start row on a narrow screen.** At 520 px wide or less the centre group moves to its own row above the d-pad and the action cluster, so nothing passes the screen edge (the NES kit measured it 6 px over). Wider screens are unchanged.
- **`rom check` and `build all` write their scratch under the OS temp folder**, in `<os.tmpdir()>/<project folder>/rom-check/<slug>/` and `.../builds/build-<time>/`, not the project's `tmp/`. The last line of `build all` prints the full path of the log folder, and the stranger test reads that folder instead of guessing the newest one.
- **Wording that still named `build-config.json` first now names `itch-io-kit.cfg` first**, in the config guide, three doctor messages, the `release` and `config` help, the dispatcher help and the game-folder errors. The old file is described as the one `--game` still reads.

### Added

- **`config where paths.<name>` prints a `resolves to` line** with the project-relative folder the value points at, and `--json` has a `resolved` field. The raw value is unchanged.

## Core patch for the first kit (2026-12-17)

Seven gaps the NES kit hit while it was brought onto Stage A. Console-neutral, each with a test. One of them is breaking.

### Breaking, and what to do about it

- **`<command> electron test` checks `paths.game`, not `example/`.** In a kit's own repo the suite used to default to `example/` without saying so. Now it checks the game folder the build uses. A kit that leaned on the old default passes `--sample` (the kit's `example/` game) or fills `paths.game`. `--sample` and `--game <dir>` together are a usage error. The SDK's own fixture run is unchanged.

### Added

- **A split licence sentence.** `texts` takes an optional pair, `licenceSentenceKit({ harnessVersion })` and `licenceSentenceEmulator({ emulatorLabel })`. Each half shows under its own switch, `credits.kit` and `credits.emulator`, so `credits.emulator` now works on its own. `texts.licenceSentence` stays required, but only when the pair is absent. Giving one half without the other is an error. A kit with only `licenceSentence` renders exactly as before.
- **`verifyKit` checks `pad.touch`, `init` and `init.icon`**, each only when the field is present: `pad.touch` names only buttons the adapter has, `init.about` and `init.privacy` are strings or null, `init.icon` is a `.png` or `.svg` that exists under the kit root. These run in a kit's own test, never at load, so no kit fails to start.
- **`strangerEnv({ kitDir, command, filesList, projectRoot })`** in `src/tests/stranger/lib/stranger-env.mjs`. A kit's own stranger test packs and installs itself the way the SDK's fixture kit does. The fixture exports are thin wrappers over it.

### Fixed

- **`romCheck.presses: null` is accepted** in the manifest. It meant "the SDK's default schedule" all along, but the check refused it.
- **This file now ships.** `CHANGELOG.md` was missing from `package.json` `files`, so the installed package had no changelog.

### Not done

- **`--game <dir>` still reads only a legacy `build-config.json` for per-game settings**, not an `itch-io-kit.cfg` in the game folder. That is a config precedence change and wants its own round.

## Kit polish, Stage A (2026-12-16)

Everything below came out of the first outside consumer's notes on the NES kit, and the epic that answered them (`dev/20261216-kit-polish/`). Stage A, the SDK half. The three kits catch up in Stage B.

### Breaking, and what to do about it

- **A project's files now live in one folder, `./itch-io-kit/`.** `game/`, `dist/` and `releases/` moved under it by default (`itch-io-kit/game/`, `itch-io-kit/dist/`, `itch-io-kit/releases/`). Each can be moved on its own with `paths.root`, `paths.game`, `paths.dist` and `paths.releases`. An old `game/` folder that holds the ROM is still found (the doctor warns `paths-legacy-layout`), but `dist/` and `releases/` are new places, so a kit's tests and scripts that name `dist/` need the same change.
- **An empty game folder no longer builds the kit's `example/`.** `resolveGameFolder` used to fall back to it, quietly. Now the build says the ROM is missing. A kit's own tests that want the example pass `--game example`, or call the new `<command> sample`.
- **`shell.storagePrefix` is read from the kit manifest, nowhere else.** The Electron test used to hard-code `console-kit` and failed 6 of 6 for every real kit (they pass their own prefix to `boot()`). It reads `kit.shell.storagePrefix` now. A kit that passes a literal to `boot()` should import the same constant its manifest uses.

### Added

- **A ROM zip, `<command> build rom`.** `dist/rom/<slug>-rom.zip` holds the raw ROM, a short `HOW-TO-RUN.txt` and a `licenses/` folder, for a plain download on itch.io. `build all` runs it after the itch zip, and it is a recognised output (listed, released, scanned by the stranger suite). The how-to-run text is neutral; a kit can add a console-specific blurb with the optional `texts.romHowToRun`.
- **A layered config file, `itch-io-kit.cfg`.** Five rungs, highest first: `ITCH_IO_KIT_*` environment variables, `./itch-io-kit.cfg`, `./itch-io-kit/itch-io-kit.cfg`, `~/.itch-io-kit/itch-io-kit.cfg`, then the defaults (the kit's `configDefaults` over the SDK's). Objects merge key by key, scalars and arrays replace. `<command> config get`, `set` and `where` (which rung and file a value came from). The old `build-config.json` is still read, and having both files is an error that names them.
- **`<command> init`.** Run as `npx <command> init`. Writes `itch-io-kit.cfg`, the `itch-io-kit/` folder with starter `about.md`, `privacy-policy.txt`, `itch-listing.md` and a placeholder icon, and `.gitignore` lines. It never overwrites a file and never touches `package.json` unless you pass `--with-scripts`. `--dry-run` prints what it would do. The starter text and icon come from the kit's new optional `init` field.
- **`<command> sample`.** Builds the kit's own `example/` into `sample/dist/`. For working on a kit, refuses to run from a consumer project.
- **`romBuild` and a `rom` path.** `romBuild` is a command `build all` runs first (it stops the build if it fails), and `rom` can name a file outside the game folder, which is copied in.
- **`credits.kit`, `credits.emulator` and `credits.claude`.** Switches for the credit text in the about screen and the README. The licence files stay in every zip either way. What each switch hides is in [docs/kit-contract.md](docs/kit-contract.md) section 8.
- **Screenshots from the game.** `itch.screenshots[]` in the config, any number of `{ name, steps, caption }`, ahead of the kit's per-slug scenes. `verify.titleFrame` and `verify.romCheck.presses` let a game say when its title screen takes Start.
- **Touch controls.** An on-screen pad that shows by itself on a phone or tablet (never on a desktop browser or in the Electron app). `features.touchControls: false` turns it off for a build, and the player has an on/off toggle in the controls overlay. A kit can supply `pad.touch` for a better layout than the generic one.
- **The stranger test.** `npm run test:stranger` packs the SDK and the fixture kit, installs them into an empty project and walks the six steps the first consumer found broken. Not part of `npm test`: it takes a minute or two and half a gigabyte of disk.

### Changed

- **Licence files live in a `licenses/` folder.** The itch zip, the desktop zip's folder and the new ROM zip carry `LICENSE.txt`, `NOTICE.txt`, `NOTICE.console-kit.txt`, the emulator's licence, `OFL.txt` and the game's own licence under `licenses/`, not loose in the root; the README says so. On Windows, Electron's own two licence files move from beside the exe into `<app folder>/licenses/`. The itch zip is no longer entirely flat (`licenses/` is the one folder), so a kit's own check that counts zip entries or expects flat names needs the `licenses/` prefix.
- **Unset metadata is left out, not printed as a placeholder.** A `<contact-email>` or `<copyright>` that was never filled in no longer shows in the about screen or the README, and the doctor warns the developer instead (`copyright-set`, `share-url-set`, `contact-email`). 34 doctor checks now, was 31.
- **`build all` and `release snapshot` own only what the build made.** The build record used to list every file under `dist/`, and the release copied every file it did not recognise (a trailer, a prototype ROM). Now an unknown file is left where it is and listed as ignored.
- **`itch verify` check 3 only fails on a crash, a console error or a page error.** "The picture did not change after Start" is a note on a passing check.
- **The starter `itch-listing.md` is neutral.** Developer-specific habits, the pre-answered AI disclosure and the private convention paths are gone. The run commands are the kit's own (`npx <command> itch listing`).
- **`touchControls` is a real switch.** The doctor no longer warns about it, and still warns about `gamepad`, `runtimeRemap` and `saveStates`.

### Fixed

- `electron test` read the ROM name, not the project's `itch-io-kit.cfg`, so a project with a configured title looked for a zip that was never built. It passes `projectRoot` to `loadConfig` now (found by the stranger test).
- `<command> config set` works on the `itch-io-kit.cfg` that `init` wrote. A leading-underscore key (`_comment`) is ignored by the validator and kept when the file is written (it used to fail with `unknown key "_comment"` and write nothing).
- The doctor warns `title-set` when `title` is unset or still the starter's `<Product Name>`, which used to surface only late in the Electron build.
- The built page's embedded config no longer carries unset or `<placeholder>` `copyright`, `contactEmail` and `shareUrl`, so view-source and `window.__consoleKit` show none. The stranger test's step 4 now scans the built `.html` too instead of leaving out all code.
- The `electron test` usage text no longer says the game is `game/` or `example/`.

### Known gaps

- `itch verify` check 4 fails on a fresh `init` until the embed width and height in `itch-listing.md` are filled in (the listing leaves them as `<W>` and `<H>` on purpose).
- Touch controls are checked in Chromium with real touch input. Real iOS Safari over plain http is **(unverified)**: open the single file from an iPhone over the LAN, start, hold the d-pad and an action together, rotate.

## 0.1.0

The console-agnostic core extracted from the NES kit: the browser shell, the single-file build, the itch.io zip, the unsigned Electron apps, the doctor and the CLI factory. Used by the NES, Game Boy and Game Gear kits through a `file:` path.
