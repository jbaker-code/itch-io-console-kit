# NES kit: Phase 2 state (read-only research)

Subject: `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit`. Measured against handoff.md section 3. Caveat: the sandbox denied every `git` command I tried, so `git status` and `git log` were not run. I read `.git/logs/HEAD` and file mtimes instead (see Q5).

## Verdict

Step 1 (package.json): NOT STARTED. Step 2 (unit tests): NOT STARTED. Step 3 (docs): NOT STARTED, with one partial overlap (README already has an "add to an existing ROM project" option, but as Option 2, not primary). Step 4 (reinstall, build, smoke test): NOT STARTED, and blocked because the installed SDK is the old pushed commit without Three Roots.

## Q1. package.json

Not done. `package.json` lines 46-54:

```json
"dependencies": { "@jbaker-code/itch-io-console-kit": "git+https://github.com/jbaker-code/itch-io-console-kit.git" },
"devDependencies": { "@playwright/test": "1.65.0", "electron": "45.0.0", "electron-builder": "25.1.8", "jsnes": "2.1.0" }
```

- The three tooling packages are still in `devDependencies`.
- There is no `files` key anywhere in the file.
- `jsnes` 2.1.0 is in `devDependencies` (correct, keep).
- `dev:tools` at line 21 is intact: `npm install --no-save --no-package-lock file:../../tpm-workspace/claude-tpm-current file:../../jason-code`.
- `package.json` mtime is Dec 7 14:11, the same as the rest of the copied tree, so it has not been touched since.

## Q2. SDK reference and Three Roots visibility

NES references the SDK by URL: `"@jbaker-code/itch-io-console-kit": "git+https://github.com/jbaker-code/itch-io-console-kit.git"` (package.json line 47). There is no commit pin in package.json. `package-lock.json` lines 397-399 pin it: version 0.1.0, resolved `git+ssh://git@github.com/jbaker-code/itch-io-console-kit.git#4d8cebea7e10e141655c174838b3fe81bbe3bfff`. That is the old pushed commit named in handoff section 1.D.

`node_modules/@jbaker-code/itch-io-console-kit` is a real directory (not a symlink), installed Dec 7 14:20. It does NOT contain Three Roots:

- `src/tools/dispatcher.mjs` is 91 lines and has no match for `project`.
- `src/kit/load-kit.mjs` has no `projectRoot`.
- `src/tests/unit/external-project.test.mjs` does not exist in the installed copy. It does exist in the SDK working repo at `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/src/tests/unit/external-project.test.mjs`.
- `CONSOLE_KIT_PROJECT` / `projectRoot` appears only in the installed `src/build/scratch-root.mjs`, not in the dispatcher or loader.

So NES cannot see Three Roots. It is pinned to the old commit, and a plain `npm install` will not fetch the new code until the SDK is pushed and the lockfile is refreshed. Handoff step 4's `npm install` and `file:` smoke test depend on that push, or on `npm install file:../itch-io-console-kit` for a local trial. The README's `git+https` install for consumers also fetches the old SDK until the push.

## Q3. Unit-test assertions

Only three places reference these fields (grep of `src/tests/unit/*.mjs`):

- `kit.test.mjs:81` asserts `pkg.dependencies[SDK_PACKAGE] === 'git+https://github.com/jbaker-code/itch-io-console-kit.git'`. This stays as is.
- `kit.test.mjs:82` asserts `pkg.devDependencies.jsnes === '2.1.0'`. This stays as is.
- `vendor.test.mjs:26` reads `PIN = package.json devDependencies.jsnes`. Stays.
- `vendor.test.mjs:48-49` asserts `pkg.devDependencies.jsnes === '2.1.0'` and `pkg.dependencies?.jsnes === undefined`. Stays.
- `rom-check.test.mjs:201` writes a synthetic mini package.json with `devDependencies: { jsnes }`. Unrelated.

Nothing asserts `@playwright/test`, `electron` or `electron-builder` in `devDependencies`, nothing asserts `pkg.files`, and there is no `package.test.mjs` in NES (the unit files are apu-probe, cli, config-cli, emulator, game-folder, kit-build, kit, rom-check, rom, schema and vendor). So no existing assertion needs flipping. The handoff expectation of a flip is moot for NES. Optionally a NEW assertion could be added for the three packages in `dependencies` and for `pkg.files`, as a design choice for the orchestrator.

## Q4. Docs

