# Pre-task receipt — 01 port: carry the rewired NES copy back into the real NES kit

Recorded in session 0004 on 2026-12-03. Jason confirmed beforehand that the real NES kit (`../itch-io-nes-kit`) is committed.

## Roster shown (ship team, serial)

- builder · charter: shipping · opus (time 3h, retries 5)
- verifier · charter: verifier · opus (time 2h)
- on FAIL only: verify ↔ bug-fixer loop · bug-fixer · sonnet · cap 5

## Definition of done shown

- `../itch-io-nes-kit` stands on `@codercowboy/console-kit` via `file:../itch-io-console-kit`; source matches `tmp/nes-kit-copy` apart from listed, explained differences; removed files moved to the kit's `tmp/safe-to-delete/`, nothing deleted.
- Leftovers fixed: `docs/technical.md` and `docs/prd.md` describe the new tree; copied SDK test helpers imported from the SDK (or kept with a stated reason); scratch rule applied (`$TMPDIR/itch-io-nes-kit/`).
- Suites match the copy: unit 108+ / 0 fail, browser 37+, Electron 9 with all four zips rebuilt (Windows built on mac, not run).
- Same game: `build:check` fresh, `itch verify` passes, ROM byte-identical, frame hash matches the copy's build.
- The kit's docs and `CLAUDE.md` current, "Try it" commands run as written.
- Verifier reruns all of it independently, including Electron, and checks for leftover pre-rewire files.

## Paths

- in: `tmp/nes-kit-copy` (read-only), `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/findings/`, the kit as it stands.
- out: `../itch-io-nes-kit`, edited in place. Train folder: `dev/20261203-nes-kit-port/`.

## Advanced

Builder 3h, verifier 2h; retries builder 5, verify loop 5, others 1; no SDK source changes in this train (an SDK gap stops the builder and is recorded for a separate SDK fix with a test).

## Model overrides (orchestrator recommendation, accepted by Jason)

Builder and verifier on opus (judgment-heavy port and an independent read); bug-fixer sonnet.

## Jason's direction (quoted)

> Okay yep I've committed it, go ahead

Answer to the pre-task roster (AskUserQuestion): "All defaults (Recommended)".

**Accepted:** all defaults
