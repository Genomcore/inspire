#!/usr/bin/env bash
# No shipped script pipes into `grep -q` (0180-sigpipe-in-scripts). Under pipefail,
# grep -q exits at its first match and the writer gets SIGPIPE once its output
# outgrows the pipe buffer, so a condition that holds reads as false. The rule is
# written in plugin/base/bin/_lib.sh's header; this file proves the mechanism and
# holds every shipped script to it.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
. "$HERE/lib/assert.sh"

T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT

# A match on the first line followed by more than the 64 KiB pipe buffer.
big="$(printf 'x\n'; awk 'BEGIN { for (i = 0; i < 5000; i++) print "aaaaaaaaaaaaaaa" }')"

premise "grep -q after an early match fails under pipefail on a large writer" \
  '! bash -c '\''set -o pipefail; printf "%s\n" "$1" | grep -q "^x"'\'' _ "$big" 2>/dev/null'
check "a grep that reads everything holds on the same writer" \
  'bash -c '\''set -o pipefail; printf "%s\n" "$1" | grep "^x" >/dev/null'\'' _ "$big"'
check "an awk that exits in END holds on the same writer" \
  'bash -c '\''set -o pipefail; printf "%s\n" "$1" | awk "\$0 == \"x\" { f = 1 } END { exit !f }"'\'' _ "$big"'

# Every line of a shell script under the given roots that pipes into grep -q.
# Comments are skipped; tests are not shipped.
early_greps() {
  find "$@" -type f -name '*.sh' -not -path '*/test/*' -print0 2>/dev/null \
    | xargs -0 grep -nE '(^|[^|])\|[[:space:]]*grep[[:space:]]+-[A-Za-z]*q' 2>/dev/null \
    | grep -vE '^[^:]+:[0-9]+:[[:space:]]*#'
}

mkdir -p "$T/probe"
printf '%s\n' '#!/usr/bin/env bash' 'printf "%s\n" "$x" | grep -qxF "$y" && echo hit' > "$T/probe/bad.sh"
premise "the scan finds a planted pipe into grep -q" '[ -n "$(early_greps "$T/probe")" ]'
printf '%s\n' '#!/usr/bin/env bash' '[ -n "$a" ] || grep -qx "$id" <(cut -f1 x) && echo hit' > "$T/probe2.sh"
mkdir -p "$T/probe2" && mv "$T/probe2.sh" "$T/probe2/ok.sh"
eq "an or-list into grep -q is not a pipe" "$(early_greps "$T/probe2")" ""

found="$(early_greps "$PLUGIN_ROOT/base/bin" "$PLUGIN_ROOT/base/hooks" "$PLUGIN_ROOT/scripts" "$PLUGIN_ROOT/skills")"
eq "no shipped script pipes into grep -q" "$found" ""

summary
