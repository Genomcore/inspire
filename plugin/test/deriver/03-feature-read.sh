#!/usr/bin/env bash
# deriver.js project feature gives every feature the criterion ids criteria-have-tests.sh
# checks (T6/AC-2): the same `{feature}/AC-n` for each keyed line, in file order, a gap
# kept as a gap, and the rule's `#n` for each line that carries no id. The rule is the
# reference; a case where the two differ is fixed in the read, never in the rule.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
. "$HERE/lib/assert.sh"

BIN="$PLUGIN_ROOT/base/bin"
FIXTURES="$BIN/test/fixtures/criteria-have-tests"
TRANSLATED="$BIN/test/translated-kb"

if ! command -v bun >/dev/null 2>&1 || ! command -v jq >/dev/null 2>&1 || ! command -v yq >/dev/null 2>&1; then
  skipped 1 "T6/AC-2 the deriver reads the rule's criterion ids (needs bun, jq and yq)"
  summary
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cases="$work/cases"

# The features the rule's own fixtures and the translated KB hold, each in a directory
# of its own, so two files with one name stay apart and keep the name the id comes from.
copied=0
while IFS= read -r file; do
  copied=$((copied + 1))
  mkdir -p "$cases/shipped/$copied"
  cp "$file" "$cases/shipped/$copied/"
done < <(find "$FIXTURES" "$TRANSLATED" -type f -name '*.feature.md' | LC_ALL=C sort)
premise "the rule's fixtures and the translated KB hold features" "[ $copied -ge 10 ]"

# feature <case> <file name> — the body comes on stdin.
feature() {
  mkdir -p "$cases/written/$1"
  cat > "$cases/written/$1/$2"
}

feature gap ACC-01.feature.md <<'EOF'
# ACC-01: A gap

**State:** 🟡 Planned

## UC7: Acceptance criteria
- [ ] AC-1: The first.
- [ ] AC-3: The third; the second was deleted and its number retired.
EOF

feature unkeyed ACC-02.feature.md <<'EOF'
# ACC-02: Unkeyed lines

## UC7: Acceptance criteria
- [ ] AC-1: Keyed.
- [ ] A line with no id.
- [x] AC-2: Keyed again.
- [ ] Another line with no id.
EOF

feature spacing ACC-03.feature.md <<'EOF'
# ACC-03: Spacing and marks

## UC7: Acceptance criteria
- [ ] AC-3 The colon is optional.
-   [x]   AC-4:   Extra spaces.
-	[ ]	AC-5:	Tabs.
- [X] AC-6: An upper-case mark.
- [ ]AC-7: No space after the box.
- [ ] AC-8:text with no space after the colon carries no id.
- [ ] AC-9
  - [ ] AC-10: An indented line is no criterion.
* [ ] AC-11: Nor is a star bullet.
EOF

feature frontmatter-id sign-in.feature.md <<'EOF'
---
id: ACC-77
---
# Sign in with a key

## UC7: Acceptance criteria
- [ ] AC-1: The frontmatter id names the feature.
EOF

feature translated ACC-04.feature.md <<'EOF'
# ACC-04: Traducida

## UC7: Criterios de aceptación
- [ ] AC-1: Una sección traducida se lee por su id.
EOF

feature legacy ACC-05.feature.md <<'EOF'
# ACC-05: The legacy heading

## Acceptance criteria
- [ ] AC-1: The bare heading still reads.
EOF

feature bare-id ACC-06.feature.md <<'EOF'
# ACC-06: The id alone

## UC7
- [ ] AC-2: A heading that is only the id reads.
EOF

feature comment ACC-07.feature.md <<'EOF'
# ACC-07: A criterion in a comment

## UC7: Acceptance criteria
- [ ] AC-1: Visible.
<!--
- [ ] AC-2: Commented out, and still a line the rule counts.
-->
<!-- - [ ] AC-3: A one-line comment starts with its marker, so no line counts it. -->
- [ ] AC-4: Visible again.
EOF

feature comment-heading ACC-08.feature.md <<'EOF'
# ACC-08: A heading in a comment

## UC7: Acceptance criteria
- [ ] AC-1: Before the comment.
<!--
## Notes
-->
- [ ] AC-2: The rule's section ended at the heading above.
EOF

feature fence ACC-09.feature.md <<'EOF'
# ACC-09: A fenced block

## UC7: Acceptance criteria
- [ ] AC-1: Before the fence.
```markdown
## Not a heading
- [ ] AC-2: A fenced line, which the rule counts.
```
- [ ] AC-3: After the fence.

## UC8: Notes
- [ ] AC-4: Another section.
EOF

feature repeated ACC-10.feature.md <<'EOF'
# ACC-10: The section twice

## UC7: Acceptance criteria
- [ ] AC-1: In the first.
## Acceptance criteria
- [ ] AC-2: The heading right after names the same section.
## UC1: Actor
- [ ] AC-3: Another section.
## UC7: Acceptance criteria
- [ ] AC-4: The rule stopped at the section before.
EOF

feature unclosed-frontmatter ACC-11.feature.md <<'EOF'
---
id: ACC-99
## UC7: Acceptance criteria
- [ ] AC-1: Inside a frontmatter that never closes.
EOF

feature empty ACC-12.feature.md <<'EOF'
# ACC-12: No criteria

