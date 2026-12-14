#!/usr/bin/env bash
# .inspire/bin/spec-identity.sh
#
# Rule: every specification artifact has an id it can be found by, and only one
# artifact has it (adr-kb-structure D2, D3, D8).
#
#   RESERVED  — a user-chosen id never starts with `_`: a leading `_` is INSPIRE
#               structure (`_modules/`, `_faces/` …). Error.
#   UNIQUE    — two artifacts of one type never share an id within the scope D3
#               names: the project for modules, ADRs, bundles, faces, stores,
#               processes and catalog entries; the module for features.
#               Entities, actions and screens are checked by the rules that own
#               them. Error.
#   TYPE      — a frontmatter `type:` (or a `kind:` that names a type) agrees with
#               the typed extension. Error.
#   STORE ID  — a store's id, its face's, is the id of no other unit the Factory
#               plans (an entity, action, screen, bundle, process or catalog entry):
#               the Factory keys units by id alone and refuses such a plan (PR-14).
#               Error.
#   FACES AND BUNDLES, as a set (what the surface roster used to check):
#               two faces never share a shell; a face's `bundles:` names bundles
#               that exist, and its `shell_layout:` a layout that exists; a
#               bundle declares its `package:` (warning — the Factory cannot plan
#               its mount test without one).
#   BUNDLE TYPE — a bundle's file is `{id}.{type}.bundle.md`, type one of api ·
#               cli · sdk · library, read from the end. A bundle with no type, an
#               unknown type, no `id:`, or an id that is a type word is an error: the
#               Factory refuses the run and names it. A project whose backend
#               renders binding claims (`layer: backend` with `## Bindings`) and
#               has no `api` bundle is an error too, since every action would be
#               private (0240-private-actions-get-no-route). `/inspire-face type`
#               fixes both.
#   CLI COMMANDS — each `## Actions` entry of a `cli` bundle links one action and
#               names its command after the link (`— superuser invite`). An entry
#               with no command, a whole-module entry, a command used twice in the
#               bundle and an action with an `actor(…)` precondition are errors:
#               the Factory refuses the run (DR-N5 … DR-N8).
#
# Scope: `$1 ∩ 01_spec` for what is reported; the indexes are spec-wide, because a
# duplicate is not local.
#
# Usage:
#   .inspire/bin/spec-identity.sh
#   .inspire/bin/spec-identity.sh inspire_kb/01_spec/_faces

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"
source "$SCRIPT_DIR/_keyed-heads.sh"
source "$SCRIPT_DIR/_link-reads.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127
sdd_init_counters

SCOPE="$(sdd_scope_intersect "${1:-}" "$SDD_SPEC_ROOT")"
[ -n "$SCOPE" ] || exit 0
[ -d "$SDD_SPEC_ROOT" ] || exit 0

emit() {
  sdd_finding "$1" "spec-identity" "$2" "$3"
  sdd_count_by_severity "$1"
}

in_scope() {
  case "$(sdd_scope_norm "$1")" in
    "$(sdd_scope_norm "$SCOPE")" | "$(sdd_scope_norm "$SCOPE")"/*) return 0 ;;
  esac
  return 1
}

INDEX="$(mktemp -t sdd-spec-identity.XXXXXX)"
CLI_TMP="$(mktemp -t sdd-spec-identity-cli.XXXXXX)"
trap 'rm -f "$INDEX" "$CLI_TMP"' EXIT

# kind <TAB> uniqueness key <TAB> id <TAB> path — one row per typed artifact.
TYPES="module feature entity action adr adr.rationale bundle face store screen process component layout pattern"
for t in $TYPES; do
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    id="$(sdd_artifact_id "$f")"
    case "$t" in
      feature)
        # Unique within its module: the module directory holding `_features/`.
        key="${f%/_features/*}" ;;
      *) key="project" ;;
    esac
    printf '%s\t%s\t%s\t%s\n' "$t" "$key" "$id" "$f" >> "$INDEX"
  done < <(sdd_find_typed "$SDD_SPEC_ROOT" "$t")
done

while IFS="$(printf '\t')" read -r kind key id file; do
  in_scope "$file" || continue

  base="${file##*/}"
  case "$id" in
    _*) emit "error" "$file" "id '$id' starts with '_', which is reserved for INSPIRE structure — rename it" ;;
    *) case "$base" in
         _*) emit "error" "$file" "file name '$base' starts with '_', which is reserved for navigation and INSPIRE structure" ;;
       esac ;;
  esac

  case "$kind" in
    entity|action|screen) ;;
    *)
      other="$(awk -F'\t' -v k="$kind" -v key="$key" -v id="$id" -v self="$file" \
        '$1 == k && $2 == key && $3 == id && $4 != self { print $4; exit }' "$INDEX")"
      [ -n "$other" ] && emit "error" "$file" "duplicate $kind id '$id': also declared by $other"
      ;;
  esac

  declared="$(sdd_fm_value "$file" '.type')"
  [ -n "$declared" ] && [ "$declared" != "null" ] || declared="$(sdd_fm_value "$file" '.kind')"
  case "$declared" in
    module-hub) declared="module" ;;
    rationale|adr-rationale) declared="adr.rationale" ;;
  esac
  case " $TYPES " in
    *" $declared "*)
      [ "$declared" = "$kind" ] || \
        emit "error" "$file" "frontmatter says this is a $declared, its extension says $kind — one of them is wrong" ;;
  esac
