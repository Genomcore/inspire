#!/usr/bin/env bash
# .inspire/bin/stack-prose.sh
#
# Rule: `00_bootstrap/stack.md` names an action of the KB only in `## Bindings`.
# Its other sections are stack choices in prose: no unit is told to read them and
# nothing derives a claim from them, so a behaviour written there is never built
# or tested. A sentence that names an action (``m::e::verb`` or a link to its
# `.action.md`) outside `## Bindings` is a warning that points at `inspire-process`.
#
#   ACTION — a line outside `## Bindings`, a fenced block, a comment and the
#            frontmatter names an action that exists in the KB.
#
# Scope: an action is reported when its file is in scope, or every action when the
# scope holds `stack.md`.
#
# Severity: warning.
#
# Usage:
#   .inspire/bin/stack-prose.sh
#   .inspire/bin/stack-prose.sh inspire_kb/00_bootstrap/stack.md

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127
sdd_init_counters

STACK="$SDD_BOOTSTRAP_ROOT/stack.md"
[ -f "$STACK" ] || exit 0
[ -d "$SDD_SPEC_ROOT" ] || exit 0

ALL=0
[ -n "$(sdd_scope_intersect "${1:-}" "$STACK")" ] && ALL=1
SPEC_SCOPE="$(sdd_scope_intersect "${1:-}" "$SDD_SPEC_ROOT")"
[ "$ALL" = 1 ] || [ -n "$SPEC_SCOPE" ] || exit 0

sdd_build_id_index "$SDD_SPEC_ROOT"
trap 'rm -f "${SDD_ID_INDEX_FILE:-}"' EXIT

emit() {
  sdd_finding "warning" "stack-prose" "$STACK" "$1"
  sdd_count_by_severity "warning"
}

prose_lines() {
  awk "${SDD_AWK_FM_READER}"'
    sdd_fence($0) || sdd_in_fence() { next }
    /<!--/ { incomment = 1 }
    incomment { if ($0 ~ /-->/) incomment = 0; next }
    /^## / { bindings = (sdd_heading_name($0, "## ") == "Bindings"); next }
    bindings { next }
    { print NR "\t" $0 }
  '"${SDD_AWK_FENCE_FUNCS}${SDD_AWK_HEADING_FUNCS}" "$STACK"
}

reportable() {
  local file
  file="$(sdd_resolve_id "$1")"
  [ -n "$file" ] || return 1
  case "$file" in *.action.md) ;; *) return 1 ;; esac
  [ "$ALL" = 1 ] && return 0
  [ -n "$(sdd_scope_intersect "$SPEC_SCOPE" "$file")" ]
}

named_actions() {
  local ln text id form target path
  printf '%s\n' "$LINES" | while IFS=$'\t' read -r ln text; do
    [ -n "$ln" ] || continue
    printf '%s\n' "$text" | grep -oE '[A-Za-z0-9_-]+::[A-Za-z0-9_-]+::[A-Za-z0-9_-]+' \
      | while IFS= read -r id; do printf '%s\t%s\n' "$ln" "$id"; done
  done
  sdd_links "$STACK" | while IFS=$'\t' read -r ln form target text path; do
    [ "${path%.action.md}" != "$path" ] || continue
    printf '%s\n' "$LINES" | awk -F'\t' -v n="$ln" '$1 == n { found = 1 } END { exit !found }' || continue
    id="$(sdd_artifact_id "$path" 2>/dev/null)" || continue
    printf '%s\t%s\n' "$ln" "$id"
  done
}

LINES="$(prose_lines)"

while IFS=$'\t' read -r ln id; do
  [ -n "$id" ] || continue
  reportable "$id" || continue
  emit "line $ln names action $id outside '## Bindings': no unit reads this prose, so the behaviour it describes is never built or tested — write it as a process (/inspire-process), or for a face, in its store's '## On error'"
done < <(named_actions | sort -t$'\t' -k1,1n -k2,2 -u)

sdd_exit_with_counters
