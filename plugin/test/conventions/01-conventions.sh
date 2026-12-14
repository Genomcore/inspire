#!/usr/bin/env bash
# .inspire/bin/conventions.sh over a scratch project with a two-decision catalogue file,
# one stack.md per case, then over the shipped rest.md.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
. "$HERE/lib/assert.sh"

TOOL="$PLUGIN_ROOT/base/bin/conventions.sh"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
mkdir -p "$work/p/inspire_kb/00_bootstrap" "$work/skills/_references/conventions"

cat > "$work/skills/_references/conventions/demo.md" <<'EOF'
---
kind: wire-convention
id: demo
---

## Project policy — asked once, recorded in stack.md

| Decision | Options | Default if the operator has no opinion |
|---|---|---|
| Validation failure status | `400` · `422` | `400` — widely understood. |
| Pagination contract | cursor · offset | cursor — stable. |

## Wire shape — defaults

Errors are `problem+json`.

```markdown
## not a heading: inside a fence
```

Last line of the shape.

## Response shape

Not part of the wire shape.
EOF

# stack <wire_conventions> <table rows…>
stack(){
  local ids="$1"; shift
  { printf -- '---\nkind: bootstrap-stack\nwire_conventions: [%s]\n---\n\n# Tech stack\n\n## Wire conventions\n\n| Decision | Answer |\n|---|---|\n' "$ids"
    for r in "$@"; do printf '%s\n' "$r"; done
    printf '\nAn unanswered decision is recorded as not decided yet.\n\n## Test infrastructure\n\n| Component | Purpose |\n|---|---|\n| `postgres` | db |\n'
  } > "$work/p/inspire_kb/00_bootstrap/stack.md"
}
run(){ (cd "$work/p" && SDD_SKILLS_ROOT="$work/skills" bash "$TOOL" "$@" 2>&1); }
# quiet <skills root> <args…> — stdout only.
quiet(){ (cd "$work/p" && SDD_SKILLS_ROOT="$1" bash "$TOOL" "${@:2}" 2>/dev/null); }

# All answered, matched across case, backticks and whitespace.
stack demo '|  `validation FAILURE status`  | `422` |' '| Pagination contract | offset |'
out="$(run)"; rc=$?
eq "all answered: exit 0" "$rc" "0"
has "the project's answer is shown" "$out" '| Validation failure status | `422` |'
hasnt "no decision falls back to the default" "$out" "(default — not decided yet)"
has "the wire shape section follows" "$out" "## Wire shape — defaults"
has "a heading inside a fence does not end it" "$out" "## not a heading: inside a fence"
has "it runs to the next section" "$out" "Last line of the shape."
hasnt "and stops there" "$out" "Not part of the wire shape."
hasnt "a table of another section is not read" "$out" "postgres"
out="$(run --check)"; rc=$?
eq "all answered: --check exits 0" "$rc" "0"
has "--check names what it checked" "$out" "every decision of: demo"

# One decision left out.
stack demo '| Validation failure status | `422` |'
out="$(run)"; rc=$?
eq "one left out: exit 0 without --check" "$rc" "0"
has "the default is shown and marked" "$out" "| Pagination contract | cursor — stable. (default — not decided yet) |"
out="$(run --check)"; rc=$?
eq "one left out: --check exits 1" "$rc" "1"
has "and names the missing decision" "$out" 'decision "Pagination contract" of `demo` has no answer in the Wire conventions table'

# Recorded as not decided yet.
stack demo '| Validation failure status | _Not decided yet_ |' '| Pagination contract | **not decided yet** |'
out="$(run)"
has "not decided yet: the default is shown" "$out" "| Pagination contract | cursor — stable. (default — not decided yet) |"
out="$(run --check)"; rc=$?
eq "not decided yet counts as recorded: --check exits 0" "$rc" "0"

# An empty answer is not recorded.
stack demo '| Validation failure status | `422` |' '| Pagination contract |  |'
out="$(run --check)"; rc=$?
eq "an empty answer: --check exits 1" "$rc" "1"
has "and names it" "$out" '"Pagination contract"'

# An id with no catalogue file.
stack 'demo, nosuch' '| Validation failure status | `422` |' '| Pagination contract | cursor |'
out="$(run --check)"; rc=$?
eq "unknown id: --check exits 1" "$rc" "1"
has "the unknown id is named" "$out" 'wire convention `nosuch` has no catalogue file'
out="$(run)"; rc=$?
eq "without --check the known convention still prints: exit 0" "$rc" "0"
has "and its block is there" "$out" '# Wire convention `demo`'

# Two conventions share the one table: a row of either is no stray, and a pipe stays escaped.
cat > "$work/skills/_references/conventions/other.md" <<'EOF'
## Project policy — asked once, recorded in stack.md

