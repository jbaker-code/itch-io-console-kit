# Stage-A build-plan — kit-polish epic (`itch-io-console-kit`)

This is the design the Stage-A build rounds implement without re-deciding anything. Stage A is this repo (the console-agnostic SDK). The hard rule governs every line: no emulator and no console facts in `src/` outside `src/tests/` (CLAUDE.md). Where a change needs a console fact, it becomes a kit-contract addition enumerated in §kit-contract, never an SDK edit. Every path and function below was read in the real source on 2026-12-16 and is cited; anything I could not confirm by running is marked **(unverified)** with the check that would settle it.

Scope recap (from `../00-epic-plan/epic-plan.md` and the scope doc): Stage-A items are M2, M3, M4, M5, M6, M7(docs), M8, M9, M10, M12, N4, N5, N8(docs), TOUCH, and the stranger test. M1 and M11 are Stage B. N7/N9 are opportunistic. The config system (D1/D2/D3 in `../00-epic-plan/decisions.md`) is LOCKED; this plan designs its implementation.

## How the SDK works today (the facts the plan builds on)

- **Per-game config lives in the game folder.** `src/build/config.mjs` `loadConfig(dir, { target, harnessRoot })` reads `<dir>/build-config.json` (`CONFIG_FILE`), validates it against the kit's schema via `createConfigEngine(schema, { romExtensions })`, applies defaults (`defaultsObject()`), fills `title`/`slug` from the ROM name, overlays a `--target`, and fills the `desktop.*` keys. There is no project-level config file and no layering: one file per game folder.
- **The schema is entirely kit-owned (tier B).** The fixture schema is `src/tests/fixtures/console/src/build/schema.mjs`; a real kit ships `src/build/schema.mjs`. It defines every key (`KEYS`, `KEY_INDEX`), types, validators, `defaultsObject()`, `NAME_PLACEHOLDERS`, `BUTTONS`, `hasPlaceholder`. CLAUDE.md is explicit that the schema and ROM module stay in the kit and are NOT generalised into the SDK. `SDK_REQUIRED_KEYS` (`src/kit/define-kit.mjs`) lists the keys SDK modules read by name; `defineKit` enforces the schema defines them.
- **Three roots, resolved in `src/kit/load-kit.mjs`.** `projectRoot` (the consumer repo: owns `game/`, `dist/`, `tmp/`, `releases/`) resolves from explicit arg → `CONSOLE_KIT_PROJECT` → cwd (when under `node_modules`) → `kit.root`. `kit.root` is the kit package. SDK files resolve from `SDK_ROOT` (`src/kit/sdk-paths.mjs`) through `src/build/layout.mjs`. `--project <dir>` is stripped by the dispatcher (`src/tools/dispatcher.mjs` `extractProject`) and set into `CONSOLE_KIT_PROJECT`.
- **The game/dist/releases folders are hard-coded as `game`/`dist`/`releases` under `projectRoot`.** `src/build/game-folder.mjs` `resolveGameFolder` uses `path.join(ws, 'game')`; `src/build/build-all.mjs` `listOutputs(path.join(root,'dist'))` and `runBuildAll` write `tmp/builds/...` and read `dist/`; `src/build/names.mjs` `outputNames` hard-codes `dist/single-file/`, `dist/itch-io/`, `dist/electron/`, `releases/<version>/`; `src/build/release.mjs` reads `<root>/dist`.
- **claude-tpm already ships the resolver shape to copy.** `node_modules/@codercowboy/claude-tpm/tools/lib/tpm-config-overlay.js`: `loadDefaults()`, `deepMerge(base, overlay)` (per-key object merge; scalars/arrays REPLACE), `resolveLayers({ section, projectRoot })` (defaults → project → user, highest wins), `getAtPath`/`setPathEx`/`setLayer`, `coerce`. The `tpm config get/set/list` porcelain is `node_modules/@codercowboy/claude-tpm/tools/config/tpm-config-router.js`. This is the model named in D3.

---

## §config-system — the layered `itch-io-kit.cfg` implementation

### New module: `src/build/kit-config.mjs` (the resolver)

A new SDK build library, pure (reads files only when called, nothing at import), zero deps, modelled on `tpm-config-overlay.js`. Exports:

