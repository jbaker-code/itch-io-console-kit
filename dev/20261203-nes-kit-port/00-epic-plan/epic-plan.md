# Epic — NES kit port

**Goal:** the real NES kit (`../itch-io-nes-kit`) stands on `@codercowboy/console-kit`, ported from the rewired copy `tmp/nes-kit-copy`, with the copy's leftovers fixed and the scratch rule applied.

**Phase map (serial):**

- 01-port: builder (opus, 3h) carries the rewire and fixes the leftovers; verifier (opus, 2h) reruns everything; on FAIL the verify ↔ bug-fixer loop (sonnet, cap 5).

**Deliverable:** the ported kit in place, all suites green (unit 108+, browser 37+, Electron 9/9), the same game (ROM byte-identical, frame hash match), docs current.

**After:** retire `tmp/nes-kit-copy` to `tmp/safe-to-delete/` (about 1 GB) once Jason is happy.

Pre-task receipt: `pretask-01.md`. Run under the jbc-train-auto-run rules (session 0004).
