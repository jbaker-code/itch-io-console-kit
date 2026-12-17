# Pre-task acceptance — 10-romzip-licenses round

**Round:** 10-romzip-licenses (epic kit-polish, Stage A / console-kit) — the final Stage-A phase.

**Roster:** team `ship` — builder then verifier on Sonnet, verify↔bug-fixer loop on FAIL.

**Definition of done:** the two added items from `00-epic-plan/decisions.md` D4 — #1018 a ROM zip ship target (a zip with the raw ROM + text docs: license/NOTICE info + a short how-to-run-on-your-own-hardware/emulator note, built like the itch zip, resolving through the config paths/metadata, neutral how-to-run default with a kit hook) and #1019 collect the license/NOTICE files into a `licenses/` subfolder across the itch zip, the Electron app, and the new ROM zip (first determine the source of the current root-level sprawl); `NOTICE.console-kit.txt` must still ship.

**Accepted:** standing autonomous-train grant (jbc-train-auto-run, Jason 2026-12-16); the epic's Gate-B spawn sign-off covers subsequent Stage-A phases. Build-heavy + disk-tight — df-gate, keep scratch under `$TMPDIR`, clean up.
