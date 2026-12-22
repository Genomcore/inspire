#!/usr/bin/env bash
# .inspire/bin/sections-present.sh
#
# Rule: every KB artifact whose format spec declares a body shape must carry
# that shape — the mandatory sections present, and (where the section is
# operator-authored) non-empty. A header alone is insufficient.
#
# Every layer below is checked against the format spec that owns it:
#
#   Action descriptor — `*.action.md` (severity: error)
#     ## Purpose · ## Inputs · ## Outputs · ## Entities · ## Preconditions ·
#     ## Behavior · ## Postconditions · ## Errors
#     in that fixed order (inspire-domain/references/format-action.md).
#
#     Six of those eight are checked for PRESENCE here, at flat error severity.
#     `## Preconditions` and `## Postconditions`, and the order of all eight
#     (`OS-A3`, `OS-A4`, `OS-A10`), are the deriver's: `derive-refusals.sh`
#     reports them.
#
#   Entity document — `*.entity.md` (severity: error)
#     ## Purpose · ## Rationale · ## Invariants · ## Fields · ## Touched by
#     in that fixed order (inspire-domain/references/format-entity.md).
#
#   Use-case file — `*.feature.md` (severity: warning)
#     ## Actor · ## Preconditions · ## Main flow · ## Alternative flows ·
#     ## Error flows · ## Postconditions · ## Acceptance criteria, plus the
#     AC-id shape inside the last of those.
#
#   ADR — `*.adr.md` (and its `*.adr.rationale.md`) (severity: warning)
#     A decision `adr-{slug}.md` links its rationale with a
#     `**Rationale:** [adr-{slug}.rationale]({slug}.adr.rationale.md)` line and holds ## Decision, and
#     nothing of the rationale. Its `adr-{slug}.rationale.md` holds ## Context ·
#     ## Consequences · ## Alternatives considered · ## Related ADRs, plus
#     `### Breaking changes` under ## Consequences, and no ## Decision. Either
#     file without the other is a finding. A file in the single-file shape
#     (no `**Rationale:**` line, no rationale beside it) is still checked for
#     all five sections, and is reported as waiting for `/inspire-adr migrate`.
#
#   Screen — `*.screen.md` (severity: lifecycle-progressive)
#     an H1 title, the `**Features:**` header line, a non-empty ## Purpose and
#     a non-empty ## Bindings. `**Pattern:**`, `**Components:**`,
#     `## Module-specific deviations`, `## Current prototype` and `## Notes` are
#     optional and presence-free: never flagged either way. A lingering
#     ## Instantiation is reported as a retired section — its declarations
#     belong in keyed ## Bindings rows.
#
#   Layout — `*.layout.md` (severity: warning, or error for a likely typo)
#     A header line is a `**Label:**` line between the H1 and the first `##`,
#     outside HTML comments and fences. The labels a layout takes are the
#     `layout` rows of `header-lines.tsv` beside this script; any other label is
#     read by nothing, and is a warning. A label within two edits of one the
#     format takes, case aside (`**Component:**`, `**Patern:**`), is an error
#     when the header lacks that one: a misspelling, and the line it meant to be
#     is not there. Beside it (`**Date:**` under `**State:**`), only a warning. Lines
#     inside sections, such as LAY5's variant bullets, are not header lines.
#
# Features and ADRs carry no `lifecycle:` field, so nothing there can
# ramp: their findings are warnings at every moment of their life. The domain
# layer's order check and every screen finding ramp with the checked object's own
# lifecycle — and a screen carrying no frontmatter at all reads as draft, so no
# file written before the identity block existed starts blocking a commit.
#
# A section is "present" when an H2 header with its id exists in the body —
# `## ENT4: Campos`, or the legacy bare name `## Fields`, the label after the id
# being free text in the project's language (sdd_heading_name in _lib.sh) — not
# inside frontmatter, not inside a fenced code block (a template quoted in a
# fence documents a section, it does not declare one), and, for the
# three non-domain layers, not inside an HTML comment (their templates carry
# guidance comments that name the very sections this rule looks for).
# A section is "non-empty" when at least one line of body content (other than
# whitespace and section-only structural noise) appears under it.
#
# Two sections are deliberately presence-only rather than non-empty:
#
#   `## Touched by` (entity) is auto-populated by consolidation and is
#   legitimately empty on an entity no action touches yet. Requiring content
#   would report as a blocking error the same fact `field-coverage` reports as
#   a lifecycle-progressive warning.
#
#   `## Errors` (action) stays non-empty, because an action with no error cases
#   documents that explicitly — `- \`none\`` is a valid one-line body.
#
# Section ORDER is checked in the domain layer only, as a subsequence match: an
# unknown or optional H2 anywhere in the file skips cleanly, and only the known
# sections appearing in a different relative order than the format spec fixes
# is a violation.
#
# Scope: the rule receives one `$1` and checks `$1 ∩ 01_spec`, each type by its extension — see
# `bin/README.md` §Scope. Absent `$1`, it scans the whole spec root.
#
# Usage:
#   .inspire/bin/sections-present.sh                              # every layer
#   .inspire/bin/sections-present.sh inspire_kb                   # every layer
#   .inspire/bin/sections-present.sh inspire_kb/01_spec/_modules/auth/_domain   # one domain
#   .inspire/bin/sections-present.sh inspire_kb/01_spec/_modules/auth/_features # its features

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_init_counters

