#!/usr/bin/env bash
# .inspire/bin/orphan-attachments.sh

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_init_counters

SCOPE="${1:-$SDD_SPEC_ROOT}"

while IFS= read -r twin; do
  [ -n "$twin" ] || continue
  unit="$(sdd_twin_unit "$twin")"
  [ -f "$unit" ] && continue
  sdd_finding "error" "orphan-attachments" "$twin" \
    "twin without its unit: ${unit##*/} is not in this directory — give the twin its unit's name, or remove it"
  sdd_count_error
done < <(sdd_find_twins "$SCOPE")

while IFS= read -r rationale; do
  [ -n "$rationale" ] || continue
  adr="${rationale%.rationale.md}.md"
  [ -f "$adr" ] && continue
  sdd_finding "error" "orphan-attachments" "$rationale" \
    "ADR rationale without its ADR: ${adr##*/} is not in this directory — give the rationale its ADR's name, or remove it"
  sdd_count_error
done < <(sdd_find_adr_rationales "$SCOPE")

sdd_exit_with_counters
