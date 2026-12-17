You are a DOCUMENTARIAN subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/13-sample-dir" role="documentarian" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/13-sample-dir`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/13-sample-dir/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-documentarian.md` — your posture / definition of done — deliver the DOCS; every claim you write is one you ran and watched come true against the real artifact.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
WRITE BOUNDARY (overrides the generic "write ONLY inside the working folder" line below): you edit DOC files in the `itch-io-console-kit` repo — `docs/*.md`, `CHANGELOG.md`, `CLAUDE.md` — plus your own `findings/` + `tmp/documentarian-r1/`. Do NOT change code or tests, and do NOT touch the three kit repos or `node_modules`.

This round (phase 13) added `resolveSampleDir(kitRoot)` to `src/build/layout.mjs`: the core now finds a kit's shipped sample at `<root>/example` if it exists, else `<root>/src/example`, else `<root>/example` (for the "no example" error wording); `example/` wins if both exist. It is routed through `sample-router.mjs`, `config-router.mjs` (the `--example` default), `doctor.mjs` (`isKitExample`), and the Electron test spec (`OWN_EXAMPLE`/`CONSOLE_KIT_SAMPLE`). It is backward-compatible — every kit still has `example/` at root today — and exists so the three kits can relocate their sample under `src/example/` to ship it in the tarball. Read the builder + test-writer handoffs: `findings/HANDOFF.md` (builder) and the test-writer's section/handoff.

DOCS TO UPDATE (every claim run-verified — run the command, paste the real result; mark anything you cannot verify on this machine **(unverified)** with the command that would settle it):
1. `docs/kit-contract.md` — wherever the sample/`example/` directory is described (the `sample` verb, the `--example` default, doctor's handling): document that the sample dir resolves `example/` → `src/example/`, backward-compatible, and that a kit may ship it under `src/example/`. Do NOT invent a manifest field — none was added (fallback chain only).
2. `CHANGELOG.md` — add a phase-13 entry (dated 2026-12-17) under the existing batched-round style: "the sample/example directory is found at `example/` or `src/example/` (`resolveSampleDir`), so a kit can ship its sample under `src/`". Keep the "kits go red until they adapt" framing accurate — this change does NOT force a kit to move; it enables it.
3. `docs/testing.md` — unit count was 647, now **652** (5 new tests in `resolve-sample-dir.test.mjs`); update the number and any suite inventory line that lists test files. Browser/electron/stranger counts are unchanged by this round (confirm from the verifier if in doubt; the Electron suite is being re-run by the verifier for the spec change).
4. `CLAUDE.md` — the status line / layout notes: add a terse note that the core resolves the sample dir at `example/` or `src/example/` (phase 13). Keep it one phrase; do not rewrite the file.
5. `docs/source-layout.md` and `docs/technical.md` — only if they describe the example-dir resolution or the `layout.mjs` module list; add a one-line mention of `resolveSampleDir` if the file enumerates `layout.mjs`'s exports. No new file was added, so no new tree row is required.

Do NOT overclaim: the kits have NOT yet moved their sample (that is their phase-02 adapt-cleanup, still queued). Describe the core's NEW capability, not a kit state that isn't true yet. Prose in Jason's voice — read `npx --no-install jbc doc conventions/project-structure/documentation-standards/README.md` and the voice docs FIRST; one unwrapped line per paragraph (no hard wrapping).

CONSTRAINTS: no git, no rm (trash → `tmp/safe-to-delete/`). Scratch under `$TMPDIR/itch-io-console-kit/...`. Never name a file report/summary/analysis/findings.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/documentarian-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the documentation on disk, every claim verified against the running artifact, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the doc you wrote, the exact commands you ran to verify its claims + their results, the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