SCOPE="${1:-}"

ACTION_SECTIONS=("Purpose" "Inputs" "Outputs" "Entities" "Preconditions" \
                 "Behavior" "Postconditions" "Errors")
# The subset whose ABSENCE is a flat error at every lifecycle — see the header.
# Defined as a second array rather than an index range so that reordering the
# canonical list above cannot silently move which sections are mandatory.
ACTION_CORE_SECTIONS=("Purpose" "Inputs" "Outputs" "Entities" "Behavior" "Errors")
ENTITY_SECTIONS=("Purpose" "Rationale" "Invariants" "Fields" "Touched by")
FEATURE_SECTIONS=("Actor" "Preconditions" "Main flow" "Alternative flows" \
                  "Error flows" "Postconditions" "Acceptance criteria")
ADR_SECTIONS=("Context" "Decision" "Consequences" "Alternatives considered" \
              "Related ADRs")
ADR_DECISION_SECTIONS=("Decision")
ADR_RATIONALE_SECTIONS=("Context" "Consequences" "Alternatives considered" \
                        "Related ADRs")
SCREEN_SECTIONS=("Purpose" "Bindings")
# The header lines a layout takes: the `layout` rows of the file beside this one,
# its only home, so adding a line to the format changes no code here.
LAYOUT_HEADER_LINES="$(awk -F '\t' '$1 == "layout" { print $2 }' "$SCRIPT_DIR/header-lines.tsv")"

# The canonical orders are the section arrays themselves: the format specs
# state one list, in order, and a second copy here could only drift from it.

# Each layer's slice of the scope is resolved by `sdd_scope_intersect` in
# _lib.sh — the same helper the domain finders use, so this rule and the ten
# domain-shaped ones cannot drift on what a scope means. See the dispatch at
# the foot of this file.

# ─────────────────────────────────────────────────────────────────────────────
# Readers
# ─────────────────────────────────────────────────────────────────────────────

# Print 1 if the section body has at least one non-blank, non-header content
# line; print 0 otherwise. Pipes the body to a small awk that strips
# whitespace-only lines and HTML comments.
section_has_content() {
  local file="$1" header="$2"
  sdd_body_section "$file" "$header" \
    | awk '
        # Strip whitespace.
        { gsub(/^[[:space:]]+|[[:space:]]+$/, "") }
        # Skip blank lines.
        /^$/ { next }
        # Skip HTML comments-only lines.
        /^<!--.*-->$/ { next }
        { found = 1; exit }
        END { if (found) print 1; else print 0 }
      '
}

# strip_html_comments <file>
#   Prints the file with every HTML comment blanked out, line structure
#   preserved (a line that was entirely comment becomes an empty line, never a
#   deleted one, so nothing above and below it merges). Multi-line comments are
#   tracked across lines. Fenced blocks pass through verbatim: a comment quoted
#   inside a fence is sample text, and the section readers already ignore
#   fenced content on their own.
#
#   This exists because the feature / ADR / screen templates carry guidance
#   comments that name the very sections the checks below look for — the screen
#   template's header comment is the single source of its required/optional
#   split, and a naive reader would see those names as declarations.
strip_html_comments() {
  awk '
      !incomment && sdd_fence($0) { print; next }
      !incomment && sdd_in_fence() { print; next }
      {
        out = ""; rest = $0
        while (1) {
          if (incomment) {
            p = index(rest, "-->")
            if (p == 0) { break }
            rest = substr(rest, p + 3); incomment = 0
          } else {
            p = index(rest, "<!--")
            if (p == 0) { out = out rest; break }
            out = out substr(rest, 1, p - 1)
            rest = substr(rest, p + 4); incomment = 1
          }
        }
        print out
      }
    '"${SDD_AWK_FENCE_FUNCS}" "$1"
}

