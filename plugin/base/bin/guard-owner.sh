#!/usr/bin/env bash
# .inspire/bin/guard-owner.sh

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"
source "$SCRIPT_DIR/_keyed-heads.sh"
source "$SCRIPT_DIR/_link-reads.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127
sdd_init_counters

SCOPE="${1:-}"
RULE="guard-owner"
STACK="$SDD_BOOTSTRAP_ROOT/stack.md"
UNIT_KINDS="action entity process bundle store layout pattern component screen"
GUARD_HEADS=" actor "

GD_TMP="$(mktemp -t sdd-guard.XXXXXX)"
GD_UNITS="$(mktemp -t sdd-guard-units.XXXXXX)"
trap 'rm -f "$GD_TMP" "$GD_UNITS"' EXIT

[ -f "$STACK" ] || exit 0

gd_profile_ids() {
  local id skill language
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    printf '%s\n' "$id"
    while IFS= read -r skill; do
      [ -n "$skill" ] || continue
      language="$(sdd_fm_value "$skill" '.language')"
      [ -n "$language" ] && [ "$language" != "null" ] && printf '%s\n' "$language"
    done < <(sdd_stack_skills "$id")
  done < <(sdd_fm_list "$STACK" '.profiles') | awk '!seen[$0]++'
}

gd_binding_profiles() {
  local id skill
  while IFS= read -r id; do
    while IFS= read -r skill; do
      [ -n "$skill" ] || continue
      [ "$(sdd_fm_value "$skill" '.layer')" = "backend" ] || continue
      sdd_body_section "$skill" "Bindings" | grep '[^[:space:]]' >/dev/null || continue
      printf '%s\n' "$skill"
    done < <(sdd_stack_skills "$id")
  done < <(gd_profile_ids) | awk '!seen[$0]++'
}