| Decision | Options | Default |
|---|---|---|
| Retry policy | none · backoff | none |
EOF
stack 'demo, other' '| Validation failure status | `a \| b` |' '| Pagination contract | cursor |' '| Retry policy | backoff |'
out="$(run --check)"; rc=$?
eq "two conventions, every row known: --check exits 0" "$rc" "0"
has "--check names both" "$out" "every decision of: demo, other"
out="$(run)"
has "a pipe in an answer stays escaped in the table" "$out" '| Validation failure status | `a \| b` |'
has "the second convention prints its own block" "$out" '| Retry policy | backoff |'
hasnt "a row of either convention is not the project's own" "$out" '# Project wire decisions'
rm "$work/skills/_references/conventions/other.md"

# A row no catalogue decision matches is the project's own decision, shown and never a problem.
stack demo '| Validation failure status | `422` |' '| Pagination contract | cursor |' '| List filter | query string |'
out="$(run --check)"; rc=$?
eq "a project-only row: --check exits 0" "$rc" "0"
out="$(run)"
has "it is listed as the project's own" "$out" '# Project wire decisions'
has "with its answer" "$out" '| List filter | query string |'
eq "--json lists it under project" "$(quiet "$work/skills" --json | jq -r '.project[0] | [.decision, .answer] | join("|")')" 'List filter|query string'

# CRLF and a bold decision name read as plain.
stack demo '| **Validation failure status** | `422` |' '| Pagination contract | cursor |'
sed -i.bak 's/$/\r/' "$work/p/inspire_kb/00_bootstrap/stack.md" && rm "$work/p/inspire_kb/00_bootstrap/stack.md.bak"
out="$(run --check)"; rc=$?
eq "CRLF and a bold name: --check exits 0" "$rc" "0"
eq "CRLF: no row is read as the project's own" "$(quiet "$work/skills" --json | jq '.project | length')" "0"
eq "a bold name matches its decision" "$(quiet "$work/skills" --json | jq -r '.conventions[0].decisions[0].source')" "project"

# No convention named.
stack '' '| Pagination contract | cursor |'
out="$(run --check)"; rc=$?
eq "no convention named, one row: --check exits 0" "$rc" "0"
has "and says no convention is named" "$out" "declares no wire_conventions:"
stack ''
out="$(run --check)"; rc=$?
eq "no convention and no row: --check exits 0" "$rc" "0"
has "and says there was nothing to check" "$out" "no wire convention to check"

# JSON.
stack demo '| Validation failure status | `422` |' '| Pagination contract | not decided yet |'
json="$(quiet "$work/skills" --json)"; rc=$?
eq "--json: exit 0" "$rc" "0"
eq "--json parses, one convention" "$(printf '%s' "$json" | jq -r '.conventions | length')" "1"
eq "--json: the project's answer and source" \
  "$(printf '%s' "$json" | jq -r '.conventions[0].decisions[0] | [.decision, .answer, .source] | join("|")')" \
  'Validation failure status|`422`|project'
eq "--json: the default and its source" \
  "$(printf '%s' "$json" | jq -r '.conventions[0].decisions[1] | [.answer, .source] | join("|")')" \
  'cursor — stable.|default'
eq "--json: the wire shape is the body, without its heading" \
  "$(printf '%s' "$json" | jq -r '.conventions[0].wire_shape | split("\n") | [.[0], .[-1]] | join("|")')" \
  'Errors are `problem+json`.|Last line of the shape.'

# Read-only.
sum(){ (cd "$work" && find . -type f | LC_ALL=C sort | while IFS= read -r f; do echo "$f"; cat "$f"; done) | cksum; }
before="$(sum)"; run >/dev/null; run --json >/dev/null; run --check >/dev/null
eq "it writes nothing" "$(sum)" "$before"

# Usage and a missing stack.md.
out="$(run --bogus)"; rc=$?
eq "an unknown argument: exit 2" "$rc" "2"
out="$(run --json --check)"; rc=$?
eq "--json with --check: exit 2" "$rc" "2"
rm "$work/p/inspire_kb/00_bootstrap/stack.md"
out="$(run)"; rc=$?
eq "no stack.md: exit 2" "$rc" "2"
has "and says where it looked" "$out" "no stack.md at inspire_kb/00_bootstrap/stack.md"

# The shipped rest.md.
stack rest
json="$(quiet "$PLUGIN_ROOT/base/skills" --json)"; rc=$?
eq "the shipped rest.md: exit 0" "$rc" "0"
check "its policy table yields six decisions or more" \
  "[ \"\$(printf '%s' \"\$json\" | jq '.conventions[0].decisions | length')\" -ge 6 ]"
eq "every one falls back to its default on an empty table" \
  "$(printf '%s' "$json" | jq -r '[.conventions[0].decisions[].source] | unique | join(",")')" "default"
has "the existence-leak decision is read" "$(printf '%s' "$json" | jq -r '.conventions[0].decisions[].decision')" \
  "Existence leak: resource exists, caller may not see it"
eq "its wire shape is read" "$(printf '%s' "$json" | jq -r '.conventions[0].wire_shape | type')" "string"
out="$(quiet "$PLUGIN_ROOT/base/skills" --check)"; rc=$?
eq "an empty table fails --check against rest.md" "$rc" "1"

summary
