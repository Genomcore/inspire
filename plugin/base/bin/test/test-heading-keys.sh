#!/usr/bin/env bash
# plugin/base/bin/test/test-heading-keys.sh — behavioural tests for `heading-keys.sh`
#
# Usage: bash plugin/base/bin/test/test-heading-keys.sh

set -uo pipefail

HERE="$(cd -P "$(dirname "$0")" && pwd -P)"
KEYS="$HERE/../heading-keys.sh"
source "$HERE/../_lib.sh"
SECTIONS="$HERE/../sections-present.sh"
SKILLS="$HERE/../../skills"

pass=0; fail=0
ok(){ echo "PASS $1"; pass=$((pass+1)); }
bad(){ echo "FAIL $1"; fail=$((fail+1)); }
eq(){ if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 (got '$2', want '$3')"; fi; }
has(){ if printf '%s\n' "$3" | grep -F >/dev/null -- "$2"; then ok "$1"; else bad "$1 (no match for '$2')"; fi; }
hasnt(){ if printf '%s\n' "$3" | grep -F >/dev/null -- "$2"; then bad "$1 (unexpected match for '$2')"; else ok "$1"; fi; }

if [ ! -x "$KEYS" ]; then
  echo "FAIL heading-keys.sh is not executable at $KEYS" >&2
  echo ""; echo "Passed: 0 · Failed: 1"
  exit 1
fi

template_ids() {
  local t
  for t in "$@"; do
    awk '
      /^## / { parent = "" }
      /^#{2,3} [A-Z]+[0-9]+: / {
        id = $2; sub(/:$/, "", id)
        name = $0; sub(/^#+ [A-Z]+[0-9]+: /, "", name)
        printf "%s\t%s\t%s\n", id, name, ($1 == "###" ? parent : "")
        if ($1 == "##") parent = name
      }
    ' "$SKILLS/$t"
  done | sort -u
}
for pair in \
  "action inspire-domain/templates/action.template.md" \
  "entity inspire-domain/templates/entity.template.md" \
  "feature inspire-feature/templates/feature.template.md" \
  "adr inspire-adr/templates/adr.template.md inspire-adr/templates/adr.rationale.template.md" \
  "screen inspire-screens/templates/screen.template.md" \
  "pattern inspire-screens/templates/pattern.template.md" \
  "component inspire-screens/templates/component.template.md" \
  "layout inspire-screens/templates/layout.template.md" \
  "module inspire-module/templates/module.template.md" \
  "store inspire-store/templates/store.template.md" \
  "spike inspire-spike/templates/spike.template.md"; do
  set -- $pair
  kind="$1"; shift
  want="$(template_ids "$@")"
  got="$(printf '%s\n' "$SDD_SECTION_IDS" | awk -F'\t' -v k="$kind" '$1 == k { print $2 "\t" $3 "\t" $4 }' | sort -u)"
  [ -n "$want" ] || bad "the $kind template carries no section id"
  eq "the $kind ids are the template's headings" "$got" "$want"
done

ROOT="$(mktemp -d -t inspire-heading-keys-test.XXXXXX)" || exit 1
trap 'rm -rf "$ROOT"' EXIT
export SDD_KB_ROOT="$ROOT/kb" SDD_SPEC_ROOT="$ROOT/kb/01_spec"
mkdir -p "$SDD_SPEC_ROOT/_modules/auth/_domain/user" "$SDD_SPEC_ROOT/_adr" "$SDD_SPEC_ROOT/_faces/app/_screens"

ENTITY="$SDD_SPEC_ROOT/_modules/auth/_domain/user/user.entity.md"
cat > "$ENTITY" <<'MD'
---
id: auth.user
lifecycle: draft
---

## Purpose
The user account. [pdd](../../pdd.md)

## ENT2: Justificación
Already keyed, so left alone.

## Invariants: Invariantes
None beyond Fields constraints.

<!--
## Fields
A heading quoted in a comment is not a heading.
-->

```md
## Fields
A fenced heading is sample text.
```

## Fields

| Field | Type | Notes        |
|-------|------|--------------|
| `id`  | uuid | Primary key. |

### id
Constraints: `nonnull, unique, immutable`

## Extra
An unknown heading stays as written.

## Touched by
MD

ADR="$SDD_SPEC_ROOT/_adr/auth-sessions.adr.rationale.md"
printf '# T — rationale\n\n**Decision:** [adr-auth-sessions](auth-sessions.adr.md)\n\n## Context\nWhy.\n\n## Consequences\nWhat.\n\n### Breaking changes\n- None.\n\n## Alternatives considered\n### Breaking changes\nWrong parent.\n\n## Related ADRs\n- none\n' > "$ADR"
printf '# T\n\n**Status:** design\n**Rationale:** [adr-auth-sessions.rationale](auth-sessions.adr.rationale.md)\n\n## Decision\nDo it.\n' > "$SDD_SPEC_ROOT/_adr/auth-sessions.adr.md"

SCREEN="$SDD_SPEC_ROOT/_faces/app/_screens/login.screen.md"
printf '# Sign in\n\n**Features:** FEAT-01\n\n## Purpose\nSign in.\n\n## Bindings\n\n### States\n\n| Key | When | Presentation |\n|---|---|---|\n| `x` | y | z |\n\n## Render\n\n### States\nA region that happens to share a binding name.\n' > "$SCREEN"

BEFORE="$(cat "$ENTITY" "$ADR" "$SCREEN")"

listed="$("$KEYS" --list)"; rc=$?
eq  "--list exits 0"                     "$rc" "0"
has "--list counts the entity"           "$ENTITY	4" "$listed"
has "--list counts the rationale"        "$ADR	5" "$listed"
eq  "--list writes nothing"              "$(cat "$ENTITY" "$ADR" "$SCREEN")" "$BEFORE"

out="$("$KEYS")"; rc=$?
eq  "a rewrite exits 0"                  "$rc" "0"
has "the rewrite is reported"            "rewrote	$ENTITY	4" "$out"
has "the decision is rewritten"          "rewrote	$SDD_SPEC_ROOT/_adr/auth-sessions.adr.md	1" "$out"
has "the screen is rewritten"            "rewrote	$SCREEN	4" "$out"

E="$(cat "$ENTITY")"
has   "a bare name gains its id and keeps the name as label" "## ENT1: Purpose" "$E"
has   "a two-word name maps to its id"     "## ENT5: Touched by" "$E"
has   "a name with a label keeps the label" "## ENT3: Invariantes" "$E"
has   "an id heading is left alone"         "## ENT2: Justificación" "$E"
has   "an unknown heading stays as written" $'\n## Extra\n' "$(printf '\n%s\n' "$E")"
has   "a field H3 stays as written"         $'\n### id\n' "$(printf '\n%s\n' "$E")"
eq    "a commented and a fenced heading stay, the real one changes" \
      "$(grep -c '^## Fields$' "$ENTITY") $(grep -c '^## ENT4: Fields$' "$ENTITY")" "2 1"
has   "frontmatter is untouched"            $'---\nid: auth.user\nlifecycle: draft\n---' "$E"

A="$(cat "$ADR")"
has "Breaking changes under Consequences gains its id" $'## ADR3: Consequences\nWhat.\n\n### ADR4: Breaking changes' "$A"
has "Breaking changes under another parent stays"     $'## ADR5: Alternatives considered\n### Breaking changes\n' "$A"

S="$(cat "$SCREEN")"
has "a binding subsection gains its id"  "### SCR7: States" "$S"
has "a Render region keeps its name"      $'## SCR8: Render\n\n### States\n' "$S"

findings="$("$SECTIONS" "$SDD_KB_ROOT" 2>&1 >/dev/null)"
hasnt "the rewritten KB passes sections-present" "missing required" "$findings"

AFTER="$(cat "$ENTITY" "$ADR" "$SCREEN")"
again="$("$KEYS")"; rc=$?
eq "a second run does nothing"       "$again" ""
eq "and exits 0"                     "$rc" "0"
eq "and leaves every file as it was" "$(cat "$ENTITY" "$ADR" "$SCREEN")" "$AFTER"

# The header lines a layout takes live in header-lines.tsv. The layout template lists the
# same ones, and a line added to the file is accepted with no change to the rule.
tsv_layout="$(awk -F'\t' '$1 == "layout" { print $2 }' "$HERE/../header-lines.tsv")"
template_layout="$(awk '/^## /{exit} /^# /{h=1; next} h && match($0, /^\*\*[^*]+:\*\*/) { print substr($0, 3, RLENGTH - 5) }' \
  "$SKILLS/inspire-screens/templates/layout.template.md")"
eq "the layout template lists the header lines of header-lines.tsv" "$template_layout" "$tsv_layout"

LBIN="$(mktemp -d -t inspire-header-lines-test.XXXXXX)" || exit 1
cp -R "$HERE/.." "$LBIN/bin"
LKB="$LBIN/kb"
mkdir -p "$LKB/01_spec/_design-system/layouts"
printf '# Layout: shell\n\n**Purpose:** the frame\n**State:** to-extract\n**Pattern:** —\n**Owner:** the platform team\n\n## LAY1: Frame\n\n1. Top bar\n' \
  > "$LKB/01_spec/_design-system/layouts/shell.layout.md"
before="$(SDD_KB_ROOT="$LKB" SDD_SPEC_ROOT="$LKB/01_spec" "$LBIN/bin/sections-present.sh" 2>&1 >/dev/null)"
has "an undefined layout header line is reported" "layout header line Owner:" "$before"
printf 'layout\tOwner\n' >> "$LBIN/bin/header-lines.tsv"
after="$(SDD_KB_ROOT="$LKB" SDD_SPEC_ROOT="$LKB/01_spec" "$LBIN/bin/sections-present.sh" 2>&1 >/dev/null)"
hasnt "a line added to header-lines.tsv is accepted with no change to the rule" "layout header line" "$after"

# A misspelt label is an error whose text does not move with the line: INSPIRE Factory
# compares review errors by text, so a line added above must not make it look new.
LAYOUT="$LKB/01_spec/_design-system/layouts/shell.layout.md"
printf '# Layout: shell\n\n**Purpose:** the frame\n**State:** to-extract\n**Patern:** —\n\n## LAY1: Frame\n' > "$LAYOUT"
first="$(SDD_KB_ROOT="$LKB" SDD_SPEC_ROOT="$LKB/01_spec" "$LBIN/bin/sections-present.sh" 2>&1 >/dev/null | jq -r 'select(.severity == "error") | .message')"
has "a misspelt label whose line is missing is an error" "looks like Pattern: misspelt" "$first"
printf '<!-- a note -->\n' | cat - "$LAYOUT" > "$LAYOUT.new" && mv "$LAYOUT.new" "$LAYOUT"
shifted="$(SDD_KB_ROOT="$LKB" SDD_SPEC_ROOT="$LKB/01_spec" "$LBIN/bin/sections-present.sh" 2>&1 >/dev/null | jq -r 'select(.severity == "error") | .message')"
eq "the error reads the same after a line is added above" "$shifted" "$first"
rm -rf "$LBIN"

echo ""
echo "Passed: $pass · Failed: $fail"
[ "$fail" -eq 0 ]
