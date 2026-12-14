#!/usr/bin/env bash
# .inspire/bin/process-shape.sh
#
# Rule: a process states what starts it, which actions it runs, and a domain it
# affects that those actions can reach (adr-kb-structure D7).
#
#   TRIGGER  — `## Trigger` holds something. A process with no trigger never runs.
#              A time relative to a store key, a call refused with an error class
#              or code, and the person's inactivity start only a face process.
#   REQUIRES — `## Requires` links at least one action. A process with no action
#              does nothing, unless it is a face process whose steps write its
#              store, navigate, show a component or retry the refused call.
#   STEPS    — those step forms belong to a face process only. `retry the call`
#              needs a refused-call trigger, and a navigation opens a screen of the
#              process's own face.
#   RUNS     — a face process says in `## Runs` whether it runs `once per tab` or
#              `once per device` (a warning when absent); no other process has
#              `## Runs`.
#   AFFECTS  — every entity `## Affects` links is touched by one of the actions in
#              `## Requires` (their `## Entities` section). A process cannot
#              change what none of its actions writes.
#   ID       — `id:` is `{scope}.{process}`: two segments, its scope `global`, a
#              module or a face.
#
# Severity: lifecycle-progressive by the process's own `lifecycle:`.
#
# Usage:
#   .inspire/bin/process-shape.sh
#   .inspire/bin/process-shape.sh inspire_kb/01_spec/_processes

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"
source "$SCRIPT_DIR/_link-reads.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127
sdd_init_counters

SCOPE="$(sdd_scope_intersect "${1:-}" "$SDD_SPEC_ROOT")"
[ -n "$SCOPE" ] || exit 0

emit() {
  sdd_finding "$1" "process-shape" "$2" "$3"
  sdd_count_by_severity "$1"
}

declared_ids() {
  sdd_section_link_ids "$1" "$2" \
    | while IFS= read -r l; do
        l="${l%%#*}"
        printf '%s\n' "${l//./::}"
      done | sort -u
}

sdd_build_id_index "$SDD_SPEC_ROOT"
_sdd_entity_index
trap 'rm -f "${SDD_ID_INDEX_FILE:-}" "${SDD_ENTITY_INDEX_FILE:-}"' EXIT

FACE_IDS="$(sdd_find_faces "$SDD_SPEC_ROOT" | while IFS= read -r f; do sdd_artifact_id "$f"; done)"
ERROR_CLASSES=" unauthenticated forbidden not-found unavailable other "

is_face() {
  [ -n "$1" ] && printf '%s\n' "$FACE_IDS" | grep -xF -- "$1" >/dev/null
}

prose_of() {
  sdd_body_section "$1" "$2" | grep -vE '^[[:space:]]*$|^[[:space:]]*<!--'
}

face_trigger() {
  if printf '%s\n' "$1" | grep -iE '[0-9]+ (second|minute|hour|day)s? (before|after) store `[^`]+`' >/dev/null; then
    echo "a time relative to a store key"
  elif printf '%s\n' "$1" | grep -iE 'refused (as|with) `[^`]+`' >/dev/null; then
    echo "a refused call"
  elif printf '%s\n' "$1" | grep -iE 'inactive for [0-9]+ (second|minute|hour)s?' >/dev/null; then
    echo "the person's inactivity"
  fi
}

face_steps() {
  printf '%s\n' "$1" | grep -E '(set|clear) store `[^`]+`|→ \[|show \[|retry the call|in every tab' \
    | sed -E 's/^[[:space:]]*[-*][[:space:]]*//; s/^`?(B[0-9]+)`?.*/\1/' | sort -u
}

