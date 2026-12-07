# Punchlist

> Running ledger, updated after each phase reconciles.

## Pending
- Jason: clear the kit's `tmp/safe-to-delete/` (about 1 GB: removed files, replaced files, old zips) and retire `tmp/nes-kit-copy` (about 1 GB) when happy.
- Follow-up: a kit-side guard test for the scratch rule (verifier concern 1): a scratch path written straight to the temp dir, or a `path.resolve(os.tmpdir())` cleanup guard, leaves the NES kit's suite green. Same gap in the GB kit. Something like the SDK's `cleanup-guards.test.mjs`, possibly exported from the SDK for kits.
- Decide: publish or vendor the SDK (01-port/findings/questions.md item 1).
- Unverified: Windows zips on a Windows PC; README build timings.

## Done
- 2026-12-03 01-port verifier r1 (opus): PASS, every row reproduced (unit 109/109, browser 37/37, Electron 9/9 first try, single file byte-identical, frame parity 24/24 with a mutation check that the tool can fail). Concerns: no kit test holds the scratch rule (follow-up); prd.md and delivery-plan.md have their pre-edit copy only in git (fine, Jason committed first); README Install sentence fixed by the orchestrator; disk. Verdict: 01-port/findings/verifier-r1-verdict.md. Epic complete.
- 2026-12-03 01-port builder r1 (opus): port landed. 172 files moved aside, 37 changed + 6 new from the copy; unit 109/109, browser 37/37, Electron 9/9 (one launch timeout on the first run, then 9/9 twice); single file byte-identical to the copy's build, frame parity 24/24. Findings in 01-port/findings/HANDOFF.md. Open for Jason: questions.md (publish the SDK? GB kit cleanup-guard realpath bug).

## Cut / deferred