# h2_stream <file>
#   The file's H2 header keys, in document order, read exactly the way
#   sdd_has_section reads them (outside frontmatter, outside fences). H3s are
#   not H2s, so per-field `### {field}` sub-sections never enter the stream.
h2_stream() {
  awk \
    "${SDD_AWK_FM_READER}${SDD_AWK_FENCE_SKIP}"'
      /^## / { print sdd_heading_name($0, "## ") }
    '"${SDD_AWK_FENCE_FUNCS}${SDD_AWK_HEADING_FUNCS}" "$1"
}

# has_line_prefix <file> <prefix>
#   Exit 0 if some body line starts with the literal prefix, read outside
#   frontmatter and outside fences. Used for the screen header lines, which are
#   bold-run markers rather than headers.
has_line_prefix() {
  local file="$1" prefix="$2"
  awk -v pfx="$prefix" \
    "${SDD_AWK_FM_READER}${SDD_AWK_FENCE_SKIP}"'
      index($0, pfx) == 1 { found = 1; exit }
      END { exit !found }
    '"${SDD_AWK_FENCE_FUNCS}" "$file"
}

# ─────────────────────────────────────────────────────────────────────────────
# Checks
# ─────────────────────────────────────────────────────────────────────────────

# sections_report <read_file> <target> <kind> <severity> <presence_only> <section...>
#   The presence + non-empty pass, shared by all four layers. <read_file> is
#   what is parsed and <target> is what the finding names: they differ for the
#   layers read through a comment-stripped copy. <presence_only> is one section
#   name exempted from the non-empty half (empty string for none).
sections_report() {
  local file="$1" target="$2" kind="$3" sev="$4" presence_only="$5"
  shift 5
  local missing="" empty="" section
  for section in "$@"; do
    if ! sdd_has_section "$file" "$section"; then
      missing="${missing:+$missing,}$section"
      continue
    fi
    if [ -n "$presence_only" ] && [ "$section" = "$presence_only" ]; then
      continue
    fi
    if [ "$(section_has_content "$file" "$section")" != "1" ]; then
      empty="${empty:+$empty,}$section"
    fi
  done

  if [ -n "$missing" ]; then
    sdd_finding "$sev" "sections-present" "$target" \
      "$kind missing required section(s): $missing"
    sdd_count_by_severity "$sev"
  fi
  if [ -n "$empty" ]; then
    sdd_finding "$sev" "sections-present" "$target" \
      "$kind has empty section(s) (header present but no body content): $empty"
    sdd_count_by_severity "$sev"
  fi
}