- `deepMerge(base, overlay)` — per-key deep merge of plain objects; scalars, arrays and type-mismatches REPLACE (overlay wins). Copy `tpm-config-overlay.js` lines 116–144 verbatim minus the additive-array allowlist (D3a is plain per-key deep merge, no concat). Arrays always replace.
- `resolveRawConfig({ projectRoot, env = process.env, kit, cwd })` → `{ raw, layers }` where `raw` is the merged raw config (schema defaults NOT yet applied — that stays config.mjs's job) and `layers` records which file/rung set each top-level section (for the `where` verb). It folds, lowest→highest:
  1. **rung 5 (defaults), two sub-layers:** `deepMerge(sdkDefaults(), kitDefaults(kit))`. `sdkDefaults()` reads a new SDK file `src/build/kit-config-defaults.json` (the generic defaults for the NEW neutral keys this epic adds — paths, credits, verify, romBuild, icon, electron.*). `kitDefaults(kit)` is the kit's declared console defaults (see §kit-contract: a new `kit.configDefaults` manifest field, default `{}`); the existing per-game schema defaults (`kit.schema.defaultsObject()`) continue to seed the game-level keys inside config.mjs — see the migration note.
  2. **rung 4:** `~/.itch-io-kit/itch-io-kit.cfg` (via `os.homedir()`).
  3. **rung 3:** `<projectRoot>/itch-io-kit/itch-io-kit.cfg`.
  4. **rung 2:** `<projectRoot>/itch-io-kit.cfg`.
  5. **rung 1 (env), per-key:** every `ITCH_IO_KIT_*` var that maps to a known key path (see env scheme) is set into the raw with `setPathEx`.
  A missing file is a skipped rung (normal). A present-but-invalid JSON file at rung 2/3 is a hard error naming the file (matches `ConfigError` contract); rung 4 (user) warns to stderr and is skipped (tpm's tolerance split, `tpm-config-overlay.js` lines 178–199).
- `getResolved(projectRoot, env, kit, key)` and `whereResolves(projectRoot, env, kit, key)` → `{ value, rung, file }`: re-run the fold but record, per key, the highest rung that set it. Powers `config get`/`config where`.
- `setLayer({ projectRoot, key, value, rung })` — edit ONE layer's raw file (round-trip siblings), create-if-absent, for `config set`. Default rung is rung-2 (`<projectRoot>/itch-io-kit.cfg`); `--global` targets rung-4 (`~/.itch-io-kit/`), `--sub` targets rung-3. Copy `tpm-config-overlay.js` `setLayer`/`setPathEx` (lines 287–394).

### The file: name/extension (OPEN — Jason confirms at review)

The decision record leaves `itch-io-kit.cfg` (JSON inside) vs `itch-io-kit.config.json` (editor highlighting) open. Recommendation: **`itch-io-kit.cfg` with JSON-with-comments tolerance** (strip `_comment`/`$comment` keys on read, as tpm does) so the shipped default is self-documenting. Build code must not depend on the extension (it opens the fixed name). Flagged in §open-questions.

### `paths.*` — the one-folder default (D3b), cited change list

Add a `paths` section to the SDK generic defaults (`src/build/kit-config-defaults.json`):

```
"paths": { "root": "./itch-io-kit", "game": "{root}/game", "dist": "{root}/dist", "releases": "{root}/releases" }
```

`{root}` expands to the resolved `paths.root`; every path is independently overridable and resolved relative to `projectRoot` (so `paths.root` absolute or relative both work). A new helper `resolvePaths({ projectRoot, raw })` in `kit-config.mjs` returns `{ root, game, dist, releases }` as absolute paths. `projectRoot` stays the anchor (unchanged); `paths.root` is the subfolder under it. The exact edits:

- **`src/build/game-folder.mjs` `resolveGameFolder` (line 79–84):** today `const gameDir = path.join(ws, 'game')`. Change to take `gameDir` from the resolved `paths.game`. Signature gains `paths` (or `gameDir`) so the hard-coded `'game'` is gone. The `--game <dir>` override path (lines 66–78) is unchanged and still wins. The `example/` fallback when `projectRoot === root` (line 84) stays for in-repo runs — but see M8, which gates that behind `sample`.
- **`src/build/names.mjs` `outputNames` (lines 67–79):** today hard-codes `dist/single-file/`, `dist/itch-io/`, `dist/electron/`, `releases/<version>/`. Change to accept the resolved `paths` and build `${paths.dist}/single-file/...`, `${paths.dist}/itch-io/...`, `${paths.dist}/electron/...`, `${paths.releases}/<version>/`. The INTERNAL layout under `dist` (`single-file/`, `itch-io/`, `electron/`) is a non-configurable fundamental (D3c) — only the `dist` root moves.
- **`src/build/build-all.mjs`:** `listOutputs(path.join(root,'dist'))` (line 118) and `runBuildAll` `buildDir = path.join(root,'tmp','builds',...)` (line 83). `tmp/` stays under `projectRoot` (disposable; not configurable). `dist/` becomes `paths.dist`.
- **`src/build/release.mjs` `planSnapshot`/`writeSnapshot`:** `dist = path.join(root,'dist')` (line 34) and `dir = path.join(root, names.releaseDir)` become `paths.dist` / `paths.releases`.
- **`src/build/doctor.mjs` `gatherContext` (lines 744–752) and the icon/itch routers:** anywhere `dist/...` or `game/` appears, read from resolved paths. `src/tools/itch/itch-router.mjs` `setup` (line 100) builds `outDir` from `path.dirname(outputNames(config).itchZip)` — once `outputNames` reads `paths`, this follows for free.
- **`src/tools/lib/router-kit.mjs`:** `routerKit()` returns `{ kit, command, root, projectRoot, bin, spawnCli }`. Add the resolved config + paths here so every router gets them from one place: `routerKit()` calls `resolveRawConfig`/`resolvePaths` and returns `paths` and a `resolved` raw. This is the single threading seam; the routers then pass `paths` into the build libs.

**Default internal layout rule (D3c, keep):** moving `dist` is allowed; renaming `dist/web` vs `dist/electron` is not. The storage-key scheme, the inliner rules, and `$TMPDIR` scratch (`src/build/scratch-root.mjs`) stay non-configurable.

### Migration: `build-config.json` → `itch-io-kit.cfg`

This is the largest and riskiest piece (see §risks). The target: the per-game keys build-config.json holds (identity, rom, display, keymap, features, shell, texts, desktop, names, targets) are resolved through the same layered resolver, from `itch-io-kit.cfg`, not from a file inside the game folder. The recommended implementation:

- `config.mjs` `loadConfig` gains a mode where the raw config comes from `resolveRawConfig(...)` rather than reading `<dir>/build-config.json`. The schema validate/merge/desktop-resolve logic (lines 95–192) is unchanged — it operates on whatever raw it is handed. Rename the file-reading half out of `loadConfig` so the resolver owns "where the raw comes from" and `loadConfig` owns "validate + apply schema defaults + resolve."
- **Legacy read (compatibility):** when no `itch-io-kit.cfg` exists on any rung but a `build-config.json` exists (in the game folder or project root), the resolver reads it as the rung-2 layer and the doctor emits a `config-legacy-file` warning telling the developer to run `init`/rename. This keeps the three existing kits building through Stage B's `npm update` before they de-square. Mark the exact precedence of a legacy file as an OPEN question (does it sit at rung 2, or below rung 2 so a new cfg always wins?). Recommendation: treat `build-config.json` as an alias for the rung-2 filename (same precedence), erroring if both exist.
- `config init` (today writes `build-config.json`, `src/tools/config/config-router.mjs` lines 99–112) is superseded by the new top-level `init` (M10, §commands); `config init` either becomes an alias that writes `itch-io-kit.cfg` or is dropped in favour of `init`.

### Env-var scheme (OPEN — design proposes, Jason confirms)

Per-key, prefix `ITCH_IO_KIT_`, over the uppercased dotted path with camelCase and `.` both becoming `_`:

- transform: `key → 'ITCH_IO_KIT_' + key.replace(/([a-z0-9])([A-Z])/g,'$1_$2').replace(/\./g,'_').toUpperCase()`. So `paths.dist` → `ITCH_IO_KIT_PATHS_DIST`, `contactEmail` → `ITCH_IO_KIT_CONTACT_EMAIL`, `shell.theme` → `ITCH_IO_KIT_SHELL_THEME`.
- The resolver iterates the known key set (SDK base keys + `kit.schema.KEYS`), computes each key's env name, and reads `env[name]` → `setPathEx(raw, key, coerce(value))`. Unknown `ITCH_IO_KIT_*` vars are ignored (or warned). This avoids ambiguity because it only ever matches real keys.
- **Reconciliation with `CONSOLE_KIT_PROJECT`/`--project`:** these are NOT config keys — they set `projectRoot`, the anchor the resolver resolves relative to. They stay exactly as they are in `src/kit/load-kit.mjs` and `src/tools/dispatcher.mjs`. The new `ITCH_IO_KIT_*` vars are per-config-key overrides layered on top (rung 1). `CONSOLE_KIT_ROOT` (kit root override for tests) also stays. Recommendation: do NOT rename `CONSOLE_KIT_*`; the two namespaces have different jobs (process/root plumbing vs config values). Flagged in §open-questions in case Jason wants one namespace.

### The `config` verb (get/set/where)

Extend `src/tools/config/config-router.mjs` (it already has `get`/`set`/`schema`/`walk`/`docs`/`sync-version`/`init`). Changes:

- `config get <key>` already reads the resolved per-game config via `loadConfig` (line 114–126). Point it at the new resolver so it reflects all five rungs.
- `config set <key>=<value>` writes to a chosen rung via `kit-config.mjs` `setLayer`; default rung-2 (`<projectRoot>/itch-io-kit.cfg`), `--global`/`--sub` flags for rungs 4/3. Today `set` writes `build-config.json` in the game folder (lines 153–161) — change the target file.
- New `config where <key>` verb → prints `whereResolves(...)` (`value`, which rung, which file). This is D3's "where does this value resolve from".
- `config schema` keeps listing every key, now spanning SDK base keys + kit extension keys.
- Usage matches D1: `npx nes-itch config get <key>`, `npx nes-itch config where <key>`.

---

## §config-keys — the key surface (ownership · type · default · doctor)

"Owner" is **SDK** (SDK base schema/defaults, console-neutral) or **kit** (kit schema extension / rung-5 console defaults, Stage B). This honours CLAUDE.md: console facts (enums of aspects/themes, button set, scheme fallback, volume default) stay kit-owned; the generic mechanism and neutral defaults are SDK.

| Key | Owner | Type | Default | Doctor | Item |
|---|---|---|---|---|---|
| `paths.root` | SDK | string | `./itch-io-kit` | path exists after init; warn if a bare `game/`/`dist/` also present | M5/foundation |
| `paths.game` | SDK | string | `{root}/game` | resolves; is the folder the build uses | M5 |
| `paths.dist` | SDK | string | `{root}/dist` | resolves | M5 |
| `paths.releases` | SDK | string | `{root}/releases` | resolves | M5 |
| `rom` | SDK key, kit validator | string\|null | null | error if names a missing file (existing `vRom`, kit-owned extension check) | M12/existing |
| `romBuild` | SDK | string\|null | null | if set, run before build; warn if it names a script that is absent | M12 |
| `icon` | SDK | string\|null | null | warn if set but file missing (falls back to kit icon) | M10/M4 |
| `title` | SDK | string\|null | null | — (null → ROM name) | M4 |
| `slug` | SDK key, kit validator | string\|null | null | error if not kebab-case | M4/existing |
| `version` | SDK | string | `0.1.0` | error if not semver | M4/existing |
| `shareUrl` | SDK | string\|null | **null** (was placeholder) | warn-if-placeholder | M4 |
| `author`/`copyright` | SDK | string\|null | **null** (was placeholder) | warn-if-unset-or-placeholder | M4 |
| `contactEmail` | SDK | string\|null | **null** (was `<contact-email>`) | warn-if-placeholder (existing `contact-email` check) | M4 |
| `itchUser` | SDK | string\|null | null | — (feeds shareUrl/listing) | M4 |
| `privacyPolicy`/`privacyUrl` | SDK | string\|null | null | — | M4 |
| `about` | SDK | string\|null | null | — | M4 |
| `credits.kit` | SDK | boolean | true | — | M9 |
| `credits.emulator` | SDK | boolean | true | — | M9 |
| `credits.claude` | SDK | boolean | true | — | M9 |
| `electron.appId` | SDK key, kit fallback | string\|null | null (→ `io.itch.<slug>`) | warn-until-set (existing `config-desktop`) | existing |
| `electron.icon` | SDK | string\|null | null | warn if set but missing | M10 |
| `itch.screenshots[]` | SDK shape, game data | array | `[]` (→ generic Start+wait default) | — (steps are game data) | M2 |
| `verify.romCheck.presses` | SDK | string\|null | null (→ kit neutral default) | — | M3 |
| `verify.titleFrame` | SDK | int\|null | null (→ kit neutral default) | — | M3 |
| `shell.startPrompt` | SDK | string | `Click or press any key to start` | ≤60 chars | existing |
| `shell.controllerDiagram` | SDK | boolean | true | — | existing |
| `shell.theme` | kit | enum | kit default | enum (kit values) | N1 deferred |
| `shell.volume` | kit | number | kit default | 0–8 | existing |
| `shell.storagePrefix` | SDK default, kit override | string | `console-kit` | — | M6 |
| `display.aspect` | kit | enum | kit default | enum (kit values) | existing |
| `display.scaling` | SDK | enum | `integer` | enum | existing |
| `display.background` | SDK | string | `#000000` | `#rrggbb` | existing |
| `features.startScreen/controlsOverlay/aboutScreen/pauseOnBlur/fullscreenButton` | SDK | boolean | true | — | existing |
| `features.touchControls` | SDK | boolean | false | **now real** (TOUCH); no longer a dead switch | N4/TOUCH |
| `features.gamepad/runtimeRemap/saveStates` | SDK | boolean | false | warn-if-on (existing `config-features`, `doctor.mjs` line 404) | N4 |
| `keymap.*` | kit (button set) | key | kit defaults | complete + no dup (existing `config-keymap`) | existing |
| `names.*` | SDK | string | existing templates | keep `{version}`/`{os}`/`{arch}` | existing |
| `targets` | SDK | object | `{}` | shape check | existing |

Per-item key tracing: **M2** → `itch.screenshots[]`; **M3** → `verify.romCheck.presses`, `verify.titleFrame`; **M4** → the metadata keys (null + placeholder-aware); **M5** → `paths.dist`; **M6** → `shell.storagePrefix`; **M9** → `credits.{kit,emulator,claude}`; **M10** → `icon`, `electron.icon`; **M12** → `rom`, `romBuild`.

**Schema-split scope (RISK/OPEN):** today the whole schema is kit-owned and CLAUDE.md says keep it there. Introducing SDK-owned keys requires the SDK to ship a small base schema (validators + defaults) for the NEW neutral keys and merge it with `kit.schema`. Recommended first cut: the SDK owns a schema/defaults module ONLY for the new keys (paths, romBuild, icon, credits, verify, itch.screenshots, electron.icon, shell.storagePrefix); the existing per-game keys stay in the kit schema in Stage A and the kit flips the placeholder defaults to null in Stage B (M4 kit side). This keeps Stage A console-neutral and bounded. Fully relocating identity/display/features/shell/texts into the SDK base schema is a larger refactor — flag for Jason whether this epic does the full split or the minimal one. See §open-questions Q1.

---

## §per-item — file touch-lists (SDK core only)

### M2 — screenshot steps from the game, not the kit

Today `src/build/itch-scenes.mjs` reads `kit.itch.scenes[slug]` (`sceneFor(slug,{scenes})`, line 20); the NES kit hard-codes `SQUARES_SCENES`. A stranger ROM gets `DEFAULT_SCENE` (line 16) → screenshots 2 and 3 can be identical.

- `src/build/itch-scenes.mjs`: `sceneFor`/`sceneNames` gain a `config` source. New precedence: `config.itch.screenshots[]` (game data) → `kit.itch.scenes[slug]` (kit default) → `DEFAULT_SCENE`. Allow any number of shots, each `{ name, steps, caption }`; `caption` feeds the listing.
- Callers that pass `{ scenes: kit.itch.scenes }`: `src/build/itch-images.mjs` (`renderImages`), `src/build/release.mjs` `planSnapshot` (line 38 `sceneNames(config.slug,{scenes:kit.itch.scenes})`), `src/build/itch-listing.mjs` `fillTemplate` (line 68). All switch to the config-aware `sceneFor(config, kit)`.
- Steps reference button names (console facts) but they are **game data in the config**, not SDK-baked — console-neutral. The SDK validates the step-tuple shape only (`['wait',n]`, `['hold',b]`, `['release',b]`, `['tap',b,hold,after]`); button names are validated against `kit.schema.BUTTONS`.
- Kit-contract: the per-console neutral default scene (and whether a kit still ships `itch.scenes`) → §kit-contract.
- **N7 (opportunistic):** `src/itch/frame.html` / `itch-images.mjs` — hide the dim Menu button for gameplay shots. Fold in only if a line or two.

### M3 — neutral rom-check / itch-verify; "nothing after Start" is a warning

- `src/build/rom-check.mjs`: `DEFAULT_PRESSES='start@60,a@60'` (line 26) is already generic. The fix is reading a per-game override: `src/tools/rom/rom-router.mjs` and `src/build/doctor.mjs` resolve presses as `config.verify.romCheck.presses ?? kit.romCheck.presses ?? DEFAULT_PRESSES`.
- `src/build/itch-verify.mjs` `check3` (lines 110–152): `titleFrame` currently `kit.itch.titleFrame ?? TITLE_FRAME` (line 218). Change `runVerify` to prefer `config.verify.titleFrame`. The `config` object is already passed into `runVerify` (line 196/217).
- **"the picture did not change after a Start press: the game does not play" (line 145) must become a warning, not a FAIL.** Today it is a hard `lines.push(...)` → FAIL unless `flat`. Per Jason's rule 4-of-the-feedback and M3: only a crash or a page error fails check 3; "nothing changed" is a `note` (PASS-with-note), same as the existing `flat` branch (line 144). Refactor so the no-change case always produces a note, and the FAIL is reserved for boot/console/page errors. Keep the console-error collection (`problems`, line 146) as the only FAIL source for behaviour.
- Kit-contract: the kit's neutral `romCheck.presses`/`titleFrame` defaults stay kit-owned (console-specific timing) — §kit-contract.

### M4 — omit unset placeholder lines; warn the developer, not the player

- **`src/shell/screens/about-screen.mjs`:** `isSet`/`PLACEHOLDER` (lines 33–35) already detect placeholders. Change the `missing(...)` fallbacks to **omission**: `copyright` (line 66) and `contactEmail` (line 67) emit `''` instead of `missing('No ... is set.')`; privacy (line 61) omits the "No privacy policy came with this game." note when there is genuinely none; drop a section whose body is entirely empty (credits/privacy) rather than render an empty heading. `shareUrl` already omits (line 68) — the model to follow.
- **`src/build/notices.mjs` `noticesBlock` (lines 147–176):** `if (config.copyright)` (line 150) is truthy for the placeholder string → leaks. Add a placeholder-aware guard (reuse the same regex as about-screen; a tiny shared `isSet` helper, SDK-side, console-neutral). Same for `shareUrl` "Get the game" (line 173) and `contactEmail` (line 174). Fix the privacy sentence (lines 169–171): when `listing.privacy` is absent, omit the "The about screen inside the game says the same." line (it is false when there is no policy).
- **`src/build/doctor.mjs`:** `contact-email` (line 453) and `text-placeholders` (line 464) already warn. Add warnings for an unset/placeholder `copyright` and `shareUrl` (new checks or fold into a `metadata` check) so the developer is told in `doctor`, not the player in the game.
- **Config side:** the metadata defaults flip from placeholder strings to `null` (see §config-keys; kit-side default flip is Stage B, but the SDK base defaults ship null). `itch-listing.mjs` `fillTemplate` (lines 67–81) already guards placeholders — keep.

### M5 — build/release own only what the kit made

- **Root cause two places.** (a) `src/build/build-all.mjs` `runBuildAll` sets `record.outputs = listOutputs(path.join(root,'dist'))` (line 118) — walks ALL of `dist/`, hence "hundreds of lines." (b) `src/build/release.mjs` `planSnapshot` (lines 31–44): `files = all.filter(o => !isOutput(o.file) || own.has(o.file))` — copies every NON-recognised file (ROMs, prototypes, a trailer) because `!isOutput` is true for them. So a stranger's junk in `dist/` WOULD be snapshotted. The feedback author did not run release but the risk is real.
- **Primary fix (structural, via config):** `paths.dist` defaults to `./itch-io-kit/dist/` — a kit-owned folder. Then "the kit thinks it owns all of dist" becomes TRUE and correct: a fresh consumer's other files live in their own `dist/`, not the kit's subfolder. This is M5's cleanest answer and why D3b exists.
- **Secondary fix (defence for a user who points `paths.dist` at a shared `dist/`):** `build-all.mjs` `record.outputs` should list only the files the build itself produced (track them from the step outputs, or restrict `listOutputs` to the known internal subfolders `single-file/`, `itch-io/`, `electron/` plus the names from `outputNames`). `release.mjs` `planSnapshot` should snapshot only recognised outputs (`own.has` + the page-kit set), never arbitrary passthrough — invert the filter so unknown files are listed in `otherGames`/ignored, not copied.
- **N9 (opportunistic):** `build all` vs `build electron` OS default (`src/build/build-all.mjs` `planSteps` line 45 / `hostOs`), and skip-rebuild-when-unchanged. Fold in only if cheap during M5 work.

### M6 — save-key prefix in the manifest (fixes the Electron test)

- `src/tests/electron/electron.spec.mjs:58` hard-codes `const UI_KEY = `console-kit:${config.slug}:ui:v1``. Real kits pass their own `storagePrefix` to `boot()` (kit-contract §9; NES passes `nes-itch`), so the SDK test's key never matches a real kit's saved record → 6/6 fail for consumers.
- **Add `shell.storagePrefix` to the kit manifest** (kit-contract addition), SDK default `console-kit`. `src/shell/boot.mjs` already takes `storagePrefix` (line 74, default `console-kit`) and builds `${storagePrefix}:${slug}:ui:v1` (line 97) — the kit's `entry.mjs` passes it (today a literal). The manifest field lets Node read it.
- `src/tests/electron/electron.spec.mjs` line 58: read `kit` for the prefix — `const UI_KEY = `${kit.shell.storagePrefix}:${config.slug}:ui:v1``. (`kit` is already loaded at line 45.)
- `src/kit/define-kit.mjs`: add `shell.storagePrefix` to the manifest shape (default `console-kit`), and document in kit-contract §9. The browser entry imports it from the kit's `console.mjs` so page and test agree (Stage B wires each kit's entry).

### M7 — pin core by tag; changelog (docs + Jason tags)

- Docs-only on the SDK side: add `CHANGELOG.md` at the repo root; document in `README.md`/`docs/technical.md` that kits depend on a tag (`...console-kit.git#v0.1.0`). The actual tag/push is Jason (the Stage-A→B gate). No `src/` code change. Covered in the docs phase.

### M8 — sample behind an explicit command; neutral test ROM

- Today an empty `game/` inside a cloned kit silently builds the example: `src/build/game-folder.mjs` `resolveGameFolder` falls back to `<root>/example/` when `projectRoot === root` (line 84). The stranger case (`projectRoot !== root`) already does NOT fall back (line 82–83) — that part is correct.
- **Core change:** gate the `example/` fallback behind an explicit `sample` command rather than a silent default. Recommendation: `resolveGameFolder` no longer auto-falls-back to `example/`; a new verb builds the sample into a sample output folder (see §commands). The in-repo "run with empty game/" convenience becomes `sample`.
- The neutral test ROM already exists: `src/tests/fixtures/console/` (Fixture Pocket) and `make-rom.mjs`. The SDK tests already run on the fixture, not squares. M8's "13 files mention squares" and "config-guide uses real config" are NES-kit (Stage B). SDK core change is only the fallback gating + making `sample` explicit.

### M9 — credits switches, on by default

- `credits.{kit,emulator,claude}` config keys (default true). They hide credit TEXT on the about screen and in the README, and keep the LICENSE FILES in the zip either way (the files do the legal work).
- **`src/shell/screens/about-screen.mjs`:** gate the "Built with" line (line 90, kit credit), and the "How this was made" AI paragraph (line 69, Claude credit) on `config.credits.kit` / `config.credits.claude`. The emulator credit is the emulator entry in the licence list — `credits.emulator` controls whether the emulator NAME is shown as a credit, but the `<details>` licence expander (lines 72–78) stays regardless (the licence file must remain reachable). Decide precisely which element each switch hides — recommend: `credits.kit` → "Built with" line; `credits.emulator` → the emulator's Credits-section mention (not its licence expander); `credits.claude` → the AI paragraph.
- **`src/build/shell-texts.mjs` `collectTexts` (lines 90–114):** the `texts` block the about screen reads is built here; thread `config.credits` so the about data reflects the switches. The licence LIST (lines 98–107) stays complete (files ship); only the credit-text display is gated.
- **`src/build/notices.mjs` `noticesBlock`:** the "Built with" section (line 154) and "How this was made" (line 175) gate on the switches; `licenceFiles` (the files in the zip) are untouched.
- Docs: kit-contract/technical must state plainly what the switches do and that the legal responsibility is the developer's (Jason's rule 5).

