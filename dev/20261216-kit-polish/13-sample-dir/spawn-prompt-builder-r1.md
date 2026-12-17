You are a BUILDER subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/13-sample-dir" role="builder" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/13-sample-dir`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/13-sample-dir/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture / definition of done — deliver the artifact; walk the plan's Definition-of-Done table and don't stop until every row is true.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
WRITE BOUNDARY (overrides the generic "write ONLY inside the working folder" line in Constraints below): you edit PRODUCTION FILES across the whole `itch-io-console-kit` repo — `src/`, `docs/`, `CHANGELOG.md`, `CLAUDE.md` — plus your own `findings/` and `tmp/builder-r1/`. You must NOT touch the three kit repos (`../itch-io-nes-kit`, `../itch-io-gameboy-kit`, `../itch-io-game-gear-kit`) and must NOT edit `node_modules`.

Make the core find a kit's shipped sample directory at EITHER `example/` (today) OR `src/example/` (where the three kits are about to move it), so the move does not break `npm run sample` and friends. This is the principled SDK fix; a kit-local workaround was rejected by Jason.

DESIGN (default — the fallback chain; pick a manifest field only if clearly better, and then also update `src/kit/define-kit.mjs` + `docs/kit-contract.md`):
- Add ONE resolver, `resolveSampleDir(kitRoot)`, pure, `fs.existsSync`-based: return `<kitRoot>/example` if it exists, else `<kitRoot>/src/example` if that exists, else `<kitRoot>/example` (the default used only to phrase the "does not exist" error). Home it where all four callers can import it WITHOUT widening the public `exports` map — `src/tools/lib/router-kit.mjs` (already the tools' shared seam) is the natural spot; `src/build/layout.mjs` is an alternative if a build-side caller needs it. Do NOT add it to package.json `exports` (kits must not import it; it is core-internal).

ROUTE these four hard-coded sites through the resolver (exact lines as of now; re-grep, they may drift):
1. `src/tools/sample/sample-router.mjs:40` — `const example = path.join(KIT_ROOT, 'example');` → use the resolver. Keep the refusal + the relative-path log working.
2. `src/tools/config/config-router.mjs:243` — `path.join(KIT_ROOT, 'example', CONFIG_FILE)` default for `--example` → `path.join(resolveSampleDir(KIT_ROOT), CONFIG_FILE)`.
3. `src/build/doctor.mjs:74` — `isKitExample` compares `ctx.game.dir` to `path.resolve(ctx.root, 'example')` → compare to `path.resolve(resolveSampleDir(ctx.root))` so `doctor --game src/example` keeps its softening.
4. `src/tools/electron/electron-router.mjs` — the `--sample`/`CONSOLE_KIT_SAMPLE` path: find where `CONSOLE_KIT_SAMPLE` is CONSUMED (the electron test spec) and make it resolve the sample dir via the resolver too, not a literal `example/`. Update the `--sample` usage/help text only if it names a literal path.

Also fix the stale comment in `src/tools/dev/dev-router.mjs:13` only if it misstates behaviour (low priority; do not churn).

BACKWARD COMPATIBILITY is the whole point: with `example/` still at root (every kit today, and the Fixture Pocket fixture `src/tests/fixtures/console/`), EVERY existing test must still pass unchanged. Do not move the Fixture Pocket's own example; just make the resolver prefer it where it is.

CONSTRAINTS: console-neutral — add NO NES/GB/GG/console strings. No git, no rm (trash → `tmp/safe-to-delete/`). Scratch via `scratchDir(projectRoot, ...)` under `$TMPDIR/itch-io-console-kit/...`, never the project. Read Jason's conventions first: `npx --no-install jbc doc conventions/project-structure/code-design.md`. Read the blast-radius recon at `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-16-kit-polish/02-nes-adapt-cleanup/findings/build-plan.md` §B1 + §4 R8 for the exact call sites and the doctor caveat.

VERIFY before handing off: re-grep `join(KIT_ROOT, 'example')` / `resolve(.*'example')` across `src/` (outside tests) → only the resolver remains; run `npm test` (must stay green on the root-example layout); run `node bin/... ` is core (no bin) — use `npm test` + the unit suites. Leave the Fixture-Pocket both-layouts test to the test-writer, but you MUST prove the resolver works by a quick scratch check (make a temp dir with `src/example/` only and show the resolver returns it) and record it in HANDOFF. Do NOT touch the kits. Do NOT publish.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/builder-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the built artifact + its passing checks on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: what landed, the exact commands you ran + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
