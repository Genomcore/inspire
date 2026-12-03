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

# Every pipe into a quiet grep in a shell script under the given roots. A file's own
# test/ directories are left out, matched below each root so the path above it never
# counts. Lines continued with `\`, `|`, `||` or `&&` are joined first, quoted text is
# blanked so a pattern never reads as an option, and -q, -…q…, --quiet or --silent
# anywhere among grep's words counts. Prints `{root}/{file}:{line}: {text}`.
SCAN='
  function flush(   s, rest, seg, n, i, t) {
    if (buf == "") return
    s = buf
    gsub(/\x27[^\x27]*\x27/, "\x27\x27", s); gsub(/"[^"]*"/, "\"\"", s)
    rest = s
    while (match(rest, /(^|[^|])\|[ \t]*grep([ \t]|$)/)) {
      rest = substr(rest, RSTART + RLENGTH); seg = rest
      sub(/[|;&)].*/, "", seg)
      n = split(seg, t, /[ \t]+/)
      for (i = 1; i <= n; i++)
        if (t[i] ~ /^-[A-Za-z]*q[A-Za-z]*$/ || t[i] ~ /^--(quiet|silent)$/) {
          print FILENAME ":" at ": " buf; buf = ""; return
        }
    }
    buf = ""
  }
  FNR == 1 { flush() }
  {
    line = $0
    if (buf == "") { if (line ~ /^[ \t]*#/) next; at = FNR }
    more = 0
    if (line ~ /\\[ \t]*$/) { sub(/\\[ \t]*$/, "", line); more = 1 }
    else if (line ~ /(\||&&)[ \t]*$/) more = 1
    buf = buf (buf == "" ? "" : " ") line
    if (!more) flush()
  }
  END { flush() }
'
early_greps() {
  local root
  for root in "$@"; do
    [ -d "$root" ] || continue
    (cd "$root" && find . -type f -name '*.sh' -not -path '*/test/*' -exec awk "$SCAN" {} +) \
      | sed "s|^\./|$root/|"
  done
}

probe() { mkdir -p "$(dirname "$T/$1")"; printf '%s\n' '#!/usr/bin/env bash' "$2" > "$T/$1"; }

# Each shape a scan of the first option group alone would miss.
n=0
while IFS= read -r shape; do
  n=$((n + 1)); probe "bad$n/s.sh" "$shape"
  premise "the scan finds: $shape" '[ -n "$(early_greps "$T/bad$n")" ]'
done <<'SHAPES'
printf "%s\n" "$x" | grep -qxF "$y" && echo hit
printf "%s\n" "$x" | grep -xF -q "$y" && echo hit
printf "%s\n" "$x" | grep -E -q "$y" && echo hit
printf "%s\n" "$x" | grep --quiet "$y" && echo hit
SHAPES
probe "pipe-eol/s.sh" "$(printf '%s\n' 'printf "%s\n" "$x" |' '  grep -q "$y" && echo hit')"
premise "the scan finds a pipe that ends its line, grep -q on the next" '[ -n "$(early_greps "$T/pipe-eol")" ]'
probe "backslash/s.sh" "$(printf '%s\n' 'printf "%s\n" "$x" | \' '  grep -q "$y" && echo hit')"
premise "the scan finds grep -q after a backslash continuation" '[ -n "$(early_greps "$T/backslash")" ]'

while IFS= read -r shape; do
  n=$((n + 10)); probe "ok$n/s.sh" "$shape"
  eq "the scan passes: $shape" "$(early_greps "$T/ok$n")" ""
done <<'SHAPES'
[ -n "$a" ] || grep -qx "$id" <(cut -f1 x) && echo hit
grep -q x <<< "$v" && echo hit
printf "%s\n" "$x" | grep -E '-q|--quiet' >/dev/null && echo hit
# printf "%s\n" "$x" | grep -q "$y"
SHAPES

# A root below a directory named test is still scanned; a test/ inside it is not.
probe "test/root/bin/s.sh" 'printf "%s\n" "$x" | grep -q "$y"'
probe "test/root/bin/test/t.sh" 'printf "%s\n" "$x" | grep -q "$y"'
got="$(early_greps "$T/test/root")"
premise "a root under a test/ directory is scanned" '[ -n "$got" ]'
hasnt "a test/ directory inside the root is left out" "$got" "/bin/test/"

found="$(early_greps "$PLUGIN_ROOT/base/bin" "$PLUGIN_ROOT/base/hooks" "$PLUGIN_ROOT/scripts" "$PLUGIN_ROOT/skills")"
premise "the shipped roots hold shell scripts" '[ -n "$(find "$PLUGIN_ROOT/base/bin" -name "*.sh" -not -path "*/base/bin/test/*" | head -1)" ]'
eq "no shipped script pipes into grep -q" "$found" ""

summary
