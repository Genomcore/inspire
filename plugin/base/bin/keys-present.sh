#!/usr/bin/env bash
# .inspire/bin/keys-present.sh
#
# Rule: the keyed sections of a use-case file carry their keys, well-formed.
#
#   Use-case file — `*.feature.md`
#     `## Main flow` — every numbered step keyed `B{n}` (`OS-F1`, `OS-F2`,
#     `OS-F4`).
#     `## Preconditions` / `## Postconditions` — declared-none or keyed
#     `P{n}` / `Q{n}`, with heads from V3 / V4 (`OS-F3`, `OS-F4`).
#
# `## Main flow` steps carry NO heads. A step is prose by nature; a head there
# would restate a pre- or postcondition, and two spellings of one claim drift.
#
# Use-case files carry no `lifecycle:`, so every finding here is a warning.
#
# The keyed sections of an entity document and of an action descriptor
# (`OS-E3`, `OS-E5`, `OS-E6`, `OS-A1` … `OS-A9`) are the deriver's:
# `derive-refusals.sh` derives each unit and reports what the deriver refuses. A
# use-case file is not a unit, so nothing derives it, and its classes stay here.
#
# Finding messages carry the class id from
# `.claude/skills/_references/keyed-heads.md`, so a finding, a golden fixture and
# that catalogue all name the same thing.
#
# Scope: the rule receives one `$1` and checks `$1 ∩ each of its layers` — see
# `bin/README.md` §Scope.
#
# Usage:
#   .inspire/bin/keys-present.sh                              # every layer
#   .inspire/bin/keys-present.sh inspire_kb/01_spec/_modules/auth/_domain     # one domain

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"
source "$SCRIPT_DIR/_keyed-heads.sh"

sdd_require_tools || exit 127
sdd_init_counters

SCOPE="${1:-}"

# One scratch file for the whole run, created on first use and removed by the
# EXIT trap — an interrupted run leaves nothing behind.
KP_TMP=""
kp_cleanup() {
  local rc=$?
  [ -n "$KP_TMP" ] && rm -f "$KP_TMP"
  return $rc
}
trap kp_cleanup EXIT

# kp_read_copy <file> — sets KP_TMP to a comment-stripped copy and echoes its
# path. Sets a global rather than printing a mktemp result from a subshell,
# which would strand the file the trap is meant to remove.
kp_read_copy() {
  if [ -z "$KP_TMP" ]; then
    KP_TMP="$(mktemp -t sdd-keys.XXXXXX)" || return 1
  fi
  kh_strip_comments "$1" > "$KP_TMP" || return 1
  printf '%s\n' "$KP_TMP"
}

# ─────────────────────────────────────────────────────────────────────────────
# Checks
# ─────────────────────────────────────────────────────────────────────────────

# kp_keyed_section <read_file> <target> <section> <marker> <key-prefix>
#                  <vocab|-> <severity> <class-empty> <class-unkeyed>
#                  <class-badhead> <class-dup>
#   The shared pass over one keyed section. <vocab> of `-` skips head
#   validation. <class-empty> of `-` means the section is allowed to hold prose
#   that is not entries at all (used for `## Errors`, whose bullets may be
#   inheritance notes rather than error declarations).
kp_keyed_section() {
  local file="$1" target="$2" section="$3" marker="$4" prefix="$5"
  local vocab="$6" sev="$7" c_empty="$8" c_unkeyed="$9" c_badhead="${10}" c_dup="${11}"

  sdd_has_section "$file" "$section" || return 0

  if kh_is_declared_none "$file" "$section"; then
    return 0
  fi

  local sev_empty sev_unkeyed sev_badhead sev_dup
  sev_empty="$sev"
  sev_unkeyed="$sev"
  sev_badhead="$sev"
  sev_dup="$sev"

  local entries keyed=0 unkeyed=0 seen=" " dups=" "
  entries="$(kh_entries "$file" "$section" "$marker")"

  if [ -z "$entries" ]; then
    if [ "$c_empty" != "-" ] && [ -n "$(kh_section_content_lines "$file" "$section")" ]; then
      sdd_finding "$sev_empty" "keys-present" "$target" \
        "$c_empty: ## $section carries content that is neither a declared-none body ('None.') nor keyed \`$prefix{n}\` entries"
      sdd_count_by_severity "$sev_empty"
    fi
    return 0
  fi

  local key head first line reason
  while IFS="$KH_FS" read -r key head first line; do
    [ -z "$key$head$first$line" ] && continue
    if [ -z "$key" ]; then
      unkeyed=$((unkeyed + 1))
      sdd_finding "$sev_unkeyed" "keys-present" "$target" \
        "$c_unkeyed: ## $section entry carries no \`$prefix{n}\` key: $line"
      sdd_count_by_severity "$sev_unkeyed"
      continue
    fi
    keyed=$((keyed + 1))
    if [ "$prefix" != "-" ] && ! [[ "$key" =~ ^${prefix}[0-9]+$ ]]; then
      sdd_finding "$sev_unkeyed" "keys-present" "$target" \
        "$c_unkeyed: ## $section entry key \`$key\` is not of the form \`$prefix{n}\`"
      sdd_count_by_severity "$sev_unkeyed"
      continue
    fi
    case "$seen" in
      *" $key "*)
        case "$dups" in
          *" $key "*) ;;
          *) dups="$dups$key "
             sdd_finding "$sev_dup" "keys-present" "$target" \
               "$c_dup: ## $section reuses key \`$key\` — keys are unique within a keyspace, never renumbered and never reused"
             sdd_count_by_severity "$sev_dup" ;;
        esac ;;
      *) seen="$seen$key " ;;
    esac
    if [ "$vocab" != "-" ] && [ -n "$head" ]; then
      reason="$(kh_check_head "$head" "$vocab")"
      if [ -n "$reason" ]; then
        sdd_finding "$sev_badhead" "keys-present" "$target" \
          "$c_badhead: ## $section entry \`$key\` — $reason"
        sdd_count_by_severity "$sev_badhead"
      fi
    fi
  done <<< "$entries"
}