gd_owner_lines() {
  kh_strip_comments "$1" > "$GD_TMP"
  sdd_body_section "$GD_TMP" "Bindings" | awk "${SDD_AWK_FENCE_SKIP}"'
    function trim(v) { gsub(/^[[:space:]]+|[[:space:]]+$/, "", v); return v }
    index($0, "**Guard owner:**") == 1 {
      rest = trim(substr($0, length("**Guard owner:**") + 1))
      if (match(rest, /`[^`]*`/)) rest = substr(rest, RSTART + 1, RLENGTH - 2)
      print "owner:" trim(rest)
    }
  '"${SDD_AWK_FENCE_FUNCS}"
}

gd_is_guarded() {
  local key head fseg line
  kh_strip_comments "$1" > "$GD_TMP"
  while IFS="$KH_FS" read -r key head fseg line; do
    case "$GUARD_HEADS" in *" $(kh_head_word "$head") "*) [ -n "$head" ] && return 0 ;; esac
  done < <(kh_entries "$GD_TMP" "Preconditions" bullet)
  return 1
}

gd_index_units() {
  local kind files
  for kind in $UNIT_KINDS; do
    files=()
    while IFS= read -r file; do
      [ -n "$file" ] && files+=("$file")
    done < <(sdd_find_typed "$SDD_SPEC_ROOT" "$kind")
    [ "${#files[@]}" -gt 0 ] || continue
    awk -v kind="$kind" '
      function value(line, key,   v) {
        v = line
        sub("^" key ":[[:space:]]*", "", v); sub(/[[:space:]]*#.*$/, "", v)
        gsub(/^["\047]|["\047]$/, "", v)
        return v
      }
      function emit(   name, out) {
        name = file
        sub(/^.*\//, "", name)
        sub("\\." kind "\\.md$", "", name)
        if (kind == "store" || kind == "layout" || kind == "pattern" || kind == "component") out = name
        else if (id != "" && id != "null") { out = id; gsub(/::/, ".", out) }
        else if ((kind == "entity" || kind == "action") && module != "" && module != "null") out = module "." name
        else out = name
        printf "%s\t%s\t%s\n", out, kind, file
      }
      FNR == 1 {
        if (file != "") emit()
        file = FILENAME; id = ""; module = ""; fm = ($0 == "---"); done = !fm
        next
      }
      done { next }
      $0 == "---" { done = 1; next }
      /^id:/     { id = value($0, "id") }
      /^module:/ { module = value($0, "module") }
      END { if (file != "") emit() }
    ' "${files[@]}"
  done > "$GD_UNITS"
}

gd_touches_entity() {
  sdd_body_section "$1" "Entities" | grep '^### ' >/dev/null
}

gd_owner_closure() {
  local queue=("$1") seen=" $1 " file form ref id path target
  while [ "${#queue[@]}" -gt 0 ]; do
    file="${queue[0]}"
    queue=("${queue[@]:1}")
    printf '%s\n' "$file"
    while IFS=$'\t' read -r form ref id path; do
      [ "$form" = "wiki" ] && continue
      case "$path" in
        *.action.md) target="$path" ;;
        *)
          [ -n "$id" ] || continue
          target="$(gd_unit_of "$id")"
          [ "${target%%$'\t'*}" = "action" ] || continue
          target="${target#*$'\t'}"
          ;;
      esac
      case "$seen" in *" $target "*) continue ;; esac
      seen="$seen$target "
      queue+=("$target")
    done < <(sdd_fm_link_refs "$file" requires)
  done
}

gd_check_closure() {
  local owner_file="$1" file orders=1
  while IFS= read -r file; do
    if [ "$file" != "$owner_file" ] && gd_is_guarded "$file"; then
      sdd_finding "error" "$RULE" "$PROFILE" \
        "guard-owner-cycle: \`**Guard owner:**\` names \`$OWNER\`, which requires $file, an action with an \`actor(…)\` precondition that waits on the owner; INSPIRE Factory refuses the plan (PR-11)"
      sdd_count_error
    fi
    gd_touches_entity "$file" && orders=0
  done < <(gd_owner_closure "$owner_file")
  if [ "$orders" -ne 0 ]; then
    sdd_finding "warning" "$RULE" "$PROFILE" \
      "guard-owner-orders-nothing: \`**Guard owner:**\` names \`$OWNER\`, and neither it nor any action it requires touches an entity, so nothing orders the session, users or roles its guard reads before the guarded actions; list them in its \`## Entities\` or \`requires:\`"
    sdd_count_warning
  fi
}

gd_unit_of() {
  awk -F'\t' -v id="${1//::/.}" '$1 == id { print $2 "\t" $3; exit }' "$GD_UNITS"
}

PROFILES=()
while IFS= read -r profile; do
  [ -n "$profile" ] && PROFILES+=("$profile")
done < <(gd_binding_profiles)
[ "${#PROFILES[@]}" -eq 1 ] || exit 0
PROFILE="${PROFILES[0]}"

GUARDED=()
while IFS= read -r action; do
  [ -n "$action" ] || continue
  gd_is_guarded "$action" && GUARDED+=("$action")
done < <(sdd_find_actions "$SCOPE")
[ "${#GUARDED[@]}" -gt 0 ] || exit 0

OWNERS="$(gd_owner_lines "$PROFILE")"
COUNT=0
[ -n "$OWNERS" ] && COUNT="$(printf '%s\n' "$OWNERS" | grep -c '')"
OWNER="$(printf '%s\n' "$OWNERS" | head -1)"
OWNER="${OWNER#owner:}"

if [ "$COUNT" -gt 1 ]; then
  sdd_finding "error" "$RULE" "$PROFILE" \
    "guard-owner-repeated: \`## Bindings\` has $COUNT \`**Guard owner:**\` lines; one action builds the guard, so keep one"
  sdd_count_error
fi

if [ "$COUNT" -eq 0 ]; then
  sdd_finding "warning" "$RULE" "$PROFILE" \
    "guard-owner-missing: ${#GUARDED[@]} action(s) in scope have an \`actor(…)\` precondition (${GUARDED[0]} first), and \`## Bindings\` has no \`**Guard owner:**\` line, so each is planned without the unit that builds its guard; name that action there once"
  sdd_count_warning
  sdd_exit_with_counters
  exit $?
fi

gd_index_units
found=""
[ -n "$OWNER" ] && found="$(gd_unit_of "$OWNER")"
if [ -z "$OWNER" ]; then
  sdd_finding "error" "$RULE" "$PROFILE" \
    "guard-owner-unknown: a \`**Guard owner:**\` line names no unit; INSPIRE Factory refuses every guarded action (DR-B2)"
  sdd_count_error
elif [ -z "$found" ]; then
  sdd_finding "error" "$RULE" "$PROFILE" \
    "guard-owner-unknown: \`**Guard owner:**\` names \`$OWNER\`, which is no unit of $SDD_SPEC_ROOT; INSPIRE Factory refuses every guarded action (DR-B2)"
  sdd_count_error
else
  kind="${found%%$'\t'*}"
  file="${found#*$'\t'}"
  if [ "$kind" != "action" ]; then
    sdd_finding "error" "$RULE" "$PROFILE" \
      "guard-owner-not-action: \`**Guard owner:**\` names \`$OWNER\`, a unit of kind $kind, not an action; INSPIRE Factory refuses every guarded action (DR-B2)"
    sdd_count_error
  elif gd_is_guarded "$file"; then
    sdd_finding "error" "$RULE" "$PROFILE" \
      "guard-owner-guarded: \`**Guard owner:**\` names \`$OWNER\`, an action with an \`actor(…)\` precondition, which would be planned after itself; INSPIRE Factory refuses every guarded action (DR-B2)"
    sdd_count_error
  else
    gd_check_closure "$file"
  fi
fi

sdd_exit_with_counters
