#!/usr/bin/env bash
# .inspire/bin/cases-match-criteria.sh
#
# Rule: the test cases of a feature agree with its acceptance criteria.
#
# A criterion says what must hold. It does not say with which data, or which exact
# result. A feature can carry a file of test cases beside it that does:
#
#   _features/SHR-05.feature.md
#   _features/SHR-05.cases.md
#
# The cases file has a header and two sections:
#
#   ---
#   feature: SHR-05
#   status: reviewed            # draft | reviewed
#   reviewed: "2026-12-17"      # the date a person reviewed the cases
#   ac_sha256: "6ca2…"          # the hash of the criteria at that review
#   ---
#   ## Actors and data          who takes part, and the data each case starts from
#   ## Cases                    one table: | AC | Case | Data | Expected | Level |
#
# A row of the table is one case. Its `AC` cell names one criterion (`AC-3`), its
# `Case` cell starts with the case id (`C7 — Remove opens the confirmation`), and its
# `Level` cell is one of the levels. The columns are found by their names in the header
# row, so their order is free and a project can add columns.
#
# The heading `## Cases` and the three headers `AC`, `Case` and `Level` are read as
# written, in every output language: the Factory reads the same file by the same
# names. A project in another language writes its label after the name, `## Cases:
# Casos`, and translates the other headers (`Datos`, `Esperado`).
#
# An HTML comment that starts a line is not part of the file for this gate: a row
# inside it is not a case, and a criterion inside it asks for none. `<!--` after other
# text on its line is text, and so is a comment that nothing closes. A no-break space
# reads as a space.
#
# What this gate checks, per feature that has a cases file:
#
#   criterion-without-case   a criterion with an id has no row
#   unknown-criterion        a row names a criterion the feature does not have
#   bad-level                a row has a level outside SDD_CASE_LEVELS
#   repeated-case-id         two rows carry the same case id
#   no-case-id               a row has no `C<n>` at the start of its Case cell
#   stale                    `ac_sha256` is not the hash of the criteria of today:
#                            a criterion changed after the review and nobody reviewed
#                            the cases again
#
#   cases-without-feature    a `{use-case}.cases.md` sits beside no
#                            `{use-case}.feature.md`: the feature was renamed or
#                            deleted and its cases stayed
#
# and the header it needs for that: `feature:` names the feature the file sits
# beside, `status:` is `draft` or `reviewed`, and a `reviewed` file has `ac_sha256`.
#
# A draft is named too. Its faults are warnings and it needs no hash, so a draft
# with no fault gives no finding of its own: the run says in one `info` note which
# features have cases that are still a draft.
#
# A feature without a cases file is valid: cases are opt-in per feature. The run
# says it once, in one `info` note that counts those features and names them, and
# not once per feature, so a project that has no cases yet does not get a warning
# on each feature at every review.
#
# The hash. `--hash <feature.md>` prints it. It is the SHA-256 of the whole
# `Acceptance criteria` section: every line of it, a paragraph after an empty line, a
# continuation without indent and a bullet without a checkbox included. Two things are
# left out. The checkbox, so marking a criterion done does not change the hash. The
# line breaks and the runs of spaces, which read as one space, so wrapping a criterion
# again does not change it either. An HTML comment that starts a line is left out too. Any other change
# to the section changes the hash. The bytes are read in the C locale and a no-break
# space reads as a space, so the hash is the same on every machine.
#
# Severity follows the cases file's own `status:`, as the lifecycle-progressive rules
# follow `lifecycle:`:
#
#   draft     → warning  (nobody has reviewed it; a draft must not block)
#   reviewed  → error    (a person signed these cases off against these criteria)
#
# A draft without its Cases table is a warning as well.
#
# A header that cannot be read (`status:` outside the two values, a `feature:` that
# names another feature) is an error at any status: without it nothing else here can
# be trusted.
#
# Reads the KB only. It never reads tests: that a test exists per case is the
# Factory's check, not this one.
#
# Config (env, all optional): SDD_SPEC_ROOT · SDD_CASE_LEVELS (default "api browser").
#
# Scope. A directory checks every feature under it. A feature file checks that
# feature. A cases file checks the feature it sits beside, so a skill that writes
# `SHR-05.cases.md` reviews that one file and gets these rules. The note that counts
# the features without cases is for a directory: one feature file without cases gives
# no finding, so a commit of that feature says nothing about cases.
#
# Usage:
#   .inspire/bin/cases-match-criteria.sh                       # every feature
#   .inspire/bin/cases-match-criteria.sh inspire_kb/01_spec/_modules/sharing
#   .inspire/bin/cases-match-criteria.sh path/to/SHR-05.cases.md
#   .inspire/bin/cases-match-criteria.sh --hash path/to/SHR-05.feature.md

