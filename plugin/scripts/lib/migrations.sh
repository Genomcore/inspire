#!/usr/bin/env bash
# The update migrations an upgrade crosses, and the ones still pending. Sourced,
# never executed.
#
# A migration is one Markdown file under plugin/skills/update/migrations/, named
# <version>-<slug>.md after the release that introduced it. It carries a change
# a hop cannot make on its own — a KB rewrite or a code fix that the operator
# accepts — and /inspire:update reads only the ones listed here, after the
# content merge. Like a hop, a release that needs nothing has no file.
#
# .inspire/migrations-pending holds, one id per line, every migration an
# upgrade crossed that nobody has settled yet. --mode update writes it BEFORE
# the lock, so an update cut off between the lock and the migrations still
# offers them on the next run, when the version range itself is empty. A
# migration leaves the file once it is applied, skipped or found nothing to do
# (scripts/migrations.sh settle); the file goes when it is empty.
#
# Requires lib/common.sh (version_cmp) to have been sourced by the caller.

_migrations_dir() { printf '%s\n' "$1/skills/update/migrations"; }

migrations_pending_path() { printf '%s\n' "$1/.inspire/migrations-pending"; }

# _migrations_order <plugin_root> — reads ids on stdin and prints each one that
# has a file, once, in ascending version order and by slug within one version.
# A pending id whose file a later plugin no longer ships is dropped.
_migrations_order() {
  local dir id
  dir="$(_migrations_dir "$1")"
  while IFS= read -r id; do
    [ -n "$id" ] && [ -f "$dir/$id.md" ] && printf '%s\n' "$id"
  done | LC_ALL=C sort -u | LC_ALL=C sort -t. -k1,1n -k2,2n -k3,3n -k3,3
}

# migrations_between <plugin_root> <from> <to> → every migration with
# from < version <= to.
migrations_between() {
  local dir="" from="$2" to="$3" f id v
  dir="$(_migrations_dir "$1")"
  for f in "$dir"/*.md; do
    [ -f "$f" ] || continue
    id="$(basename "$f" .md)"
    v="${id%%-*}"
    [ "$(version_cmp "$v" "$from")" = "1" ] || continue
    [ "$(version_cmp "$v" "$to")" = "1" ] && continue
    printf '%s\n' "$id"
  done | _migrations_order "$1"
}

# migrations_pending <plugin_root> <project_root> → the pending ids.
migrations_pending() {
  local file
  file="$(migrations_pending_path "$2")"
  [ -f "$file" ] || return 0
  _migrations_order "$1" < "$file"
}

# migrations_to_offer <plugin_root> <project_root> <from> <to> → the pending
# ids and the ones this upgrade crosses, merged.
migrations_to_offer() {
  { migrations_pending "$1" "$2"; migrations_between "$1" "$3" "$4"; } | _migrations_order "$1"
}

# migrations_write_pending <plugin_root> <project_root> <from> <to> — stores
# migrations_to_offer as the pending file, or removes the file when it is
# empty. Returns 1 when the file cannot be written.
migrations_write_pending() {
  local file ids tmp
  file="$(migrations_pending_path "$2")"
  ids="$(migrations_to_offer "$@")"
  if [ -z "$ids" ]; then
    rm -f "$file"
    return 0
  fi
  mkdir -p "$(dirname "$file")" || return 1
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  printf '%s\n' "$ids" > "$tmp" && mv "$tmp" "$file"
}

# migrations_add <plugin_root> <project_root> <id>... — adds ids to the pending
# file. /inspire:migrate adds the concept-KB ones when it moves the KB, so the
# commit of the moves records them and a cut-off session still offers them.
migrations_add() {
  local plugin_root="$1" project_root="$2" file ids tmp
  file="$(migrations_pending_path "$project_root")"
  shift 2
  ids="$({ migrations_pending "$plugin_root" "$project_root"; printf '%s\n' "$@"; } \
    | _migrations_order "$plugin_root")"
  [ -n "$ids" ] || return 0
  mkdir -p "$(dirname "$file")" || return 1
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  printf '%s\n' "$ids" > "$tmp" && mv "$tmp" "$file"
}

# migrations_settle <project_root> <id>... — removes each id from the pending
# file, and the file when nothing is left in it.
migrations_settle() {
  local file tmp id
  file="$(migrations_pending_path "$1")"
  shift
  [ -f "$file" ] || return 0
  tmp="$(mktemp "${file}.XXXXXX")" || return 1
  cp "$file" "$tmp"
  for id in "$@"; do
    grep -vxF -- "$id" "$tmp" > "$tmp.next"
    mv "$tmp.next" "$tmp"
  done
  if [ -s "$tmp" ]; then
    mv "$tmp" "$file"
  else
    rm -f "$tmp" "$file"
  fi
}

# migrations_needing_concept_kb <plugin_root> → every migration whose
# frontmatter says `needs: concept-kb`, whatever its version.
migrations_needing_concept_kb() {
  local dir f needs
  dir="$(_migrations_dir "$1")"
  for f in "$dir"/*.md; do
    [ -f "$f" ] || continue
    needs="$(sed -n '1{/^---$/!q;};2,/^---$/{/^needs: concept-kb$/p;}' "$f")"
    [ -n "$needs" ] && basename "$f" .md
  done | _migrations_order "$1"
}