done < "$INDEX"

while IFS="$(printf '\t')" read -r kind key id file; do
  [ "$kind" = "store" ] || continue
  in_scope "$file" || continue
  while IFS="$(printf '\t')" read -r other_kind other_file; do
    emit "error" "$file" "store '$id' shares its id with the $other_kind $other_file — the Factory plans units by id and refuses this plan (PR-14); rename the face or the $other_kind"
  done < <(awk -F'\t' -v id="$id" '
    $1 ~ /^(entity|action|screen|bundle|process|component|layout|pattern)$/ {
      other = $3; gsub(/::/, ".", other)
      if (other == id) print $1 "\t" $4
    }' "$INDEX")
done < "$INDEX"

# Faces and bundles, as a set.
bundles="$(awk -F'\t' '$1 == "bundle" { print $3 }' "$INDEX")"
SHELLS="$(mktemp -t sdd-spec-shells.XXXXXX)"
trap 'rm -f "$INDEX" "$SHELLS"' EXIT
while IFS= read -r face; do
  [ -n "$face" ] || continue
  shell="$(sdd_fm_value "$face" '.shell')"
  [ -n "$shell" ] && [ "$shell" != "null" ] && printf '%s\t%s\n' "$shell" "$face" >> "$SHELLS"
done < <(sdd_find_faces "$SDD_SPEC_ROOT")

while IFS= read -r face; do
  [ -n "$face" ] || continue
  in_scope "$face" || continue
  shell="$(sdd_fm_value "$face" '.shell')"
  if [ -n "$shell" ] && [ "$shell" != "null" ]; then
    other="$(awk -F'\t' -v s="$shell" -v self="$face" '$1 == s && $2 != self { print $2; exit }' "$SHELLS")"
    [ -n "$other" ] && emit "error" "$face" "shell '$shell' is also the shell of $other — two faces cannot share a route prefix"
  fi
  while IFS= read -r b; do
    [ -n "$b" ] || continue
    printf '%s\n' "$bundles" | grep -xF "$b" >/dev/null || \
      emit "error" "$face" "face uses bundle '$b', which no {bundle}.{type}.bundle.md declares"
  done < <(sdd_fm_list "$face" '.bundles')
  shell_layout="$(sdd_fm_value "$face" '.shell_layout')"
  if [ -n "$shell_layout" ] && [ "$shell_layout" != "null" ]; then
    awk -F'\t' -v id="$shell_layout" '$1 == "layout" && $3 == id { f = 1 } END { exit !f }' "$INDEX" || \
      emit "error" "$face" "face names shell layout '$shell_layout', which no {layout}.layout.md declares"
  fi
done < <(sdd_find_faces "$SDD_SPEC_ROOT")

# Whether an action has an `actor(…)` precondition.
is_guarded_action() {
  local key head fseg line
  kh_strip_comments "$1" > "$CLI_TMP"
  while IFS="$KH_FS" read -r key head fseg line; do
    [ -n "$head" ] && [ "$(kh_head_word "$head")" = "actor" ] && return 0
  done < <(kh_entries "$CLI_TMP" "Preconditions" bullet)
  return 1
}

# The command an entry names: the text after its link, without the dash that opens
# it and without backticks, whitespace collapsed.
entry_command() {
  local rest="$1"
  rest="${rest//\`/}"
  rest="$(printf '%s' "$rest" | sed -E 's/^[[:space:]]*(—|–|-|:)?[[:space:]]*//; s/[[:space:]]+/ /g; s/[[:space:]]+$//')"
  printf '%s' "$rest"
}

# A `cli` bundle names the command of each action it lists (0270-cli-bundle-commands).
check_cli_commands() {
  local bundle="$1" ln form target text path line rest cmd aid seen=$'\n'
  while IFS=$'\t' read -r ln form target text path; do
    [ -n "$ln" ] || continue
    line="$(sed -n "${ln}p" "$bundle")"
    rest="${line#*"]($target)"}"
    [ "$rest" != "$line" ] || rest="${line#*"](<$target>)"}"
    case "$path" in
      *.module.md)
        emit "error" "$bundle" "cli bundle lists the whole module '$text' — list each action with its command, since each one needs its own; the Factory refuses the run (DR-N6)"
        continue ;;
    esac
    case "$rest" in
      *"(whole module)"*)
        emit "error" "$bundle" "cli bundle lists the whole module '$text' — list each action with its command, since each one needs its own; the Factory refuses the run (DR-N6)"
        continue ;;
    esac
    [ -n "$path" ] || continue
    aid="$(sdd_link_id "$path")" || continue
    cmd="$(entry_command "$rest")"
    if [ -z "$cmd" ]; then
      emit "error" "$bundle" "cli bundle entry '$aid' names no command — write it after the link (\`- [$aid](…) — {command}\`); the Factory refuses the run (DR-N5). /inspire-face type asks for each one"
    elif printf '%s' "$seen" | grep -xF "$cmd" >/dev/null; then
      emit "error" "$bundle" "cli bundle uses the command '$cmd' twice — each action needs a command of its own; the Factory refuses the run (DR-N7)"
      continue
    else
      seen="$seen$cmd"$'\n'
    fi
    case "$path" in
      *.action.md)
        is_guarded_action "$path" && \
          emit "error" "$bundle" "cli bundle lists '$aid', which has an actor(…) precondition — a command runs with no caller, so INSPIRE cannot say who runs it; the Factory refuses the run (DR-N8)" ;;
    esac
  done < <(sdd_section_links "$bundle" "Actions")
}