### M10 — one-command setup (`init`); see §commands

### M12 — plug in a ROM build

- `romBuild` (a command run first) and `rom` (accepts a path, copies it into the game folder). Today `rom` must be a bare filename in the game folder (`vRom` in schema rejects a path; `src/build/game-folder.mjs` resolves the ROM from the folder).
- **`src/build/build-all.mjs` `planSteps` (line 39):** add a first step that runs `config.romBuild` (if set) before `icon`; on failure, stop (exit non-zero), matching the feedback. `runBuildAll` already stops at the first failing step (line 107).
- **ROM path copy:** when `config.rom` is a path (contains `/` or `..`), a build step copies it to `paths.game` before listing. This needs the schema `rom` validator to accept a path (kit-side validator change, but the "accept a path" mechanism and the copy are SDK). Recommend a dedicated SDK helper `resolveRomSource({ config, paths })` that copies an out-of-folder ROM into `paths.game` and leaves a bare name for the rest of the pipeline. Mark the validator relaxation as a kit-contract note (the `vRom` validator lives in the kit schema).
- This lets `npx nes-itch build all` compile-then-package; the consumer's own `dist/dist.mjs` script goes away.

### N4 — stop offering dead switches

- Already handled by `src/build/doctor.mjs` `config-features` (line 404) + `v11Features` (line 65): it warns when a `(v1.1)`-tagged feature switch is on. `touchControls` leaves the dead list (TOUCH makes it real — drop its `(v1.1)` tag in the kit schema, Stage B, and the SDK reads it). `gamepad`/`runtimeRemap`/`saveStates` keep the warn. SDK core change: ensure the `config-features` check still fires for the remaining three and NOT for `touchControls`. The switch definitions are kit schema (tier B) — the SDK provides the warn mechanism (present).