check_foreign_ids() {
  local file="$1" target="$2" kind="$3" fmt="$4" found
  found="$(awk -v fmt="$fmt" \
    "${SDD_AWK_FM_READER}${SDD_AWK_FENCE_SKIP}"'
      BEGIN {
        n = split(ENVIRON["SDD_SECTION_IDS"], rows, "\n")
        for (i = 1; i <= n; i++) { split(rows[i], f, "\t"); fmt_of[f[2]] = f[1] }
      }
      /^###? / {
        k = sdd_heading_key($0, ($0 ~ /^### /) ? "### " : "## ")
        if ((k in fmt_of) && fmt_of[k] != fmt && !(k in seen)) {
          seen[k] = 1
          out = out (out == "" ? "" : ",") k
        }
      }
      END { print out }
    '"${SDD_AWK_FENCE_FUNCS}${SDD_AWK_HEADING_FUNCS}" "$file")"
  [ -z "$found" ] && return 0
  sdd_finding "warning" "sections-present" "$target" \
    "$kind carries section id(s) of another format: $found"
  sdd_count_warning
}

# join_list <item...> — ", "-joined, for the order message.
join_list() {
  local out="" item
  for item in "$@"; do out="${out:+$out, }$item"; done
  printf '%s\n' "$out"
}

# check_order <file> <kind> <class-id|-> <canonical section...>
#   Subsequence match over the H2 stream: the file's KNOWN sections must appear
#   in the canonical relative order. Unknown or optional H2s are skipped, so a
#   file that adds a section is not penalised for it. The comparison is
#   non-decreasing rather than strictly increasing, so a section repeated
#   ADJACENTLY passes; a section repeated later in the file reads as a jump
#   backwards and does trip the check, which is the honest reading — by then
#   the H2 stream genuinely is out of canonical order.
#   Lifecycle-progressive: what a draft may still be reshaping, an accepted or
#   stable object has fixed.
#   <class-id> is the old-shape class the finding is catalogued under in
#   `_references/keyed-heads.md`, prefixed to the message so a golden fixture,
#   a finding and the catalogue all name the same thing. `-` for the kinds that
#   predate that catalogue and are therefore in no class.
check_order() {
  local file="$1" kind="$2" class="$3"
  shift 3
  local canon=("$@")
  local prefix=""
  [ "$class" != "-" ] && prefix="$class: "
  local idx_list="" name_list="" h i idx section

  while IFS= read -r h; do
    [ -z "$h" ] && continue
    idx=-1
    i=0
    for section in "${canon[@]}"; do
      if [ "$section" = "$h" ]; then idx=$i; break; fi
      i=$((i + 1))
    done
    [ "$idx" -lt 0 ] && continue
    idx_list="$idx_list $idx"
    name_list="${name_list:+$name_list, }$h"
  done < <(h2_stream "$file")

  local prev=-1 v
  for v in $idx_list; do
    if [ "$v" -lt "$prev" ]; then
      # The lifecycle is read only here, on the violation path: the common case
      # is an ordered file, and that case should not pay for a yq call.
      local sev
      sev="$(sdd_progressive_severity "$(sdd_fm_value "$file" '.lifecycle')")"
      sdd_finding "$sev" "sections-present" "$file" \
        "$prefix$kind section order: known sections appear out of canonical order (expected: $(join_list "${canon[@]}"); found: $name_list)"
      sdd_count_by_severity "$sev"
      return 0
    fi
    prev="$v"
  done
}

check_action() {
  local file="$1"
  sections_report "$file" "$file" "action descriptor" "error" "" \
    "${ACTION_CORE_SECTIONS[@]}"
  check_foreign_ids "$file" "$file" "action descriptor" action
}

check_entity() {
  local file="$1"
  # `## Touched by` is presence-only: see the header comment.
  sections_report "$file" "$file" "entity document" "error" "Touched by" \
    "${ENTITY_SECTIONS[@]}"
  check_order "$file" "entity document" "-" "${ENTITY_SECTIONS[@]}"
  check_foreign_ids "$file" "$file" "entity document" entity
}

# check_acceptance_criteria <read_file> <target>
#   Two checks inside `## Acceptance criteria`, both warnings:
#     - format:    every top-level `- ` bullet in the section is a criterion
#                  line of the form `- [ ] AC-N: …`. The anchor is the line
#                  start, so an indented sub-bullet elaborating a criterion is
#                  not itself one, and a wrapped continuation line is not
#                  either. The checkbox state is free — a ticked criterion is a
#                  criterion.
#     - duplicate: no AC number appears on two criterion lines in one file.
#   There is deliberately NO contiguity check: ids are stable, never renumbered
#   and never reused, so gaps are the id contract working, not a defect.
check_acceptance_criteria() {
  local file="$1" target="$2"
  sdd_has_section "$file" "Acceptance criteria" || return 0

  local ac_re='^- \[[ xX]\] AC-([0-9]+):'
  local seen=" " dups=" " line num

  while IFS= read -r line; do
    case "$line" in
      "- "*) ;;
      *) continue ;;
    esac
    if [[ "$line" =~ $ac_re ]]; then
      num="${BASH_REMATCH[1]}"
      case "$seen" in
        *" $num "*)
          case "$dups" in
            *" $num "*) ;;
            *) dups="$dups$num " ;;
          esac
          ;;
        *) seen="$seen$num " ;;
      esac
    else
      sdd_finding "warning" "sections-present" "$target" \
        "OS-F5: AC-id format: acceptance criterion is not of the form '- [ ] AC-N: ...': $line"
      sdd_count_warning
    fi
  done < <(sdd_body_prose "$file" "Acceptance criteria")

  if [ "$dups" != " " ]; then
    local msg="" d
    for d in $dups; do msg="${msg:+$msg,}AC-$d"; done
    sdd_finding "warning" "sections-present" "$target" \
      "AC-id duplicate: criterion id(s) used more than once in this file: $msg"
    sdd_count_warning
  fi
}