set -uo pipefail

# Every byte reads the same on every machine: in a UTF-8 locale some awks take a
# no-break space for a space and some do not, and the hash would differ between them.
export LC_ALL=C

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

RULE="cases-match-criteria"
SDD_CASE_LEVELS="${SDD_CASE_LEVELS:-api browser}"

_sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum | cut -d' ' -f1
  else
    shasum -a 256 | cut -d' ' -f1
  fi
}

NBSP="$(printf '\302\240')"
WORK="$(mktemp -d -t cases-match.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

# without_comments <file> — the file as this gate reads it: its HTML comments
# blanked out, line structure kept, and each no-break space read as a space.
#
# A comment is one that starts a line (up to three spaces before `<!--`) and runs to
# the `-->` that closes it, on that line or a later one, as a Markdown reader takes
# an HTML block. What follows `-->` on its line stays. `<!-->` and `<!--->` are whole
# comments. `<!--` after other text on its line is text: a criterion or a cell can
# quote it. A comment that nothing closes is text too, so it never hides the lines
# after it. A fenced block passes through as it is.
#
# The no-break space: in the C locale it is two bytes that `[[:space:]]` does not
# take, and a criterion or a row written with one would stop counting without a word.
without_comments() {
  awk -v nbsp="$NBSP" '
      { l = $0; gsub(nbsp, " ", l); line[NR] = l }
      END {
        i = 1
        while (i <= NR) {
          l = line[i]
          if (sdd_fence(l) || sdd_in_fence()) { print l; i++; continue }
          if (l ~ /^ ? ? ?<!--/) {
            rest = l; sub(/^ ? ? ?<!--/, "", rest)
            last = 0; tail = ""
            if (substr(rest, 1, 1) == ">") { last = i; tail = substr(rest, 2) }
            else if (substr(rest, 1, 2) == "->") { last = i; tail = substr(rest, 3) }
            else if ((p = index(rest, "-->")) > 0) { last = i; tail = substr(rest, p + 3) }
            else for (j = i + 1; j <= NR; j++) {
              if ((p = index(line[j], "-->")) > 0) { last = j; tail = substr(line[j], p + 3); break }
            }
            if (last) {
              for (j = i; j < last; j++) print ""
              sub(/^[ \t]+/, "", tail)
              print tail
              i = last + 1
              continue
            }
          }
          print l; i++
        }
      }
    '"${SDD_AWK_FENCE_FUNCS}" "$1"
}

# section_of <file> <section> — the section without its HTML comments. The comments
# go first: a template comment names the sections, and it is not one of them.
section_of() {
  without_comments "$1" > "$WORK/plain.md"
  sdd_body_section "$WORK/plain.md" "$2"
}

# criteria_text <feature.md> — the whole `Acceptance criteria` section as one line:
# the checkbox of a bullet removed, line breaks and runs of spaces read as one space.
# This is the text the hash is taken from.
criteria_text() {
  section_of "$1" "Acceptance criteria" | awk '
    {
      line = $0
      sub(/^[ \t]*-[ \t]+\[[ xX]\][ \t]*/, "- ", line)
      text = text " " line
    }
    END {
      gsub(/[ \t\r\v\f]+/, " ", text)
      sub(/^ /, "", text); sub(/ $/, "", text)
      print text
    }
  '
}

# criteria_ids <feature.md> — the ids of the criteria, one per line, in the order of
# the file. A criterion is a checkbox bullet, as criteria-have-tests.sh reads it.
criteria_ids() {
  section_of "$1" "Acceptance criteria" \
    | sed -nE 's/^-[[:space:]]+\[[ xX]\][[:space:]]*(AC-[0-9]+)(:.*|[[:space:]].*)?$/\1/p'
}

criteria_hash() {
  criteria_text "$1" | _sha256
}

if [ "${1:-}" = "--hash" ]; then
  if [ -z "${2:-}" ] || [ ! -f "$2" ]; then
    echo "usage: cases-match-criteria.sh --hash <feature.md>" >&2
    exit 2
  fi
  sdd_require_tools || exit 127
  criteria_hash "$2"
  exit 0
fi

sdd_require_tools || exit 127
sdd_init_counters

SCOPE="${1:-$SDD_SPEC_ROOT}"

if [ ! -e "$SCOPE" ]; then
  sdd_finding "warning" "$RULE" "$SCOPE" \
    "scope does not exist — no test case can be checked"
  sdd_count_warning
  sdd_exit_with_counters
  exit $?