## UC1: Actor
Member
EOF

printf '# ACC-13: Windows line ends\r\n\r\n## UC7: Acceptance criteria\r\n- [ ] AC-1: A carriage return.\r\n- [x] AC-2\r\n- [ ] No id.\r\n```markdown\r\n## Fenced\r\n```\r\n- [ ] AC-3: After a fence.\r\n' \
  | feature crlf ACC-13.feature.md

# A frontmatter id the rule reads through yq, with delimiters that are not exactly
# `---`: Windows line ends, a CRLF closer only, trailing spaces.
printf -- '---\r\nid: ZZZ-01\r\n---\r\n# ZZZ-01: Windows frontmatter\r\n\r\n## UC7: Acceptance criteria\r\n- [ ] AC-1: Named by a CRLF frontmatter.\r\n' \
  | feature crlf-frontmatter crlf-fm.feature.md
printf -- '---\nid: ZZZ-02\n---\r\n# ZZZ-02: A CRLF closer\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Inside a frontmatter the body reader never closes.\n' \
  | feature crlf-closer crlf-closer.feature.md
printf -- '---  \nid: ZZZ-03\n--- \n# ZZZ-03: Spaced delimiters\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Spaced.\n' \
  | feature spaced-delimiters spaced.feature.md

# The rule, over every case at once, with one empty test file in its test scope: each
# keyed criterion is "claimed by no test" and each unkeyed one "carries no id".
mkdir -p "$work/tests"
: > "$work/tests/empty.test.ts"
(cd "$work" && SDD_KB_ROOT="$work" SDD_SPEC_ROOT="$cases" SDD_SOURCE_ROOT="$work/tests" SDD_TEST_SCOPE="$work/tests" \
  bash "$BIN/criteria-have-tests.sh" >/dev/null 2>"$work/rule.jsonl")
jq -r 'select(.rule == "criteria-have-tests")
  | if (.message | test("is claimed by no test")) then [.target, "id", (.message | capture("^criterion `(?<id>[^`]+)`").id)]
    elif (.message | test("carries no id")) then [.target, "n", (.message | capture("^criterion #(?<n>[0-9]+) ").n)]
    else [.target, "other", .message] end
  | @tsv' "$work/rule.jsonl" > "$work/rule.tsv"
premise "the rule reports keyed and unkeyed criteria, and nothing else" \
  "grep -q '	id	' '$work/rule.tsv' && grep -q '	n	' '$work/rule.tsv' && ! grep -q '	other	' '$work/rule.tsv'"

# One reading line per file, `{path}<TAB>{ids} | {#n…}`, from both sides.
awk -F'\t' '
  { if (!($1 in seen)) { seen[$1] = 1; order[++count] = $1 }
    if ($2 == "id") ids[$1] = ids[$1] (ids[$1] == "" ? "" : " ") $3
    else nums[$1] = nums[$1] (nums[$1] == "" ? "" : " ") "#" $3 }
  END { for (i = 1; i <= count; i++) print order[i] "\t" ids[order[i]] " | " nums[order[i]] }
' "$work/rule.tsv" > "$work/rule.lines"

find "$cases" -type f -name '*.feature.md' | LC_ALL=C sort > "$work/files"
total="$(wc -l < "$work/files" | tr -d ' ')"
tr '\n' '\0' < "$work/files" | xargs -0 bun "$BIN/deriver.js" project feature > "$work/readings.json" 2>"$work/err"
eq "T6/AC-2 one deriver call reads every case, one reading per file" \
   "$? $(jq length "$work/readings.json")" "0 $total"
jq -r '.[] | [.path, ((.criteria | map(.id) | join(" ")) + " | " + (.untraceable | map("#" + tostring) | join(" ")))] | @tsv' \
  "$work/readings.json" > "$work/read.lines"

while IFS= read -r file; do
  want="$(awk -F'\t' -v f="$file" '$1 == f { print $2 }' "$work/rule.lines")"
  got="$(awk -F'\t' -v f="$file" '$1 == f { print $2 }' "$work/read.lines")"
  eq "T6/AC-2 ${file#"$cases"/}: the deriver's criterion ids are the rule's" "$got" "${want:- | }"
done < "$work/files"

# The cases whose answer the parity alone would not show: the rule could change and the
# read follow it into a renumbering.
line() { awk -F'\t' -v f="$cases/written/$1" 'index($1, f "/") == 1 { print $2 }' "$work/read.lines"; }
eq "T6/AC-2 a gap stays a gap: never renumbered from its position" "$(line gap)" "ACC-01/AC-1 ACC-01/AC-3 | "
eq "T6/AC-2 an unkeyed line takes no id, and is listed with the rule's number" "$(line unkeyed)" "ACC-02/AC-1 ACC-02/AC-2 | #2 #4"
eq "T6/AC-2 a frontmatter id names the feature in its criterion ids" "$(line frontmatter-id)" "ACC-77/AC-1 | "
eq "T6/AC-2 a frontmatter id with Windows line ends names the feature" "$(line crlf-frontmatter)" "ZZZ-01/AC-1 | "
eq "T6/AC-2 a translated UC7 heading reads" "$(line translated)" "ACC-04/AC-1 | "
eq "T6/AC-2 the legacy bare Acceptance criteria heading reads" "$(line legacy)" "ACC-05/AC-1 | "

summary