# One scratch file for the whole run, created on first use and removed by the
# EXIT trap — an interrupted run leaves nothing behind, which a per-file
# `mktemp` + `rm` could not promise.
SP_TMP=""
sp_cleanup() {
  local rc=$?
  [ -n "$SP_TMP" ] && rm -f "$SP_TMP"
  return $rc
}
trap sp_cleanup EXIT

# sp_strip_to_tmp <file> — writes the comment-stripped copy to $SP_TMP.
# Sets a global rather than printing a path: a command substitution would run
# the mktemp in a subshell, stranding the file the trap is meant to remove.
sp_strip_to_tmp() {
  if [ -z "$SP_TMP" ]; then
    SP_TMP="$(mktemp -t sdd-sections.XXXXXX)" || return 1
  fi
  strip_html_comments "$1" > "$SP_TMP"
}

check_feature() {
  local file="$1"
  sp_strip_to_tmp "$file" || return 0
  local tmp="$SP_TMP"
  sections_report "$tmp" "$file" "use-case file" "warning" "" \
    "${FEATURE_SECTIONS[@]}"
  check_acceptance_criteria "$tmp" "$file"
  check_foreign_ids "$tmp" "$file" "use-case file" feature
}

check_breaking_changes() {
  local tmp="$1" file="$2"
  # `### Breaking changes` is presence-only — an ADR that breaks nothing still
  # says so — but it must sit under `## Consequences`: a heading that drifted
  # to another parent answers a different question. Reported only when
  # `## Consequences` itself is there, since its absence is already a finding.
  if sdd_has_section "$tmp" "Consequences"; then
    if ! sdd_has_section "$tmp" "Breaking changes" 3; then
      sdd_finding "warning" "sections-present" "$file" \
        "ADR missing required subsection: '### Breaking changes' under '## Consequences'"
      sdd_count_warning
    elif ! sdd_has_subsection "$tmp" "Consequences" "Breaking changes"; then
      sdd_finding "warning" "sections-present" "$file" \
        "ADR subsection '### Breaking changes' is present but not under '## Consequences'"
      sdd_count_warning
    fi
  fi
}

report_misplaced() {
  local tmp="$1" file="$2" prefix="$3" found="" section
  shift 3
  for section in "$@"; do
    sdd_has_section "$tmp" "$section" && found="${found:+$found,}$section"
  done
  [ -z "$found" ] && return 0
  sdd_finding "warning" "sections-present" "$file" "$prefix: $found"
  sdd_count_warning
}

check_adr() {
  local file="$1" rationale="${1%.md}.rationale.md" links_rationale=0
  sp_strip_to_tmp "$file" || return 0
  local tmp="$SP_TMP"
  has_line_prefix "$tmp" "**Rationale:**" && links_rationale=1

  if [ "$links_rationale" = 0 ] && [ ! -f "$rationale" ]; then
    sdd_finding "warning" "sections-present" "$file" \
      "ADR is in the single-file shape — /inspire-adr migrate splits it into a decision and a rationale"
    sdd_count_warning
    sections_report "$tmp" "$file" "ADR" "warning" "" "${ADR_SECTIONS[@]}"
    check_breaking_changes "$tmp" "$file"
    check_foreign_ids "$tmp" "$file" "ADR" adr
    return 0
  fi

  if [ ! -f "$rationale" ]; then
    sdd_finding "warning" "sections-present" "$file" \
      "ADR decision names a rationale that does not exist: ${rationale##*/}"
    sdd_count_warning
  elif [ "$links_rationale" = 0 ]; then
    sdd_finding "warning" "sections-present" "$file" \
      "ADR decision does not link its rationale: add '**Rationale:** [adr-$(basename "$rationale" .adr.rationale.md).rationale](${rationale##*/})'"
    sdd_count_warning
  fi
  sections_report "$tmp" "$file" "ADR decision" "warning" "" \
    "${ADR_DECISION_SECTIONS[@]}"
  report_misplaced "$tmp" "$file" \
    "ADR decision carries rationale section(s), which belong in ${rationale##*/}" \
    "${ADR_RATIONALE_SECTIONS[@]}"
  check_foreign_ids "$tmp" "$file" "ADR decision" adr
}

