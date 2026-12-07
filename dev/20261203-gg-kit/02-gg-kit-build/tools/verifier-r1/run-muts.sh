#!/bin/bash
# usage: run-muts.sh <S> ; applies each unit-level mutation in its own copy and runs the named test files
S="$1"; C="$S/mut/itch-io-game-gear-kit"
run() { local m="$1"; shift; local D; D=$(node "$S/mutate.mjs" "$C" "$S/mutants" "$m") || { echo "== $m: mutate failed"; return; }; echo "== $m ($*)"; (cd "$D" && node --test "$@" 2>&1 | grep -E '^ℹ (pass|fail)|^✖' | sort -u | head -8); }
run prefix src/tests/unit/kit.test.mjs
run checksumRefuse src/tests/unit/rom.test.mjs src/tests/unit/rom-check.test.mjs
run smsAccept src/tests/unit/rom.test.mjs
run copierAccept src/tests/unit/rom.test.mjs
run titleFrame100 src/tests/unit/kit.test.mjs
run stereoSwap src/tests/unit/emulator.test.mjs
run windowOff src/tests/unit/emulator.test.mjs