# kp_steps <read_file> <target> <section> <severity> <class-first> <class-mixed>
#          <class-dup>
#   Numbered-step sections. The FIRST step carrying no key is reported as the
#   old-shape marker for the whole artifact; further unkeyed steps alongside
#   keyed ones are reported as a mixed section. Splitting the two is what lets a
#   reader tell "this artifact predates keys" from "this artifact was edited
#   carelessly".
kp_steps() {
  local file="$1" target="$2" section="$3" sev="$4"
  local c_first="$5" c_mixed="$6" c_dup="$7"
  sdd_has_section "$file" "$section" || return 0
  local entries first_key="" n=0 keyed=0 unkeyed=0 seen=" " dups=" "
  local sev_first sev_mixed sev_dup
  sev_first="$sev"
  sev_mixed="$sev"
  sev_dup="$sev"
  entries="$(kh_entries "$file" "$section" step)"
  [ -z "$entries" ] && return 0
  local key head fseg line
  while IFS="$KH_FS" read -r key head fseg line; do
    [ -z "$key$head$fseg$line" ] && continue
    n=$((n + 1))
    [ "$n" = "1" ] && first_key="$key"
    if [ -z "$key" ]; then
      unkeyed=$((unkeyed + 1))
      continue
    fi
    keyed=$((keyed + 1))
    if ! [[ "$key" =~ ^B[0-9]+$ ]]; then
      sdd_finding "$sev_mixed" "keys-present" "$target" \
        "$c_mixed: ## $section step key \`$key\` is not of the form \`B{n}\`"
      sdd_count_by_severity "$sev_mixed"
      continue
    fi
    case "$seen" in
      *" $key "*)
        case "$dups" in
          *" $key "*) ;;
          *) dups="$dups$key "
             sdd_finding "$sev_dup" "keys-present" "$target" \
               "$c_dup: ## $section reuses step key \`$key\` — the markdown ordinal is presentation, the key is identity"
             sdd_count_by_severity "$sev_dup" ;;
        esac ;;
      *) seen="$seen$key " ;;
    esac
  done <<< "$entries"

  if [ -z "$first_key" ]; then
    sdd_finding "$sev_first" "keys-present" "$target" \
      "$c_first: ## $section step 1 carries no \`B{n}\` key — the artifact predates keyed steps"
    sdd_count_by_severity "$sev_first"
  fi
  if [ "$keyed" -gt 0 ] && [ "$unkeyed" -gt 0 ]; then
    sdd_finding "$sev_mixed" "keys-present" "$target" \
      "$c_mixed: ## $section mixes keyed and unkeyed steps ($keyed keyed, $unkeyed unkeyed)"
    sdd_count_by_severity "$sev_mixed"
  fi
}

check_feature() {
  local file="$1" copy sev
  copy="$(kp_read_copy "$file")" || return 0
  # Use-case files carry no `lifecycle:`, so this resolves to warning — the
  # severity every finding in that layer already carries.
  sev="$(sdd_progressive_severity "$(sdd_fm_value "$file" '.lifecycle')")"
  kp_steps "$copy" "$file" "Main flow" "$sev" "OS-F1" "OS-F2" "OS-F4"
  kp_keyed_section "$copy" "$file" "Preconditions" bullet "P" "$KH_V3" "$sev" \
    "OS-F3" "OS-F3" "OS-F3" "OS-F4"
  kp_keyed_section "$copy" "$file" "Postconditions" bullet "Q" "$KH_V4" "$sev" \
    "OS-F3" "OS-F3" "OS-F3" "OS-F4"
}

# ─────────────────────────────────────────────────────────────────────────────
# Dispatch — one pass per layer, each over its own slice of the scope
# ─────────────────────────────────────────────────────────────────────────────

FEATURE_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"

if [ -n "$FEATURE_SCOPE" ]; then
  while IFS= read -r feature; do
    [ -z "$feature" ] && continue
    check_feature "$feature"
  done < <(sdd_find_features "$FEATURE_SCOPE")
fi

sdd_exit_with_counters
