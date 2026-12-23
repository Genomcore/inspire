#!/usr/bin/env bash
# .inspire/bin/action-reachable.sh
#
# Rule: something calls every action. An action is reachable when one of these does:
#
#   - a bundle lists it, or its whole module, under `## Actions`;
#   - a screen or a shell layout binds it in `### Data` or `### Dispatches`;
#   - a store loads it in `## Server keys`;
#   - a process calls it in `## Requires`, `## Before` or `## After`;
#   - the binding profile's `**Guard owner:**` line names it: the guards call it;
#   - a reachable action `requires:` it.
#
# An action no bundle lists is private, which is legitimate, so private is never a
# finding here: only an action nothing reaches is. Two actions that require only each
# other are both reported.
#
# Severity: a warning at every lifecycle, since an action is written before its
# callers. A superseded action is not reported, and a superseded artifact calls
# nothing.
#
# Scope: the actions in scope are reported; callers are read from the whole
# specification.
#
# Usage:
#   .inspire/bin/action-reachable.sh
#   .inspire/bin/action-reachable.sh inspire_kb/01_spec/_modules/auth

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"
source "$SCRIPT_DIR/_keyed-heads.sh"
source "$SCRIPT_DIR/_link-reads.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127
sdd_init_counters

ACTIONS="$(sdd_find_actions "${1:-}")"
[ -n "$ACTIONS" ] || exit 0

TMP="$(mktemp -d -t sdd-reachable.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

# An artifact that cannot be read may be a caller, or an action to report.
no_verdict() {
  echo "error: action-reachable could not read every artifact: the rule stops without a verdict" >&2
  exit 2
}

# `{path}<TAB>{lifecycle or -}<TAB>{id}` for every artifact that calls or is called,
# in one pass: a frontmatter read per link costs seconds on a real KB. Ids have their
# dots folded to `::`, so both spellings agree.
index() {
  tr '\n' '\0' | xargs -0 awk '
    function value(v) {
      sub(/^[a-z]+:[[:space:]]*/, "", v); sub(/[[:space:]]+#.*$/, "", v)
      gsub(/^["\047]|["\047]?[[:space:]]*$/, "", v)
      return v
    }
    function emit() { if (file != "") print file "\t" (life == "" ? "-" : life) "\t" id }
    FNR == 1 { emit(); file = FILENAME; id = life = ""; fm = /^---[[:space:]]*$/; next }
    fm && /^---[[:space:]]*$/ { fm = 0 }
    fm && /^id:/ { id = value($0) }
    fm && /^lifecycle:/ { life = value($0) }
    END { emit() }
  ' | while IFS=$'\t' read -r file life id; do
    [ -n "$id" ] || id="$(sdd_artifact_id "$file")"
    printf '%s\t%s\t%s\n' "$file" "$life" "${id//./::}"
  done
}

for type in action module bundle screen layout store process; do
  sdd_find_typed "$SDD_SPEC_ROOT" "$type"
done | index > "$TMP/index" || no_verdict
# Compared with the index by id: a scope may spell the same path another way.
printf '%s\n' "$ACTIONS" | index > "$TMP/scope" || no_verdict

# live <type> — the index rows of that type that are not superseded.
live() {
  awk -F'\t' -v end=".$1.md" \
    '$2 != "superseded" && substr($1, length($1) - length(end) + 1) == end' "$TMP/index"
}

# called_text — stdin reduced to the text that calls, read as the deriver reads it: the
# `Action` cell of a table row, and a list item with its indented lines. An action named
# in a `Notes` cell or in a paragraph is only mentioned.
called_text() {
  awk '
    /^[[:space:]]*\|/ {
      item = 0; gsub(/\\\|/, "\001"); split($0, cell, "|")
      gsub(/\001/, "|", cell[3]); print cell[3]; next
    }
    /^[[:space:]]*([0-9]+[.]|[-*])[[:space:]]/ { item = 1; print; next }
    item && /^[[:space:]]+[^[:space:]]/ { print; next }
    { item = 0 }
  '
}

# LINKED — awk: whether the text writes the link to that target.
LINKED='function linked(text, target) { return index(text, "](" target) || index(text, "](<" target) }'

# calls <type> <section>… — the path of every action those sections of every live
# artifact of the type call; a bundle's modules too. A section is `{h2}` or `{h2}/{h3}`,
# and a commented-out link calls nothing.
calls() {
  local type="$1" file rest section targets='[.]action[.]md$'
  [ "$type" = bundle ] && targets='[.](action|module)[.]md$'
  shift
  while IFS=$'\t' read -r file rest; do
    kh_strip_comments "$file" > "$TMP/uncommented"
    for section in "$@"; do
      case "$section" in
        */*)      sdd_body_subsection "$TMP/uncommented" "${section%/*}" "${section#*/}" | called_text ;;
        # A process calls every action this section links, in prose too.
        Requires) sdd_body_section "$TMP/uncommented" "$section" ;;
        *)        sdd_body_section "$TMP/uncommented" "$section" | called_text ;;
      esac
    done > "$TMP/text"
    [ -s "$TMP/text" ] || continue
    sdd_links "$file" | awk -F'\t' -v targets="$targets" "$LINKED"'
      FILENAME == ARGV[1] { text = text "\n" $0; next }
      $5 ~ targets && linked(text, $3) { print $5 }
    ' "$TMP/text" -
  done < <(live "$type")
}

{
  calls bundle "Actions"
  calls screen "Bindings/Data" "Bindings/Dispatches"
  calls layout "Bindings/Data" "Bindings/Dispatches"
  calls store "Server keys"
  calls process "Requires" "Before" "After"
} | sort -u > "$TMP/called"

