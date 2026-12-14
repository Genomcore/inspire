#!/usr/bin/env bash
# .inspire/bin/conventions.sh
#
# The project's effective wire conventions: for each id in stack.md's
# `wire_conventions:`, every decision of the catalogue file's `## Project policy`
# table with the answer stack.md's `## Wire conventions` table records, or the
# catalogue default when the answer is missing or "not decided yet", then the
# catalogue file's `## Wire shape` section as written.
#
# This tool is not a review rule: `review.sh` does not run it and no hook does.
# It reads and writes nothing else.
#
# Usage:
#   .inspire/bin/conventions.sh            markdown, one block per convention
#   .inspire/bin/conventions.sh --json     {conventions:[{id, decisions:[{decision, answer, source}], wire_shape}]}
#   .inspire/bin/conventions.sh --check    exit 1 and list each problem, exit 0 when there is none
#
# A problem is an id with no catalogue file, a stack.md decision no catalogue
# decision matches, or a catalogue decision stack.md leaves out. Decisions match
# case-insensitively, ignoring surrounding whitespace and backticks.
#
# Run from the project root. Reads `$SDD_BOOTSTRAP_ROOT/stack.md` and
# `$SDD_SKILLS_ROOT/_references/conventions/{id}.md`. Exit 2 on a usage error or
# a missing stack.md, 127 when yq or jq is missing.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

usage() {
  sed -n '/^# Usage:/,/^[^#]/p' "$0" | sed -e '/^[^#]/d' -e 's/^# \{0,1\}//'
}

MODE=md
while [ $# -gt 0 ]; do
  case "$1" in
    --json)    [ "$MODE" = md ] || { usage >&2; exit 2; }; MODE=json ;;
    --check)   [ "$MODE" = md ] || { usage >&2; exit 2; }; MODE=check ;;
    -h|--help) usage; exit 0 ;;
    *)         echo "conventions.sh: unknown argument $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

STACK="$SDD_BOOTSTRAP_ROOT/stack.md"
CATALOGUE="$SDD_SKILLS_ROOT/_references/conventions"
[ -f "$STACK" ] || { echo "conventions.sh: no stack.md at $STACK" >&2; exit 2; }
sdd_require_tools || exit 127

T="$(mktemp -d -t sdd-conventions.XXXXXX)"
trap 'rm -rf "$T"' EXIT

# conv_rows <file> <heading> — the body rows of the first table in the `## <heading>…`
# section, one line each, cells trimmed and joined by tabs. `\|` stays a pipe.
conv_rows() {
  awk -v h="## $2" '
    /^[ \t]*```/ { fence = !fence }
    !fence && /^##? / { on = (index($0, h) == 1); n = 0; done = 0; next }
    !on || done { next }
    /^[ \t]*\|/ {
      n++
      if (n == 1 || $0 ~ /^[ \t]*\|[ \t:|-]+$/) next
      line = $0
      gsub(/\\\|/, "\001", line)
      sub(/^[ \t]*\|/, "", line); sub(/\|[ \t]*$/, "", line)
      c = split(line, cell, "|"); out = ""
      for (i = 1; i <= c; i++) {
        v = cell[i]; gsub(/^[ \t]+|[ \t]+$/, "", v); gsub(/\001/, "|", v)
        out = out (i > 1 ? "\t" : "") v
      }
      print out
      next
    }
    n > 0 { done = 1 }
  ' "$1"
}

# conv_section <file> <heading> — the `## <heading>…` section as written, heading
# first, without the blank lines that end it.
conv_section() {
  awk -v h="## $2" '
    /^[ \t]*```/ { fence = !fence }
    !fence && /^##? / { if (on) exit; on = (index($0, h) == 1); if (on) { print; body = 1 }; next }
    !on { next }
    /^[ \t]*$/ { if (body) blank++; next }
    { for (; blank > 0; blank--) print ""; body = 1; print }
  ' "$1"
}

# The key two decisions match on.
NORM='function norm(s) { gsub(/`/, "", s); gsub(/^[ \t]+|[ \t]+$/, "", s); return tolower(s) }'