fi

TAB="$(printf '\t')"
CRITERIA_IDS="$WORK/criteria-ids"
CASE_ROWS="$WORK/case-rows"

_report() {  # _report <severity> <target> <message>
  sdd_finding "$1" "$RULE" "$2" "$3"
  sdd_count_by_severity "$1"
}

check_feature() {
  local feature="$1"
  local fid cases cname
  fid="$(sdd_artifact_id "$feature")"
  cases="${feature%.feature.md}.cases.md"
  cname="${cases##*/}"

  FEATURES_SEEN=$((FEATURES_SEEN + 1))
  if [ ! -f "$cases" ]; then
    WITHOUT_CASES="${WITHOUT_CASES:+$WITHOUT_CASES, }\`$fid\`"
    WITHOUT_COUNT=$((WITHOUT_COUNT + 1))
    return 0
  fi

  # ── The header ────────────────────────────────────────────────────────────
  local named status saved severity
  named="$(sdd_fm_value "$cases" '.feature')"
  status="$(sdd_fm_value "$cases" '.status')"
  saved="$(sdd_fm_value "$cases" '.ac_sha256')"

  if [ "$named" != "$fid" ]; then
    _report "error" "$cases" \
      "\`feature:\` is \`${named:-missing}\`, and the file sits beside \`$fid\` — a cases file names the feature it belongs to, so set \`feature: $fid\`"
  fi

  case "$status" in
    reviewed) severity="error" ;;
    draft)
      severity="warning"
      DRAFT_CASES="${DRAFT_CASES:+$DRAFT_CASES, }\`$fid\`"
      DRAFT_COUNT=$((DRAFT_COUNT + 1))
      ;;
    *)
      _report "error" "$cases" \
        "\`status:\` is \`${status:-missing}\` — it is \`draft\` until a person reviews the cases, then \`reviewed\`"
      severity="warning"
      ;;
  esac

  # ── The hash ──────────────────────────────────────────────────────────────
  local current
  current="$(criteria_hash "$feature")"
  if [ -z "$saved" ]; then
    if [ "$status" = "reviewed" ]; then
      _report "error" "$cases" \
        "the cases of \`$fid\` are \`reviewed\` and carry no \`ac_sha256\`, so nothing tells whether the criteria changed since — set \`ac_sha256: \"$current\"\` if the review was against the criteria of today"
    fi
  elif [ "$saved" != "$current" ]; then
    _report "$severity" "$cases" \
      "the acceptance criteria of \`$fid\` changed after its test cases were reviewed (saved \`$(printf '%.12s' "$saved")…\`, today \`$(printf '%.12s' "$current")…\`) — a person reviews the cases against the criteria of today, and only then sets \`ac_sha256: \"$current\"\`"
  fi

  # ── The table ─────────────────────────────────────────────────────────────
  criteria_ids "$feature" > "$CRITERIA_IDS"
  section_of "$cases" "Cases" > "$CASE_ROWS"

  local kind message
  while IFS="$TAB" read -r kind message; do
    [ -z "$kind" ] && continue
    case "$kind" in
      E) _report "error" "$cases" "$message" ;;
      S) _report "$severity" "$cases" "$message" ;;
    esac
  done < <(awk -v fid="$fid" -v cname="$cname" -v levels="$SDD_CASE_LEVELS" '
    function trim(s) { sub(/^[[:space:]]+/, "", s); sub(/[[:space:]]+$/, "", s); return s }
    function say(kind, msg) { printf "%s\t%s\n", kind, msg }
    BEGIN {
      n = split(levels, L, " ")
      for (i = 1; i <= n; i++) { ok_level[L[i]] = 1; level_list = level_list (i > 1 ? ", " : "") "`" L[i] "`" }
      col_ac = col_case = col_level = 0
    }
    FILENAME == ARGV[1] { if ($0 != "") { known[$0] = 1; order[++ncrit] = $0 } next }
    !/^[[:space:]]*\|/ { next }
    {
      line = $0
      gsub(/\\\|/, "\001", line)                 # an escaped pipe stays in its cell
      line = trim(line)
      sub(/^\|/, "", line); sub(/\|$/, "", line)
      m = split(line, cell, "|")
      for (i = 1; i <= m; i++) { cell[i] = trim(cell[i]); gsub(/\001/, "|", cell[i]) }

      if (!header_seen) {                        # the header row names the columns
        header_seen = 1
        for (i = 1; i <= m; i++) {
          name = tolower(cell[i])
          if (name == "ac") col_ac = i
          else if (name == "case") col_case = i
          else if (name == "level") col_level = i
        }
        next
      }
      separator = 1                              # | --- | :---: | under the header
      for (i = 1; i <= m; i++) if (cell[i] !~ /^:?-+:?$/) separator = 0
      if (separator) next
      if (!col_ac || !col_case || !col_level) next

      rows++
      ac = cell[col_ac]; label = cell[col_case]; level = cell[col_level]
      id = label; sub(/[^A-Za-z0-9].*$/, "", id)
      if (id !~ /^C[0-9]+$/) {
        say("S", "row " rows " of the Cases table has no case id — start its Case cell with `C<n>`, a number no other case of the file has; a test and a validator name the case by it")
        name = "row " rows
      } else {
        name = "case `" id "`"
        if (id in seen) say("S", "case id `" id "` appears twice in " cname " — a case id names one case; give the second row the next free number")
        seen[id] = 1
      }
      if (ac !~ /^AC-[0-9]+$/) {
        say("S", name " names no criterion — its AC cell is `" ac "`, and it must be one id of the feature, `AC-<n>`")
      } else if (!(ac in known)) {
        say("S", name " names `" fid "/" ac "`, which the feature does not have — point it at the criterion it checks, or remove it if that criterion is gone")
      } else {
        covered[ac] = 1
      }
      if (!(level in ok_level)) {
        say("S", name " has level `" level "` — the levels are " level_list)
      }
    }
    END {
      if (!header_seen || !col_ac || !col_case || !col_level) {
        say("S", "`## Cases` of " cname " has no table with the columns `AC`, `Case` and `Level` — the cases are the rows of that table, and the heading `## Cases` and these three headers are written as they are here in every output language (a label goes after the name: `## Cases: Casos`)")
        exit
      }
      for (i = 1; i <= ncrit; i++) {
        if (!(order[i] in covered)) {
          say("S", "criterion `" fid "/" order[i] "` has no test case — add a row for it to the Cases table of " cname ", with the data it starts from and the result it expects")
        }
      }
    }
  ' "$CRITERIA_IDS" "$CASE_ROWS")
}