while IFS= read -r bundle; do
  [ -n "$bundle" ] || continue
  in_scope "$bundle" || continue
  pkg="$(sdd_fm_value "$bundle" '.package')"
  if [ -z "$pkg" ] || [ "$pkg" = "null" ]; then
    emit "warning" "$bundle" "bundle declares no package: — the package that exposes its actions is recorded nowhere"
  fi
  btype="$(sdd_bundle_type "$bundle")"
  bname="$(sdd_bundle_name_id "$bundle")"
  if [ -z "$btype" ]; then
    if sdd_is_bundle_type "$bname"; then
      emit "error" "$bundle" "bundle file names type '$bname' and no id — name it {id}.$bname.bundle.md; /inspire-face type does it"
    else
      emit "error" "$bundle" "bundle declares no type — name it $bname.{api|cli|sdk|library}.bundle.md; the Factory refuses a run with an untyped bundle, and /inspire-face type walks every bundle without one"
    fi
  elif ! sdd_is_bundle_type "$btype"; then
    emit "error" "$bundle" "bundle type '$btype' is not one of: $SDD_BUNDLE_TYPES"
  else
    bid="$(sdd_fm_value "$bundle" '.id')"
    [ "$bid" = "null" ] && bid=""
    if [ -z "$bid" ]; then
      emit "error" "$bundle" "bundle declares no id: — write id: $bname; the INSPIRE Factory would read the whole file name, type included, as its id"
    elif sdd_is_bundle_type "$bid"; then
      emit "error" "$bundle" "bundle id '$bid' is a type word — the type is read from the end of the file name, so choose another id"
    elif [ "$bid" != "$bname" ]; then
      emit "error" "$bundle" "bundle id '$bid' differs from the id its file name gives, '$bname' — rename one of them"
    fi
  fi
  [ "$btype" = "cli" ] && check_cli_commands "$bundle"
done < <(sdd_find_bundles "$SDD_SPEC_ROOT")

# A backend that renders binding claims needs an `api` bundle: only an action that
# an `api` bundle lists gets a route. Checked on a whole-spec run only.
if [ "$(sdd_scope_norm "$SCOPE")" = "$(sdd_scope_norm "$SDD_SPEC_ROOT")" ] \
   && [ -n "$(sdd_binding_profiles)" ]; then
  has_api=0
  while IFS= read -r bundle; do
    [ -n "$bundle" ] || continue
    [ "$(sdd_bundle_type "$bundle")" = "api" ] && { has_api=1; break; }
  done < <(sdd_find_bundles "$SDD_SPEC_ROOT")
  [ "$has_api" = 1 ] || \
    emit "error" "$SDD_BOOTSTRAP_ROOT/stack.md" "the backend renders binding claims, and no {id}.api.bundle.md lists an action — every action would be private and get no route; the Factory refuses the run. /inspire-face type offers one api bundle per module"
fi

sdd_exit_with_counters