IDS="$(sdd_fm_list "$STACK" '.wire_conventions')"
conv_rows "$STACK" "Wire conventions" > "$T/stack.tsv"
: > "$T/policy.tsv"
: > "$T/problems"
[ -n "$IDS" ] || echo "conventions.sh: $STACK declares no wire_conventions:" >&2

for id in $IDS; do
  file="$CATALOGUE/$id.md"
  if [ ! -f "$file" ]; then
    echo "$STACK: wire convention \`$id\` has no catalogue file ($file)" >> "$T/problems"
    continue
  fi
  conv_rows "$file" "Project policy" > "$T/$id.policy"
  cat "$T/$id.policy" >> "$T/policy.tsv"
  conv_section "$file" "Wire shape" > "$T/$id.shape"
  # decision · answer · source, and a fourth column `missing` when stack.md has no row
  # or leaves its answer empty.
  awk -F'\t' "$NORM"'
    FILENAME == ARGV[1] { if ($2 != "" && !(norm($1) in ans)) ans[norm($1)] = $2; next }
    {
      k = norm($1)
      if (!(k in ans)) { print $1 "\t" $3 "\tdefault\tmissing"; next }
      a = ans[k]; u = a; gsub(/[`*_]/, "", u); gsub(/^[ \t]+/, "", u)
      if (index(tolower(u), "not decided yet") == 1) print $1 "\t" $3 "\tdefault"
      else print $1 "\t" a "\tproject"
    }
  ' "$T/stack.tsv" "$T/$id.policy" > "$T/$id.rows"
  awk -F'\t' -v s="$STACK" -v id="$id" '
    $4 == "missing" { print s ": decision \"" $1 "\" of `" id "` is not in the Wire conventions table — record it, as \"not decided yet\" if it is open" }
  ' "$T/$id.rows" >> "$T/problems"
  echo "$id" >> "$T/found"
done

awk -F'\t' -v s="$STACK" "$NORM"'
  FILENAME == ARGV[1] { known[norm($1)] = 1; next }
  !(norm($1) in known) { print s ": decision \"" $1 "\" in the Wire conventions table matches no decision of the named conventions" }
' "$T/policy.tsv" "$T/stack.tsv" >> "$T/problems"

FOUND="$(cat "$T/found" 2>/dev/null)"

case "$MODE" in
  check)
    if [ -s "$T/problems" ]; then
      cat "$T/problems"
      echo "conventions.sh: $(wc -l < "$T/problems" | tr -d ' ') problem(s)" >&2
      exit 1
    fi
    if [ -n "$FOUND" ]; then echo "conventions.sh: stack.md records every decision of: ${FOUND//$'\n'/, }"
    else echo "conventions.sh: no wire convention to check"; fi
    ;;
  json)
    for id in $FOUND; do
      jq -n --arg id "$id" --rawfile rows "$T/$id.rows" --rawfile shape "$T/$id.shape" '{
        id: $id,
        decisions: [$rows | split("\n")[] | select(length > 0) | split("\t")
                    | {decision: .[0], answer: .[1], source: .[2]}],
        wire_shape: ($shape | sub("^[^\n]*\n?"; "") | sub("^\n+"; "") | sub("\n+$"; "") | if . == "" then null else . end)
      }'
    done | jq -s '{conventions: .}'
    ;;
  md)
    for id in $FOUND; do
      echo "# Wire convention \`$id\`"
      echo
      echo "| Decision | Answer |"
      echo "|---|---|"
      awk -F'\t' '{ d = $1; a = $2; gsub(/\|/, "\\|", d); gsub(/\|/, "\\|", a)
        if ($3 == "default") a = a " (default — not decided yet)"; print "| " d " | " a " |" }' "$T/$id.rows"
      if [ -s "$T/$id.shape" ]; then echo; cat "$T/$id.shape"; fi
      echo
    done
    [ -s "$T/problems" ] && sed 's/^/conventions.sh: /' "$T/problems" >&2
    ;;
esac
exit 0
