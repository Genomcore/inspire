#!/usr/bin/env bash
# plugin/base/bin/test/test-session-kb.sh — a complete KB writes session handling
# as face processes and passes every validator
#
# Usage: bash plugin/base/bin/test/test-session-kb.sh

set -uo pipefail

HERE="$(cd -P "$(dirname "$0")" && pwd -P)"
REVIEW="$HERE/../review.sh"
KB="$HERE/session-kb/kb"
PROCESSES="$KB/01_spec/_faces/portal/_processes"

pass=0; fail=0
ok(){ echo "PASS $1"; pass=$((pass+1)); }
bad(){ echo "FAIL $1"; fail=$((fail+1)); }
eq(){ if [ "$2" = "$3" ]; then ok "$1"; else bad "$1"; diff <(printf '%s\n' "$3") <(printf '%s\n' "$2") | sed 's/^/    /'; fi; }
lacks(){ if printf '%s\n' "$3" | grep -F >/dev/null -- "$2"; then bad "$1"; printf '%s\n' "$3" | grep -F -- "$2" | sed 's/^/    /'; else ok "$1"; fi; }

STDERR="$(SDD_SPEC_ROOT="$KB/01_spec" SDD_KB_ROOT="$KB" "$REVIEW" "$KB" 2>&1 >/dev/null | sed "s#$KB/##g")"
STATUS="$(SDD_SPEC_ROOT="$KB/01_spec" SDD_KB_ROOT="$KB" "$REVIEW" "$KB" >/dev/null 2>&1; echo $?)"

eq    "review.sh exits 0" "$STATUS" "0"
lacks "no finding is an error" '"severity":"error"' "$STDERR"
lacks "process-shape reports nothing" '"rule":"process-shape"' "$STDERR"
lacks "store-coherence reports nothing" '"rule":"store-coherence"' "$STDERR"
lacks "stack-prose reports nothing" '"rule":"stack-prose"' "$STDERR"
eq    "no warning remains" "$(printf '%s\n' "$STDERR" | grep -c '"severity"')" "0"

for p in renew-before-expiry renew-on-expired sign-in-on-session-end idle-warning idle-sign-out; do
  if [ -f "$PROCESSES/$p.process.md" ]; then ok "process $p exists"; else bad "process $p exists"; fi
done

echo ""
echo "Passed: $pass · Failed: $fail"
[ "$fail" -eq 0 ]
