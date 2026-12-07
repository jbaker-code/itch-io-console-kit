#!/usr/bin/env bash
# final-runs.sh — the final, one-at-a-time runs of every suite of the copy and of the SDK, with a log each.
# Usage: bash final-runs.sh <project-root> <log-dir>
# Runs, in order (never two at once; the Electron suites in particular must not overlap):
#   copy: build:itch twice (zip sha256 each), npm test, test:browser, test:electron
#   SDK:  list-tests over src/tests/unit (per-file TAP -> jsonl), test:browser, test:electron
# Writes <log-dir>/final-*.log and <log-dir>/final-DONE when it ends. Exit code 0 always (results are in the logs).
set -u
ROOT="$1"; LOG="$2"; mkdir -p "$LOG"
PHASE="$ROOT/dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume"
cd "$ROOT/tmp/nes-kit-copy"
npm run -s build:itch > "$LOG/final-itch-1.log" 2>&1; shasum -a 256 dist/itch-io/*.zip > "$LOG/final-itch-zip-1.txt"
npm run -s build:itch > "$LOG/final-itch-2.log" 2>&1; shasum -a 256 dist/itch-io/*.zip > "$LOG/final-itch-zip-2.txt"
npm test > "$LOG/final-copy-unit.log" 2>&1
npm run test:browser > "$LOG/final-copy-browser.log" 2>&1
npm run test:electron > "$LOG/final-copy-electron.log" 2>&1
cd "$ROOT"
node "$PHASE/tools/list-tests.mjs" "$ROOT" src/tests/unit "$LOG/sdk-tests-final.jsonl" --jobs 2 > "$LOG/final-sdk-unit.log" 2>&1
node "$PHASE/tools/list-tests.mjs" "$ROOT/tmp/nes-kit-copy" src/tests/unit "$LOG/kit-tests-final.jsonl" --jobs 3 > "$LOG/final-kit-list.log" 2>&1
npm run test:browser > "$LOG/final-sdk-browser.log" 2>&1
npm run test:electron > "$LOG/final-sdk-electron.log" 2>&1
df -g / | tail -1 > "$LOG/final-df.txt"
echo done > "$LOG/final-DONE"