# ids <file> — rows of tab-separated paths, each path replaced by the id it names. A
# path from the repository root is spelled unlike the index's, so it is read apart.
ids() {
  tr '\t' '\n' < "$1" \
    | awk -F'\t' 'NR == FNR { known[$1]; next } $1 != "" && !($1 in known) && !seen[$1]++' "$TMP/index" - \
    | while IFS= read -r path; do printf '%s\t-\t%s\n' "$path" "$(sdd_link_id "$path")"; done > "$TMP/apart"
  awk -F'\t' '
    FILENAME != ARGV[3] { gsub(/\./, "::", $3); id[$1] = $3; next }
    (id[$1] != "") && (NF == 1 || id[$2] != "") { print id[$1] (NF == 1 ? "" : "\t" id[$2]) }
  ' "$TMP/index" "$TMP/apart" "$1"
}

# The graph: a row of one id is a root, a row of two is an edge. A module is a node
# with an edge to each of its actions, so a whole-module entry needs no rule of its own.
{
  ids "$TMP/called"
  while IFS= read -r profile; do
    [ -n "$profile" ] && kh_guard_owner_lines "$profile" | sed -n '1s/^owner://p' | sed 's/\./::/g'
  done < <(kh_guard_profiles)
  live action | awk -F'\t' '{ module = $3; sub(/::.*/, "", module); print module "\t" $3 }'
} > "$TMP/graph"

# requires_entries — the `requires:` entries of every live action, in one pass, since a
# yq run per action and per link costs seconds: `link<TAB>{path}<TAB>{text}` for a line
# that holds a link, `bare<TAB>{path}<TAB>{id}` for an id written without one. A
# wikilink is neither. In YAML a `#` opens a comment only after a space and outside
# quotes, and a quote opens only where a value can start.
requires_entries() {
  live action | cut -f1 | tr '\n' '\0' | xargs -0 awk '
    function uncomment(s,   i, c, before, quote) {
      before = " "
      for (i = 1; i <= length(s); i++) {
        c = substr(s, i, 1)
        if (quote != "") {
          if (c == "\\" && quote == "\"") i++
          else if (c == quote && quote == "\047" && substr(s, i + 1, 1) == quote) i++
          else if (c == quote) quote = ""
        } else if (c == "#" && before ~ /[[:space:]]/) return substr(s, 1, i - 1)
        else if ((c == "\"" || c == "\047") && before ~ /[[:space:],[]/) quote = c
        before = c
      }
      return s
    }
    FNR == 1 { on = 0; fm = /^---[[:space:]]*$/; next }
    fm && /^---[[:space:]]*$/ { fm = 0 }
    !fm { next }
    /^["\047A-Za-z_]/ { on = sub(/^["\047]?requires["\047]?[[:space:]]*:/, "") }
    !on { next }
    {
      gsub(/\t/, " "); $0 = uncomment($0)
      if (index($0, "](")) print "link\t" FILENAME "\t" $0
      gsub(/\[\[[^]]*\]\]/, ""); gsub(/\[[^]]*\]\([^)]*\)/, "")
      if (index($0, "](")) next
      while (match($0, /[A-Za-z0-9_-]+(::|\.)[A-Za-z0-9_-]+(::|\.)[A-Za-z0-9_-]+/)) {
        print "bare\t" FILENAME "\t" substr($0, RSTART, RLENGTH)
        $0 = substr($0, RSTART + RLENGTH)
      }
    }
  '
}

# unreached — `{path}<TAB>{id}` of each action in scope, superseded aside, that no root
# reaches.
unreached() {
  awk -F'\t' '
    FILENAME == ARGV[1] { if (NF == 1) hit[$1]; else { from[++n] = $1; to[n] = $2 }; next }
    !closed {
      do {
        grew = 0
        for (i = 1; i <= n; i++) if ((from[i] in hit) && !(to[i] in hit)) { hit[to[i]]; grew = 1 }
      } while (grew)
      closed = 1
    }
    $2 != "superseded" && !($3 in hit) { print $1 "\t" $3 }
  ' "$TMP/graph" "$TMP/scope"
}

if [ -n "$(unreached)" ]; then
  requires_entries > "$TMP/requires" || no_verdict
  awk -F'\t' '$1 == "link" && !seen[$2]++ { print $2 }' "$TMP/requires" \
    | while IFS= read -r file; do
        sdd_links "$file" | awk -F'\t' -v file="$file" "$LINKED"'
          FILENAME == ARGV[1] { if ($1 == "link" && $2 == file) text = text "\n" $3; next }
          $5 != "" && linked(text, $3) { print file "\t" $5 }
        ' "$TMP/requires" -
      done > "$TMP/edges"
  {
    ids "$TMP/edges"
    awk -F'\t' '
      NR == FNR { id[$1] = $3; next }
      $1 == "bare" { gsub(/\./, "::", $3); print id[$2] "\t" $3 }
    ' "$TMP/index" "$TMP/requires"
  } >> "$TMP/graph"
fi

while IFS=$'\t' read -r file id; do
  sdd_finding "warning" "action-reachable" "$file" \
    "action-unreachable: nothing calls $id — no bundle lists it, no screen, shell, store, process or guard uses it, and no reachable action requires it. If something runs it, declare that: bind it in its screen, list a command in a \`cli\` bundle, or give queued, scheduled or start-up work a process that requires it. Delete the action only if nothing runs it"
  sdd_count_warning
done < <(unreached)

sdd_exit_with_counters
