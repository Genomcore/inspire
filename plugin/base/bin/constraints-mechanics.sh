#!/usr/bin/env bash
# .inspire/bin/constraints-mechanics.sh
#
# Rule: a constraint is stated once, on its `Constraints:` line (W-1).
#
# A `Notes` or `Description` cell still carrying a constraint after the
# constraint itself moved to a `Constraints:` line — the entity's `## Fields`
# Notes, the descriptor's `## Inputs` Description, and the descriptor's
# `## Entities` field-touch Notes, which is where an action tends to narrate the
# entity's own rule. Recognising a constraint word inside prose means matching
# words that have legitimate prose uses, so this is a heuristic — it is a FLAT
# WARNING at every lifecycle, never ramping and never a refusal, exactly the
# posture the prose-style heuristics carry. Inline code is exempt: a token
# quoted as a token names the constraint rather than restating it.
#
# Whether a `Constraints:` line is well formed — its place, its vocabulary, the
# `id` marker, a sub-section that names no field (`OS-E1`, `OS-E2`, `OS-E4`,
# `OS-E8`, `OS-E9`, `OS-A7`) — is the deriver's question, and
# `derive-refusals.sh` reports its answer.
#
# Scope: the rule receives one `$1` and checks `$1 ∩ each of its layers`.
#
# Usage:
#   .inspire/bin/constraints-mechanics.sh
#   .inspire/bin/constraints-mechanics.sh inspire_kb/01_spec/_modules/auth

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"
source "$SCRIPT_DIR/_keyed-heads.sh"

sdd_require_tools || exit 127
sdd_init_counters

SCOPE="${1:-}"

CM_TMP=""
cm_cleanup() {
  local rc=$?
  [ -n "$CM_TMP" ] && rm -f "$CM_TMP"
  return $rc
}
trap cm_cleanup EXIT

cm_read_copy() {
  if [ -z "$CM_TMP" ]; then
    CM_TMP="$(mktemp -t sdd-constraints.XXXXXX)" || return 1
  fi
  kh_strip_comments "$1" > "$CM_TMP" || return 1
  printf '%s\n' "$CM_TMP"
}

# cm_table_column <file> <section> <n> — the nth column of that section's table,
#   one `name<TAB>cell` record per data row (column 1 is always the name).
cm_table_column() {
  sdd_body_section "$1" "$2" \
    | awk -v col="$3" '
      !/^\|/ { tab = 0 }
      /^\|/ && !tab { tab = 1; next }
      /^\|/ {
        gsub(/^\|[[:space:]]*|[[:space:]]*\|$/, "")
        n = split($0, parts, /[[:space:]]*\|[[:space:]]*/)
        if (n < 1) next
        name = parts[1]
        gsub(/^`|`$/, "", name)
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", name)
        if (name == "" || name ~ /^-+$/) next
        cell = (n >= col) ? parts[col] : ""
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", cell)
        printf "%s\t%s\n", name, cell
      }
    '
}

# cm_notes_pass <file> <target> <section> <column>
#   W-1: flat warning, one finding per (name, phrase) pair so the operator sees
#   exactly which cell to trim. One cell is fed at a time, so `kh_prose_hits`'
#   line number is always 1 and only the phrase is read back.
cm_notes_pass() {
  local file="$1" target="$2" section="$3" col="$4"
  local name cell hit
  while IFS=$'\t' read -r name cell; do
    [ -z "$name" ] && continue
    [ -z "$cell" ] && continue
    while IFS=$'\t' read -r _ hit; do
      [ -z "$hit" ] && continue
      sdd_finding "warning" "constraints-mechanics" "$target" \
        "W-1: \`$name\` still states \"$hit\" in prose — a constraint belongs on the Constraints line, and the cell says what it means to a reader, not that it exists"
      sdd_count_warning
    done < <(printf '%s\n' "$cell" | kh_prose_hits "$KH_PROSE_CONSTRAINT_PHRASES")
  done < <(cm_table_column "$file" "$section" "$col")
}

check_entity() {
  local file="$1" copy
  copy="$(cm_read_copy "$file")" || return 0
  cm_notes_pass "$copy" "$file" "Fields" 3
}

check_action() {
  local file="$1" copy
  copy="$(cm_read_copy "$file")" || return 0
  cm_notes_pass "$copy" "$file" "Inputs" 4
  # The `## Entities` field-touch table's Notes column is the other place a
  # constraint gets restated — an action narrating the entity's rule instead of
  # letting the entity's Constraints line carry it. Column 5 across every
  # per-entity sub-table; the sub-tables share one column layout, so one pass
  # reads them all.
  cm_notes_pass "$copy" "$file" "Entities" 5
}

DOMAIN_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"

if [ -n "$DOMAIN_SCOPE" ]; then
  while IFS= read -r action; do
    [ -z "$action" ] && continue
    check_action "$action"
  done < <(sdd_find_actions "$DOMAIN_SCOPE")

  while IFS= read -r entity; do
    [ -z "$entity" ] && continue
    check_entity "$entity"
  done < <(sdd_find_entities "$DOMAIN_SCOPE")
fi

sdd_exit_with_counters