check_adr_rationale() {
  local file="$1" decision="${1%.rationale.md}.md"
  sp_strip_to_tmp "$file" || return 0
  local tmp="$SP_TMP"
  if [ ! -f "$decision" ]; then
    sdd_finding "warning" "sections-present" "$file" \
      "ADR rationale has no decision beside it: ${decision##*/}"
    sdd_count_warning
  fi
  sections_report "$tmp" "$file" "ADR rationale" "warning" "" \
    "${ADR_RATIONALE_SECTIONS[@]}"
  check_breaking_changes "$tmp" "$file"
  report_misplaced "$tmp" "$file" \
    "ADR rationale carries the decision, which belongs in ${decision##*/}" \
    "${ADR_DECISION_SECTIONS[@]}"
  check_foreign_ids "$tmp" "$file" "ADR rationale" adr
}

check_screen() {
  local file="$1" missing="" empty="" sev section
  sp_strip_to_tmp "$file" || return 0
  local tmp="$SP_TMP"

  # Screens carry `lifecycle:`, so their findings ramp with it like a domain
  # object's. A screen with no frontmatter at all — every screen written before
  # the identity block existed — reads as draft and keeps emitting warnings.
  # `## Purpose` is required from 0.9 on, and it ramps with the same lifecycle:
  # no file written before it existed starts blocking a commit.
  sev="$(sdd_progressive_severity "$(sdd_fm_value "$file" '.lifecycle')")"

  has_line_prefix "$tmp" "# "            || missing="${missing:+$missing,}H1 title"
  has_line_prefix "$tmp" "**Features:**" || missing="${missing:+$missing,}**Features:** line"

  # Both required sections in document order, each present AND non-empty. A
  # header with nothing under it is the empty-section finding rather than the
  # missing-part one, so the operator is told which of the two to fix.
  for section in "${SCREEN_SECTIONS[@]}"; do
    if ! sdd_has_section "$tmp" "$section"; then
      missing="${missing:+$missing,}## $section"
      continue
    fi
    if [ "$(section_has_content "$tmp" "$section")" != "1" ]; then
      empty="${empty:+$empty,}$section"
    fi
  done

  if [ -n "$missing" ]; then
    sdd_finding "$sev" "sections-present" "$file" \
      "screen file missing required part(s): $missing"
    sdd_count_by_severity "$sev"
  fi

  if [ -n "$empty" ]; then
    sdd_finding "$sev" "sections-present" "$file" \
      "screen file has empty section(s) (header present but no body content): $empty"
    sdd_count_by_severity "$sev"
  fi

  # `## Instantiation` retired into `## Bindings`: its declarations became keyed
  # rows. Reported as its own type, so the operator is told to MOVE
  # declarations rather than to write a section that is already there.
  if sdd_has_section "$tmp" "Instantiation"; then
    sdd_finding "$sev" "sections-present" "$file" \
      "screen file carries a retired section: ## Instantiation — its declarations move to keyed ## Bindings rows"
    sdd_count_by_severity "$sev"
  fi
  check_foreign_ids "$tmp" "$file" "screen file" screen
}

# layout_header_lines <file>
#   The label of each `**Label:**` line between the H1 and the first `##`, read
#   outside frontmatter and fences, one per line, in document order.
layout_header_lines() {
  awk \
    "${SDD_AWK_FM_READER}${SDD_AWK_FENCE_SKIP}"'
      /^## / { exit }
      /^# / { in_header = 1; next }
      in_header && match($0, /^\*\*[^*]+:\*\*/) { print substr($0, 3, RLENGTH - 5) }
    '"${SDD_AWK_FENCE_FUNCS}" "$1"
}

