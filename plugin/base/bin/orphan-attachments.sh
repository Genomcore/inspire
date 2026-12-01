#!/usr/bin/env bash
# .inspire/bin/orphan-attachments.sh

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_init_counters

SCOPE="${1:-$SDD_SPEC_ROOT}"

while IFS= read -r tech; do
  [ -n "$tech" ] || continue
  unit="$(sdd_twin_unit "$tech")"
  if [ -z "$unit" ]; then
    sdd_finding "error" "orphan-attachments" "$tech" \
      "technical file that is no twin: a twin is {name}.{kind}.tech.md beside its unit, and only these kinds have one: ${SDD_TWIN_KINDS// /, } — move its content to the twin of the unit it describes, or to a technical ADR"
    sdd_count_error
    continue
  fi
  [ -f "$unit" ] && continue
  sdd_finding "error" "orphan-attachments" "$tech" \
    "twin without its unit: ${unit##*/} is not in this directory — give the twin its unit's name, or remove it"
  sdd_count_error
done < <(sdd_find_typed "$SCOPE" tech)

while IFS= read -r rationale; do
  [ -n "$rationale" ] || continue
  adr="${rationale%.rationale.md}.md"
  [ -f "$adr" ] && continue
  sdd_finding "error" "orphan-attachments" "$rationale" \
    "ADR rationale without its ADR: ${adr##*/} is not in this directory — give the rationale its ADR's name, or remove it"
  sdd_count_error
done < <(sdd_find_adr_rationales "$SCOPE")

sdd_exit_with_counters