while IFS= read -r p; do
  [ -n "$p" ] || continue
  sev="$(sdd_progressive_severity "$(sdd_fm_value "$p" '.lifecycle')")"

  id="$(sdd_fm_value "$p" '.id')"
  case "$id" in
    "") emit "$sev" "$p" "process carries no id: — write id: {scope}.{process} (scope: global, a module or a face)" ;;
    *.*.*|.*|*.) emit "$sev" "$p" "process id '$id' is not {scope}.{process}" ;;
    *.*) ;;
    *) emit "$sev" "$p" "process id '$id' is not {scope}.{process}" ;;
  esac

  scope="${id%%.*}"
  face=""
  is_face "$scope" && face="$scope"
  trigger="$(prose_of "$p" "Trigger")"
  steps="$(sdd_body_section "$p" "Behaviour")"
  kind="$(face_trigger "$trigger")"
  stepped="$(face_steps "$steps")"

  if [ -z "$trigger" ]; then
    emit "$sev" "$p" "process has no trigger: '## Trigger' says what starts it (a schedule, an event, start-up, another process)"
  fi

  if [ -z "$face" ]; then
    [ -n "$kind" ] && emit "$sev" "$p" "process starts on $kind, which only a face process can: it runs inside one application — scope it to a face"
    while IFS= read -r b; do
      [ -n "$b" ] && emit "$sev" "$p" "step $b writes the store, navigates, shows a component or retries a call, which only a face process can — scope it to a face"
    done <<< "$stepped"
    sdd_has_section "$p" "Runs" && emit "$sev" "$p" "process has '## Runs', which only a face process has: a module or global process runs once, on the server"
  else
    runs="$(prose_of "$p" "Runs" | tr -d '`' | sed -E 's/^[[:space:]]+//; s/[[:space:].]+$//')"
    case "$runs" in
      "once per tab"|"once per device") ;;
      "") emit "warning" "$p" "face process states no '## Runs': write 'once per tab' or 'once per device'" ;;
      *) emit "$sev" "$p" "'## Runs' is '$runs' — 'once per tab' or 'once per device'" ;;
    esac
    cls="$(printf '%s\n' "$trigger" | grep -oE 'refused as `[^`]+`' | head -1 | sed -E 's/.*`([^`]+)`/\1/')"
    if [ -n "$cls" ]; then
      case "$ERROR_CLASSES" in
        *" $cls "*) ;;
        *) emit "$sev" "$p" "trigger refuses as '$cls', which is not an error class: unauthenticated, forbidden, not-found, unavailable or other — write 'refused with \`{code}\`' for an error code" ;;
      esac
    fi
    if printf '%s\n' "$steps" | grep 'retry the call' >/dev/null && [ "$kind" != "a refused call" ]; then
      emit "$sev" "$p" "a step retries the call, and the trigger is not a refused call: only 'refused as' or 'refused with' gives a call to retry"
    fi
    while IFS=$'\t' read -r ln form target text path; do
      [ -n "$path" ] || continue
      case "$path" in *.screen.md) ;; *) continue ;; esac
      sid="$(sdd_link_id "$path")" || continue
      case "$sid" in
        "$face".*) ;;
        *) emit "$sev" "$p" "a step opens screen '$sid', which is not a screen of face '$face'" ;;
      esac
    done < <(sdd_section_links "$p" "Behaviour")
  fi

  required="$(declared_ids "$p" "Requires" | grep -E '^[A-Za-z0-9_-]+::[A-Za-z0-9_-]+::[A-Za-z0-9_-]+$')"
  if [ -z "$required" ]; then
    if [ -z "$face" ] || [ -z "$stepped" ]; then
      emit "$sev" "$p" "process runs no action: '## Requires' links the actions it calls (a face process may instead write its store, navigate or show a component in its steps)"
      continue
    fi
  fi

  touched=""
  while IFS= read -r a; do
    f="$(sdd_resolve_id "$a")"
    [ -n "$f" ] || continue
    touched="$touched
$(sdd_entities_touched "$f" | cut -f1 | sed 's/\./::/g' | sort -u)"
  done <<< "$required"

  while IFS= read -r e; do
    [ -n "$e" ] || continue
    case "$e" in *::*::*) continue ;; *::*) ;; *) continue ;; esac
    printf '%s\n' "$touched" | grep -xF "$e" >/dev/null && continue
    emit "$sev" "$p" "process affects $e, which none of its required actions touches"
  done < <(declared_ids "$p" "Affects")
done < <(sdd_find_processes "$SCOPE")

sdd_exit_with_counters