### N5 — clean the starter listing generator

- Mostly `src/itch/listing.template.md` (SDK file) content, not code: remove Jason's habits ("Mine usually end with…", line 33; "the build I'd hand to anyone", line 47); change the AI-disclosure default from a pre-answered "**Yes**" (line 180) to a prompt the developer answers; fix `npm run build:itch` (lines 7, 13) to `npx <command> itch` (but the template can't know the command — use a neutral placeholder the generator fills, or `npx <your-kit> itch listing`); drop the references to Jason's private conventions (there are none in the template body, but the doctor's privacy hint `conventions/build-and-ship/privacy-and-about.md` in `doctor.mjs` line 427 is a private path — reword to a neutral instruction); stop listing `privacy-policy.txt` as always-in-the-zip (line 59) when there may be none.
- `src/build/itch-listing.mjs` `fillTemplate` (lines 67–81): already placeholder-aware; may need the command name threaded in so the template's run commands are correct per kit.
- Console-neutral: the template is generic; the only kit fact is the command name, already available via `kit.command`.

### N8 — document local linking (docs only)

- `README.md` / `docs/technical.md`: explain the `file:` local-link gotcha (npm links the folder but not its deps; the kit needs its own `npm install`; `npm ls` reports "invalid" though it works). No `src/` change.

