# Trash review 2026-12-03 (read-only, nothing moved)

Disk at review time: /dev/disk4s5 59Gi size, 31Gi used, 6.0Gi avail, 84% (df -h /System/Volumes/Data). Clock was Thu Dec 3 14:57 PST.

## A1. Phase tmp/ folders (keep subagent.env in each)

Only four finished phases have a tmp/ at all. The sdk-extract-gb-kit phases and 00-epic-plan folders have none. gg-kit/02-gg-kit-build was not touched. Total about 78K, all tiny. High confidence for all.

- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/tmp/builder-r1" (empty dir, Dec 2 22:05)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261202-scratch-under-project-tmpdir/02-kits-scratch/tmp/builder-r1" (empty dir, Dec 3 10:26)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-nes-kit-port/01-port/tmp/builder-r1" (empty dir, Dec 3 10:50)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-nes-kit-port/01-port/tmp/verifier-r1" (empty dir, Dec 3 12:00)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-nes-kit-port/01-port/tmp/verifier-r1-v1" (empty dir, Dec 3 10:50)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-nes-kit-port/01-port/tmp/verifier1-env.md" (23K, Dec 3 11:59, copy of worker env prompt)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-nes-kit-port/01-port/tmp/worker-env.md" (23K, Dec 3 11:32, same)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-gg-kit/01-gg-emulator-research/tmp/researcher-r1" (empty dir, Dec 3 12:36)
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-gg-kit/01-gg-emulator-research/tmp/worker-env.md" (23K, Dec 3 13:45, same)

## A2. Stray misquoted-path folders

None found. Project root holds only .claude, dev, docs, node_modules, src, tmp plus files. No Files, Shared, My or Volumes fragments at the root or one level into dev phase folders (only the normal tests/ and tools/ empty dirs, which are part of the phase scaffold, not trash).

## A3. Project root tmp/

- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/tmp/nes-kit-copy" 544M, Dec 2 17:05. Old NES kit copy, ported into ../itch-io-nes-kit. grep of gg-kit/02-gg-kit-build/plan.md and findings/ for nes-kit-copy returned no hits. High confidence. Note CLAUDE.md status text still mentions tmp/nes-kit-copy as history, and finished phase docs reference it; harmless.
- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/tmp/safe-to-delete" 18K (builder-gg-r1, session-0003), already trash. High confidence.
- KEEP "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/tmp/tpm-signoff" (6K, live tokens).

Total A3 deletable: about 544M.

## B. OS temp dir, this project family

Nothing in /var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T is older than 2 days (boot was Dec 1), so everything is judged by role. Excluded: itch-io-game-gear-kit, itch-io-console-kit/builder-r1, anything modified in the last 2 hours (cutoff 12:57, includes all 14:xx 0B run dirs under itch-io-console-kit, itch-io-gb-kit, itch-io-nes-kit; itch-io-gb-kit/gb-config-cli and gb-game-folder are 14:52 so active).

High confidence:
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/own-playwright-16282" 180K Dec 2 22:16
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/own-playwright-16498" 180K Dec 2 22:31
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/own-playwright-28894" 180K Dec 2 22:19
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/own-playwright-60428" 180K Dec 2 22:23
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/own-playwright-76729" 180K Dec 2 22:26
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/own-playwright-93049" 180K Dec 2 22:09
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/electron-0003.log" 4K Dec 2 22:36
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/unit-0003.log" 56K Dec 2 22:27
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/unit-0003b.log" 56K Dec 2 22:32
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/console-kit" 0B (5 empty gb-* subdirs, Dec 3 12:06, pre-rule scratch)
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/nes-harness-itch-images-awrBH2" 0B Dec 2 17:04
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/console-kit-shot.png" 4K Dec 2 15:35
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/gg-research" 117M, Dec 3 13:56 (finished research, per orchestrator; slightly under 2h old, confirm the research agent is done)
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/gg-planner" 1.3M Dec 3 14:10 and "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/gg-planner-fold-100.json" 4K Dec 3 14:06 (finished per orchestrator, inside the 2h window, so medium)

Medium confidence:
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/verifier-r1" 8.5M Dec 3 12:11 (NES port verifier scratch, port finished; logs and build outputs)
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/kit-build" 0B Dec 3 12:06, "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-console-kit/t1-01" 0B Dec 3 12:05 (empty, older than 2h)
- "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/itch-io-nes-kit/asar", "electron", "electron-tests", "itch-images", "itch-verify", "itch-zip", "version-check" (all 0B to 4K, Dec 3 12:01 to 12:12, from the finished NES port; the parent itch-io-nes-kit is live so move only these children)
- Loose Game Boy kit leftovers from Dec 1 and 2, under 10M total: "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-build" 1.5M, "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-build-layout-5dCm9e", "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-build-ripedge-TWoliy", 17 "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-build-run-*" dirs (all Dec 1 13:17, about 10M together), "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-builder-shots" 92K, "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-nes-manifest-now.txt" 148K, "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-sounds-handoff.txt" 4K, "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gb-browser.log" 12K (Dec 3 10:38; the gb kit phase 05 is finished but the gb-kit may still be in use, medium).

Total group B high: about 120M. Medium: about 20M.

## B-other. Other projects, stale (older than 2 days)

None qualify, since nothing in the temp dir is older than 2 days. FYI, not listed for moving: "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/squares-*" 286 entries 5.8G (squares-ds 5.5G, one touched in last 2h, so another project is active), gbs-* 36 entries 279M (latest 10:58), playwright-artifacts-* 492 entries 19M (Dec 1 13:27 to Dec 3 14:45), bgsim2-shot-* 113 entries 24M, look-masters-* 121 empty dirs, rts-* 3.4M, theme-* 5M. Candidates for a later pass once they pass 2 days.

## Unsure, not listed

- "/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/dev/20261203-gg-kit/00-epic-plan" has no tmp. Nothing else flagged in the project.