README.md (headings: Overview, Who this is for, Key features, Licensing overview, Install and setup, Quick start, Commands, Game inputs/UI/controls, Caveats, For developers and AI agents, Documentation, Related kits, Credits, License). Under "Install and setup", Option 1 (lines 48-60) is clone, `npm install`, `npm run build` on the bundled example. Option 2 (lines 62-76) is "Add to an existing ROM project from GitHub": `npm init -y`, `npm pkg set type=module`, `npm install --save-dev git+https://github.com/jbaker-code/itch-io-nes-kit.git`, `npx playwright install chromium`. It then says to run `npx nes-itch ... --game ./game`. So the consumer path exists but is secondary, has no `game/` drop-in or doctor, config walk and build all sequence, no `--project`, and Quick start (line 78) is still `npm run build` in the clone. The handoff wants it promoted to primary and clone-and-build reframed as the demo and kit-development workflow.

`docs/technical.md`, `docs/source-layout.md`, README, `game/README.md` and `example/README.md` have no match for `Three`, `--project` or `CONSOLE_KIT_PROJECT`. `docs/technical.md` still describes the Two Roots idea only implicitly (scratch under `scratchRoot(kit.root)` at line 190). Nothing there says the three tooling packages live in `dependencies`.

Docs present: `README.md`, `CLAUDE.md`, `docs/{alternatives,config-guide,delivery-plan,emulators,licensing,prd,publishing,source-layout,technical}.md`, `docs/evidence/`, `game/README.md`, `example/README.md`, `dev/README.md`.

Test-checked markdown contracts (do not break):

- `cli.test.mjs:138-215` parses `docs/source-layout.md` section "npm scripts -> verbs" and requires a row for every `nes-itch` script in package.json (line 181). The scripts are unchanged, but any added script would need a row.
- `config-cli.test.mjs:49-61` and `schema.test.mjs:175-185` require `docs/config-guide.md` to be byte-identical to generated output (regenerate with `node bin/nes-itch config docs`, never hand-edit).
- `schema.test.mjs:14-33,65` parses the `docs/prd.md` section 7 JSON block (needs at least 35 keys, equals the schema key set).
- `game-folder.test.mjs:48-51,83-88` checks `game/README.md`'s pickup table and its single-line ignored/reserved sentence, plus `.gitignore` rules for `game/*`.
- Handoff also asks that every `npm run` and `nes-itch <suite> <verb>` in README, `game/README.md` and `example/README.md` stay valid. I did not find a test enforcing that, so treat it as a manual check.

## Q5. Evidence of partial Gemini work

- `git status` and `git log` were denied by the sandbox, so I cannot confirm uncommitted changes. This is **(unverified)**; the command that settles it is `git -C <nes> status --short`.
- `.git/logs/HEAD` tail shows the last two commits: `Port to use itch-io-console-kit` and `Doc cleanups + install simplification.` (the latter dated about Dec 8). Neither mentions Phase 2, `files`, Three Roots or dependencies.
- Working-tree mtimes: `package.json` Dec 7 14:11, `README.md` Dec 7 14:11, `docs/technical.md` and `docs/source-layout.md` Dec 7 14:11, `kit.test.mjs` Dec 7 14:12. The content of all of them matches the pre-Phase-2 state, so there is no sign of in-place Phase 2 edits.
- `dev/` holds only the old trains (`2026-11-30-t1..t4`, `2026-12-01-recovery`) and `dev/README.md`. No Phase 2 notes, handoff or plan.
- `.git` directory mtime is Dec 11 09:24, which suggests some git activity today (a fetch or a status), but nothing in the tree reflects Phase 2.

## Q6. Bottom line

| Step | State | Evidence |
|---|---|---|
| 1. package.json | NOT STARTED | Three tools still in `devDependencies` (lines 49-53), no `files` key |
| 2. Unit tests | NOT STARTED, and nothing needs flipping | Only `jsnes` devDependencies and SDK `dependencies` assertions exist; no `package.test.mjs`, no tooling or `files` assertions |
| 3. Docs | NOT STARTED (README partial) | Install Option 2 exists but is secondary; zero mentions of Three Roots, `--project` or `CONSOLE_KIT_PROJECT` in any doc |
| 4. Reinstall/build/smoke | NOT STARTED, blocked | Installed SDK has 91-line dispatcher with no `--project`; lockfile pins `4d8cebea`; SDK push is a prerequisite |

Surprises: (a) the handoff says to check NES `package.test.mjs` and flip assertions, but NES has neither that file nor any such assertion; (b) there is no `docs/publishing.md` problem, it exists; (c) the installed SDK copy in NES is not a symlink, so a local SDK change does not flow in without a push or a `file:` reinstall; (d) the handoff's smoke test `npm install --save-dev file:<workspace>/itch-io-nes-kit` would install NES's own nested SDK only after step 4's SDK refresh, otherwise it gets the old SDK.
