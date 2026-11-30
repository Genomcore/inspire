#!/usr/bin/env bash
# The update migrations an upgrade crosses. Sourced, never executed.
#
# A migration is one Markdown file under plugin/skills/update/migrations/, named
# <version>-<slug>.md after the release that introduced it. It carries a change
# a hop cannot make on its own — a KB rewrite or a code fix that the operator
# accepts — and /inspire:update reads only the ones this function lists, after
# the content merge. Like a hop, a release that needs nothing has no file.
#
# Requires lib/common.sh (version_cmp) to have been sourced by the caller.

# migrations_between <plugin_root> <from> <to> → one id (<version>-<slug>) per
# line, for every migration with from < version <= to, in ascending version
# order and by slug within one version.
migrations_between() {
  local dir="$1/skills/update/migrations" from="$2" to="$3" f id v
  for f in "$dir"/*.md; do
    [ -f "$f" ] || continue
    id="$(basename "$f" .md)"
    v="${id%%-*}"
    [ "$(version_cmp "$v" "$from")" = "1" ] || continue
    [ "$(version_cmp "$v" "$to")" = "1" ] && continue
    printf '%s\n' "$id"
  done | LC_ALL=C sort -t. -k1,1n -k2,2n -k3,3n -k3,3
}
