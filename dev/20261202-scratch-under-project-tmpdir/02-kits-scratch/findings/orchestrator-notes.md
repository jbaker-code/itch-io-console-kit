# Orchestrator notes, 02-kits-scratch (session 0004)

The builder's `HANDOFF.md` stands as written. My spot check afterwards (`grep -rnE "os\.tmpdir\(\)|'console-kit'" src scripts bin` in `../itch-io-gb-kit`) found one miss: `scripts/vendor-binjgb.mjs` still made its scratch under `<tmpdir>/console-kit/gb-vendor/<run-id>/`. The handoff said the scripts make no scratch, which was wrong for this one.

I fixed it in place: the script now gets its folder from `scratchDir(<kit root>, 'gb-vendor', runId)`, imported from `@codercowboy/console-kit/build/scratch-root.mjs`, and the header comment says so. `node --check` passes and the import resolves to `<tmpdir>/itch-io-gb-kit`. The script itself was not run **(unverified)**: it fetches from the network and replaces `src/vendor/binjgb/`. `node scripts/vendor-binjgb.mjs --from <binjgb checkout>` would settle it.

The two other hits are not scratch: `schema.test.mjs:92` uses the temp dir as a working directory for a spawned CLI, and `electron.spec.mjs:62` is the realpath used in a cleanup guard.

Second miss, found by the NES port builder (`dev/20261203-nes-kit-port/01-port/findings/questions.md` item 2): `cli.test.mjs`, `config-cli.test.mjs` and `game-folder.test.mjs` in the GB kit compared a realpath'd scratch folder against `path.resolve(os.tmpdir())`, which on macOS is the `/var` spelling, so the guard was always false and their run folders stayed. I changed each to the SDK form, `d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)` (`d` comes from `scratchDir`, already realpath'd). GB `npm test`: 150 pass, 0 fail, and the run left nothing new under `$TMPDIR/itch-io-gb-kit/gb-cli/`, `gb-config-cli/` or `gb-game-folder/`. The folders still there are from earlier runs (10:37 and before), for Jason to clear.

Still **(unverified)**: the GB kit's Electron suite after the path changes (`npm run test:electron` in `../itch-io-gb-kit`).