# edit_distance <a> <b> — Levenshtein distance, case-insensitive.
edit_distance() {
  awk -v a="$1" -v b="$2" 'BEGIN {
    a = tolower(a); b = tolower(b); la = length(a); lb = length(b)
    for (i = 0; i <= la; i++) d[i, 0] = i
    for (j = 0; j <= lb; j++) d[0, j] = j
    for (i = 1; i <= la; i++)
      for (j = 1; j <= lb; j++) {
        c = (substr(a, i, 1) == substr(b, j, 1)) ? 0 : 1
        v = d[i - 1, j] + 1
        if (d[i, j - 1] + 1 < v) v = d[i, j - 1] + 1
        if (d[i - 1, j - 1] + c < v) v = d[i - 1, j - 1] + c
        d[i, j] = v
      }
    print d[la, lb]
  }'
}

# check_layout <file>
#   A header line whose label the format does not define is a warning. It is an
#   error when the label is within two edits of a defined one that the header
#   does not carry: a misspelling, and the line it meant to be is missing. A
#   label near one the header already has (`**Date:**` beside `**State:**`) is a
#   word of its own, and only a warning. Messages name the label, never a line
#   number: INSPIRE Factory compares review errors by their text, and a number
#   would change whenever a line is added above.
check_layout() {
  local file="$1" labels label known close dist taken
  sp_strip_to_tmp "$file" || return 0
  taken="$(printf '%s\n' "$LAYOUT_HEADER_LINES" | awk 'NF { printf "%s%s:", (n++ ? ", " : ""), $0 }')"
  labels="$(layout_header_lines "$SP_TMP")"

  while IFS= read -r label; do
    [ -z "$label" ] && continue
    close=""
    while IFS= read -r known; do
      [ -z "$known" ] && continue
      [ "$known" = "$label" ] && continue 2
      case $'\n'"$labels"$'\n' in *$'\n'"$known"$'\n'*) continue ;; esac
      dist="$(edit_distance "$label" "$known")"
      if [ "$dist" -le 2 ] && [ -z "$close" ]; then close="$known"; fi
    done <<< "$LAYOUT_HEADER_LINES"

    if [ -n "$close" ]; then
      sdd_finding "error" "sections-present" "$file" \
        "layout header line $label: is not one the layout format defines and looks like $close: misspelt, which the layout does not carry: fix the label, or add the missing $close: line (a layout takes $taken)"
      sdd_count_error
    else
      sdd_finding "warning" "sections-present" "$file" \
        "layout header line $label: is not one the layout format defines, and nothing reads it: rewrite it as prose, move it into a section, or delete the line (a layout takes $taken)"
      sdd_count_warning
    fi
  done <<< "$labels"
}

# ─────────────────────────────────────────────────────────────────────────────
# Dispatch — one pass per layer, each over its own slice of the scope
# ─────────────────────────────────────────────────────────────────────────────

DOMAIN_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"
FEATURE_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"
ADR_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"
SCREEN_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"
LAYOUT_SCOPE="$(sdd_scope_intersect "$SCOPE" "$SDD_SPEC_ROOT")"

if [ -n "$DOMAIN_SCOPE" ]; then
  while IFS= read -r action; do
    [ -z "$action" ] && continue
    check_action "$action"
  done < <(sdd_find_actions "$DOMAIN_SCOPE")

  while IFS= read -r entity; do
    [ -z "$entity" ] && continue
    check_entity "$entity"
  done < <(sdd_find_entities "$DOMAIN_SCOPE")
fi

if [ -n "$FEATURE_SCOPE" ]; then
  while IFS= read -r feature; do
    [ -z "$feature" ] && continue
    check_feature "$feature"
  done < <(sdd_find_features "$FEATURE_SCOPE")
fi

if [ -n "$ADR_SCOPE" ]; then
  while IFS= read -r adr; do
    [ -z "$adr" ] && continue
    check_adr "$adr"
  done < <(sdd_find_adrs "$ADR_SCOPE")

  while IFS= read -r rationale; do
    [ -z "$rationale" ] && continue
    check_adr_rationale "$rationale"
  done < <(sdd_find_adr_rationales "$ADR_SCOPE")
fi

if [ -n "$SCREEN_SCOPE" ]; then
  while IFS= read -r screen; do
    [ -z "$screen" ] && continue
    check_screen "$screen"
  done < <(sdd_find_screens "$SCREEN_SCOPE")
fi

if [ -n "$LAYOUT_SCOPE" ]; then
  while IFS= read -r layout; do
    [ -z "$layout" ] && continue
    check_layout "$layout"
  done < <(sdd_find_catalog "$LAYOUT_SCOPE" layouts)
fi

sdd_exit_with_counters