### Stranger test — the automated guard

- New SDK test that mirrors the feedback's six steps, run against the fixture kit (not squares): `npm pack` → install the tarball into an empty temp project under `$TMPDIR` → `build all` with no ROM must fail and write nothing → add a neutral ROM (fixture's `make-rom.mjs`) → `build all`/`build check`/`itch verify`/`electron test` pass → grep all of `dist/` (incl. inside zips) for a sentinel (the fixture has none of "squares"/an email, but assert no leftover `<placeholder>` and no kit-internal sentinel) → put an unrelated file in `dist/` and assert release ignores it → `init` in an empty folder and in one with an existing `game/`+`dist` command, asserting nothing pre-existing changes.
- Placement (per `test-design.md` and `docs/testing.md`): a `node --test` unit-style suite under `src/tests/unit/` is the SDK convention, but this is a heavy end-to-end (pack+install+build) — recommend `src/tests/stranger/` with its own runner wired into a `test:stranger` npm script, copying the fixture into `$TMPDIR` (reuse `src/tests/lib/fixture-kit.mjs` `copyFixtureKit`). It must not write into the repo or `node_modules`. **(unverified)** that `npm pack`+install+full build fits the VM disk/time budget for a routine suite — settle with a dry run of the sequence before wiring it into `npm test`; check `df -h /System/Volumes/Data` first (CLAUDE.md).
- The kit side of the stranger test (a sentinel like "squares"/Jason's email per kit) is Stage B (#1017 kit side).

---

## §commands — `init` and `sample`

### `init` (M10, npx-only per D2)

A new top-level suite/verb, run as `npx nes-itch init`. New router `src/tools/init/init-router.mjs` (+ a build lib `src/build/init.mjs`) wired into `SUITE_TABLE` in `src/tools/dispatcher.mjs` (line 36). It writes, in the consumer's project:

- `itch-io-kit.cfg` at the project root (the resolver's rung-2 file) seeded from the SDK+kit defaults, with the metadata keys as commented placeholders to fill.
- The `./itch-io-kit/` skeleton: `itch-io-kit/game/` (empty, with a note that the ROM goes here), starter `about.md`, `privacy-policy.txt`, a starter `itch-listing.md` (via the N5-cleaned template), and a placeholder icon (copied from the kit's `shell.fallbackIcon` or the SDK cartridge — kit-contract: the kit supplies the init starter templates + placeholder icon).
- `.gitignore` lines (the desktop zips are >100 MB; GitHub refuses >100 MB) — append, never clobber.
- It then prints "the ROM is missing, put it in `itch-io-kit/game/`" and `npx <command> <verb>` for the suite.

Behaviour (DoD): **does NOT edit `package.json` by default** (D2); `--with-scripts` adds the convenience npm scripts (`dist`, `dist:itch`, `dist:single`, `dist:electron`, `dist:mac`, `dist:win`, `dist:check`, `dist:verify`) creating `package.json` if needed; **never overwrites** an existing file or command (skip + say so); **idempotent** (safe to run twice); `--dry-run` prints what it would do and writes nothing; **never runs during `npm install`** (it is a CLI verb only, no install hook). The command name is the per-console bin (D1): `npx nes-itch init`, documented generically as `npx <your-kit> init`.

### `sample` (M8)

An explicit command that builds the kit's bundled example, inside the kit's own repo, into its own output folder — never a consumer's project. Recommendation: `npx <command> sample` (a verb, e.g. in a new `sample` suite or `build sample`) that resolves the game folder to `<kit.root>/example/` and writes to a sample output folder such as `<kit.root>/sample/dist/` (NOT the consumer `paths.dist`). It is the replacement for today's silent empty-`game/`→`example/` fallback (M8). Exact output folder: `sample/dist/` under the kit root; flagged so Jason can confirm the folder name.

---

## §touch — on-screen touch controls (TOUCH, web-only)

Grounding: `conventions/html-single-file/web-craft.md` (44px finger targets, `touch-action: manipulation` at page level, `touch-action: none` on the gesture surface, works from `file://`, aria-live once), `code-design.md` C1–C5 (pure `create*` modules, DOM only in the entry). The shell already follows this: only `boot.mjs` touches the DOM; everything else is a pure factory taking its deps as args.

### Where it mounts

A new pure module `src/shell/screens/touch-controls.mjs` exporting `createTouchControls({ root, pad, buttons, setButton, config, platform })` → `{ mount(), unmount(), isActive() }`. It renders an overlay inside `#console-kit-stage` (the element `boot.mjs` already owns, line 115), positioned over/below the canvas, and translates touch/pointer events into `setButton(1, name, down)` — the exact same seam `createInput` uses (`src/shell/runtime/input.mjs` `createInput({ keymap, buttons, setButton, hotkeys })`, line 54; `setButton` is `adapter.button`, `boot.mjs` line 154). No console facts enter the SDK: the button set comes from `adapter.constants.buttons` / `pad.names`, both already passed into the shell.

### Wiring (boot.mjs)

In `boot.mjs` `wire()` (after `createInput`, ~line 235): construct `touch` when `config.features.touchControls === true` AND the platform is web (not Electron) AND the device reports touch. Web-only (D-scope): gate on `platform.provided === false` (the Electron wrapper fills `window.ConsoleKitPlatform`, `src/shell/platform.mjs`; a browser leaves it empty) OR a `navigator.maxTouchPoints`/`hasTouch` check — recommend both: show touch controls only in a browser context with touch available, and never in the Electron app. The touch layer releases all buttons on blur/visibility alongside `input.releaseAll()` (boot lines 263–268).

### Input delivery

Each on-screen control is a DOM button/region with `pointerdown`→`setButton(player,name,true)`, `pointerup`/`pointercancel`/`pointerleave`→`setButton(...,false)`, multi-touch allowed (d-pad + action simultaneously), `touch-action: none` on the pad surface so the page doesn't scroll/zoom. The d-pad is the four directions present in `buttons`; the action cluster is the remaining buttons in `pad.readmeOrder` order (same ordering the README controls use, `notices.mjs` line 92). This is fully console-neutral: it reads the kit's `pad`/`buttons`, bakes in no NES/GB/GG facts.

### On-page configurability

Per the ask: configurable on the page (not a build-time-only thing). Recommend a small control (in the controls overlay, `src/shell/screens/controls-overlay.mjs`) to toggle touch controls on/off and pick size/opacity/left-or-right-handed, persisted through the existing `storage` choke point (`src/shell/runtime/storage.mjs`, the `ui:v1` record `boot.mjs` lines 97–100) under new `ui:v1` fields. The build-time `features.touchControls` sets the default; the page toggle overrides per device. CSS lives in a new SDK stylesheet `src/shell/styles/touch.css` merged by the builder (the theme pad styling stays kit-owned — the kit's theme CSS sizes its own pad; touch buttons use neutral `--ui-*` variables already in the theme contract, kit-contract §9).

### Kit-contract addition

The button-to-screen-position LAYOUT is console-specific (a Game Boy d-pad + A/B vs a 7-button pad). Add an optional `pad.touch` layout the kit supplies (which buttons, their on-screen grouping/positions), defaulting to a generic d-pad + horizontal action row derived from `pad.readmeOrder` when absent. Enumerated in §kit-contract. This keeps the arrangement a kit fact while the mechanism is SDK.

### N4 tie-in

`features.touchControls` stops being a dead switch (drop its `(v1.1)` tag in the kit schema, Stage B; the SDK's `config-features` doctor check then no longer warns on it).

---

## §kit-contract — enumerated additions (each with the `docs/kit-contract.md` section it updates)

1. **`shell.storagePrefix`** (M6) — manifest/`shell` field, SDK default `console-kit`, kit overrides (`nes-itch` etc.). The kit's `entry.mjs` passes it to `boot()`; the Node electron test reads it. Updates §9 (shell) and §1 (manifest table).
2. **`pad.touch`** (TOUCH) — optional on-screen touch layout (button grouping/positions), default derived from `pad.readmeOrder`. Updates §5 (pad geometry).
3. **`kit.configDefaults`** (config system) — the kit's rung-5 console defaults deep-merged over the SDK generic defaults (touch layout defaults, neutral `verify` presses/titleFrame, theme, `shell.volume` default, `shell.storagePrefix`). Updates §1 and a new "config defaults" section.
4. **Neutral `romCheck.presses` / `itch.titleFrame` defaults** (M3) — stay kit-owned but must be a game-NEUTRAL schedule (not tuned to the sample game); per-game override comes from `verify.*` config. Updates §10 and §12.
5. **Per-console default scene** (M2) — the kit's generic default `itch.scenes` (or none, letting the SDK generic default apply); per-game `itch.screenshots` wins. Updates §12.
6. **`init` starter templates + placeholder icon** (M10) — the kit supplies the starter `about.md`/`privacy-policy.txt`/`itch-listing.md` and the placeholder icon `init` writes (or the SDK fallback cartridge is used). Updates a new "init" section.
7. **`rom` validator accepts a path** (M12) — the kit's schema `vRom` relaxes to accept an out-of-folder path that the SDK copies into `paths.game`. Updates §2.
8. **`credits.*` behaviour** (M9) — the kit documents what the three switches hide and that the legal responsibility is the developer's; no new field, but the contract notes the about/README gating. Updates §7/§8.
9. **`features.touchControls` is real, no longer `(v1.1)`** (N4/TOUCH) — kit schema drops the `(v1.1)` marker from `touchControls`. Updates §2.
10. **Schema split (if adopted — see Q1)** — the SDK base schema owns the new neutral keys; the kit schema extends it. Updates §2 substantially.

---

## §phase-map — ordered Stage-A build phases

Each phase is a clean build+test+verify round (aim ≤1 agent-hour per train-speed). Acceptance triples are claim · artifact · check.

**Phase 02 — Config foundation + paths.root (the keystone; everything depends on it).** Build `src/build/kit-config.mjs` (resolver: deepMerge, resolveRawConfig 5 rungs, resolvePaths, getResolved/whereResolves/setLayer), `src/build/kit-config-defaults.json` (SDK generic defaults incl. `paths.*`), thread resolved config+paths through `routerKit()` and the path-resolution files (`game-folder.mjs`, `names.mjs`, `build-all.mjs`, `release.mjs`, `doctor.mjs`), refactor `config.mjs` `loadConfig` to take the resolved raw, add `config where` + env scheme + legacy `build-config.json` read, migrate `config set`/`init` targets.
- Acceptance: the resolver resolves a 5-rung stack with per-key deep merge · `src/build/kit-config.mjs` + `src/tests/unit/kit-config.test.mjs` · a unit test asserts env > root cfg > subfolder cfg > ~ cfg > (kit∘SDK) defaults per key, and `config where` names the rung.
- Acceptance: `paths.root` defaults to `./itch-io-kit/` and every output lands under it · the fixture build · `build single`/`itch zip` write under `itch-io-kit/dist/`; `--game`/overrides still work; existing specs pass.
- Acceptance: today's build-config.json still builds (legacy read) · fixture with a legacy file · doctor warns `config-legacy-file` and the build succeeds.
- Depends on: nothing. **Blocks: 03, 04, 05, 07.** Consider splitting 02a (resolver+verb+defaults) / 02b (paths threading + migration) if the round runs long.

**Phase 03 — Metadata placeholders + credits (M4, M9).** Placeholder-aware `isSet` in `notices.mjs`; about-screen omits unset sections; privacy sentence fix; doctor warnings for unset copyright/shareUrl; `credits.{kit,emulator,claude}` gating in about-screen/shell-texts/notices (licence files untouched).
- Acceptance: a config with no metadata ships no placeholder and no "No X is set" · fixture build with null metadata · grep the zip/about HTML for `<...>` placeholders and "No copyright" → none; doctor warns.
- Acceptance: credits switches hide text but keep licence files · fixture with `credits.kit=false` etc. · about HTML lacks the credit text, the zip still contains every licence file.
- Depends on: 02 (metadata keys + null defaults). Parallel-safe with 04/05/06.

**Phase 04 — Output ownership + ROM build (M5, M12; N9 opportunistic).** `build-all` `record.outputs` lists only built files; `release.mjs` snapshots only recognised outputs; `romBuild` step + out-of-folder `rom` copy helper.
- Acceptance: an unrelated file in dist is not listed/snapshotted · fixture dist with a junk file · `build all` output list excludes it; `release snapshot` leaves it out.
- Acceptance: `romBuild` runs before the build and `rom` accepts a path · fixture config with `romBuild`+path `rom` · `build all` runs the command then packages; a failing `romBuild` stops the build.
- Depends on: 02 (`paths.dist`). Parallel-safe.

**Phase 05 — Per-game screenshots + verify (M2, M3; N7 opportunistic).** `itch.screenshots` config read by itch-scenes/images/listing/release; `verify.titleFrame`/`verify.romCheck.presses`; check3 "no change" → warning.
- Acceptance: per-game screenshot steps come from config · fixture config with `itch.screenshots` · `itch images` uses them, two shots differ; no kit edit needed.
- Acceptance: a ROM that ignores Start passes verify with a note · a fixture ROM variant that ignores Start · `itch verify` check 3 PASSES with a note; only a console/page error FAILs.
- Depends on: 02. Parallel-safe.

**Phase 06 — Storage prefix + Electron test (M6).** `shell.storagePrefix` manifest field + `define-kit` default; electron.spec reads `kit.shell.storagePrefix`.
- Acceptance: the Electron save test reads the manifest prefix · fixture + a prefix override · `electron test` save test passes with a non-`console-kit` prefix.
- Depends on: 02 is NOT required (manifest field only); can run parallel to 02 or right after. Mostly independent.

**Phase 07 — init + sample + listing cleanup (M10, M8, N5).** `init` router/lib (npx-only, skeleton, .gitignore, placeholder icon, `--with-scripts`, `--dry-run`, idempotent); `sample` verb; de-Jason the listing template + neutral run commands + privacy fix; gate the `example/` fallback.
- Acceptance: `init` in an empty folder writes the cfg+skeleton, no package.json edit · temp folder · files present, package.json untouched, re-run changes nothing, `--dry-run` writes nothing.
- Acceptance: the starter listing carries no private habits/paths and correct `npx <command>` commands · `itch listing --init` output · grep for "Mine usually", "build:itch", private convention paths → none.
- Depends on: 02 (init writes the cfg + `paths` skeleton). Depends on N5 template being neutral.

**Phase 08 — Touch controls + N4 (TOUCH, N4).** `src/shell/screens/touch-controls.mjs` pure factory, `boot.mjs` wiring (web-only, platform/touch-gated), `src/shell/styles/touch.css`, on-page config via `ui:v1`, `features.touchControls` real, N4 dead-switch warnings confirmed.
- Acceptance: touch controls drive the adapter on a phone viewport, absent in Electron · browser spec at a touch viewport + the electron spec · tapping the on-screen pad presses adapter buttons (frame changes); the Electron app shows no touch layer; `shell-boundary.test.mjs` still passes (new module is pure, DOM only via boot).
- Acceptance: `features.touchControls` is no longer a dead-switch warning · fixture with it on · `doctor` does not warn; `gamepad`/`saveStates`/`runtimeRemap` still warn.
- Depends on: 02 (features surface). Largely independent of 03–07; can run parallel.

**Phase 09 — Stranger test + docs (stranger, N8, M7).** The automated stranger suite (`src/tests/stranger/`, `test:stranger` script); `CHANGELOG.md`; N8 `file:`-linking docs; M7 pin-by-tag docs; refresh `docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`, `src/tools/README.md` for every change above.
- Acceptance: the stranger suite enforces the six feedback steps · `src/tests/stranger/` · it fails before the fixes and passes after (run on this branch); no-ROM build fails and writes nothing; `init` idempotency asserted.
- Acceptance: the docs match the code · the five docs · each changed field/verb/key/path is documented; README "Try it" commands still run.
- Depends on: ALL prior phases (it validates them). Runs last.

Dependency summary: 02 is the keystone and must land first. 03, 04, 05 can run back-to-back or in parallel after 02 (they touch mostly disjoint files — about/notices vs build-all/release vs itch-scenes/verify). 06 and 08 are nearly independent and can run early/parallel. 07 needs 02. 09 is last.

---

## §risks, collisions, open questions

### Risks
- **R1 — the build-config.json → itch-io-kit.cfg migration is the biggest piece and touches `loadConfig`, every router and every build lib.** A wrong move breaks all three existing kits at Stage B `npm update`. Mitigation: the legacy-read compatibility layer + a `config-legacy-file` doctor warning, and Phase 02 lands it behind the fixture's green suite before anything else builds on it.
- **R2 — schema-split scope.** The locked model wants SDK-owned neutral keys, but CLAUDE.md says the schema stays kit-owned. The minimal first cut (SDK owns only the NEW keys) is recommended and bounded; the full relocation is large. If the full split is chosen, Phase 02 roughly doubles. See Q1.
- **R3 — stranger test cost on the VM.** `npm pack` + install + a full build (incl. Electron) is minutes and hundreds of MB; wiring it into routine `npm test` may blow the VM budget (CLAUDE.md: check `df -h`, under 3 GB start nothing). Mitigation: a separate `test:stranger` script, not part of `npm test`; **(unverified)** that the sequence fits — settle with a dry run in Phase 09.
- **R4 — touch "web-only" detection.** Gating on `platform.provided`/`navigator.maxTouchPoints` must be exact so the Electron app never shows a touch pad and a touch laptop in a browser does. Covered by acceptance in Phase 08 (both specs).
- **R5 — M5 release filter inversion** could accidentally exclude a legitimate passthrough a game wants in its release. Keep passthrough files listed; only exclude unrecognised files from the OUTPUT set, and keep the `paths.dist`=kit-folder structural fix as the primary.

### Collisions
- **C1 — `itch-scenes.mjs` is read by images, listing AND release.** M2 changes its signature; all three callers change in the same phase (05) to avoid a half-migrated state.
- **C2 — `notices.mjs` and `about-screen.mjs` share placeholder logic.** M4 and M9 both edit both files; keep M4+M9 in one phase (03) and introduce one shared SDK `isSet`/placeholder helper rather than two.
- **C3 — `names.mjs` `outputNames` is read everywhere.** The `paths` change (02) ripples to release, itch-router, electron.spec, build-all — all must land together in 02.

### Open questions (for Jason / orchestrator — in HANDOFF too)
- **Q1 (scope, for Jason):** full schema split (relocate identity/display/features/shell/texts into an SDK base schema) this epic, or the minimal cut (SDK owns only the new neutral keys; kit schema otherwise unchanged in Stage A, placeholder-default flip to null in Stage B)? Recommendation: minimal cut — keeps CLAUDE.md's "schema stays in the kit" and bounds Phase 02.
- **Q2 (Jason, already queued):** file name/extension — `itch-io-kit.cfg` vs `itch-io-kit.config.json`. Recommendation: `.cfg` (JSON with comment-key tolerance). Non-blocking.
- **Q3 (Jason):** env-var namespace — keep `CONSOLE_KIT_PROJECT`/`CONSOLE_KIT_ROOT` as-is (process/root plumbing) alongside the new per-key `ITCH_IO_KIT_*` (config values), or unify under `ITCH_IO_KIT_*`? Recommendation: keep both; different jobs.
- **Q4 (Jason):** legacy `build-config.json` precedence — same rung as `itch-io-kit.cfg` (error if both), or strictly below (a new cfg always wins)? Recommendation: same rung, error if both present.
- **Q5 (Jason):** `sample` output folder name (`sample/dist/` under the kit root?) and whether `sample` is its own suite or `build sample`.
- **Q6 (orchestrator):** M12 `rom`-accepts-a-path needs a kit-schema validator relaxation (tier B). Confirm this is allowed as a kit-contract change, since it edges a console-ish concern — but the path-copy mechanism is SDK and neutral.
- **Q7 (orchestrator):** does TOUCH's on-page configurability (size/handedness) belong in this epic, or is "comfortable default layout + on/off" enough for round 1? The feedback says "configurability in the page." Recommendation: ship on/off + a sensible default this epic; defer fine size/handedness if the phase runs long (it would otherwise bloat Phase 08).

### Would-force-a-deferred-item flags
- TOUCH's on-page toggle/skin edges N2 (finer chrome control, deferred). Keep it to the touch pad only; do not generalise to about-section order / button wording (that is N2).
- M4's metadata-as-config does NOT require N1 (theme colours) — kept separate.