FEATURES_SEEN=0
WITHOUT_COUNT=0
WITHOUT_CASES=""
DRAFT_COUNT=0
DRAFT_CASES=""

# A cases file as the scope stands for the feature it sits beside. When that
# feature is gone, the file stays the scope and the loop below reports it.
ORPHAN_SCOPE="$SCOPE"
case "$SCOPE" in
  *.cases.md)
    if [ -f "${SCOPE%.cases.md}.feature.md" ]; then
      SCOPE="${SCOPE%.cases.md}.feature.md"
      ORPHAN_SCOPE=""
    fi
    ;;
esac

# Cases whose feature is gone.
if [ -n "$ORPHAN_SCOPE" ]; then
  while IFS= read -r cases; do
    [ -z "$cases" ] && continue
    [ -f "${cases%.cases.md}.feature.md" ] && continue
    orphan="${cases##*/}"
    _report "error" "$cases" \
      "\`$orphan\` sits beside no \`${orphan%.cases.md}.feature.md\` — a cases file belongs to the feature it sits beside; rename it with its feature, or delete it if the feature is gone"
  done < <(sdd_find_typed "$ORPHAN_SCOPE" cases)
fi

while IFS= read -r feature; do
  [ -z "$feature" ] && continue
  check_feature "$feature"
done < <(sdd_find_features "$SCOPE" | LC_ALL=C sort)

# A draft never fails the run, so the run names the drafts: cases that nobody
# reviewed must not look reviewed because they gave no finding.
if [ "$DRAFT_COUNT" -gt 0 ]; then
  sdd_finding "info" "$RULE" "$SCOPE" \
    "test cases still a draft: $DRAFT_COUNT ($DRAFT_CASES) — nobody has reviewed them yet; a person reviews a draft before its cases count (\`/inspire-feature cases\`)"
fi

# One note for the run, not one finding per feature (see the header). A run on one
# feature file gives none: cases are opt-in, and a commit of a feature without them
# has nothing to hear about cases.
if [ "$WITHOUT_COUNT" -gt 0 ] && [ -d "$SCOPE" ]; then
  sdd_finding "info" "$RULE" "$SCOPE" \
    "features without test cases: $WITHOUT_COUNT of $FEATURES_SEEN ($WITHOUT_CASES) — each agent that checks their criteria decides with which data; a cases file beside a feature (\`{feature}.cases.md\`) fixes that data once, reviewed by a person"
fi

sdd_exit_with_counters
