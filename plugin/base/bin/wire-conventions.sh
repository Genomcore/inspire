#!/usr/bin/env bash
# .inspire/bin/wire-conventions.sh
#
# Rule: `00_bootstrap/stack.md`'s `## Wire conventions` table records every
# decision of each convention its `wire_conventions:` names. It reports what
# `conventions.sh --check` lists:
#
#   a decision of the catalogue the table leaves out, or answers with nothing
#   ("not decided yet" counts as recorded);
#   a convention id with no catalogue file.
#
# A row no catalogue decision matches is the project's own wire decision, and is
# never reported.
#
# Scope: only when the scope holds `stack.md`.
#
# Severity: warning. An unrecorded decision takes the catalogue default, so
# nothing is built wrong; the finding asks for the decision to be made on purpose.
#
# Usage:
#   .inspire/bin/wire-conventions.sh inspire_kb/00_bootstrap/stack.md

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_init_counters

STACK="$SDD_BOOTSTRAP_ROOT/stack.md"
[ -f "$STACK" ] || exit 0
[ -n "$(sdd_scope_intersect "${1:-}" "$STACK")" ] || exit 0

while IFS= read -r line; do
  case "$line" in "$STACK: "*) ;; *) continue ;; esac
  sdd_finding "warning" "wire-conventions" "$STACK" "${line#"$STACK: "}"
  sdd_count_by_severity "warning"
done < <("$SCRIPT_DIR/conventions.sh" --check 2>/dev/null)

sdd_exit_with_counters
