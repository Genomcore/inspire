#!/usr/bin/env bash
# plugin/scripts/import-base.sh copies the team's base sections into the stack skills'
# marked zones. A synthetic base checkout and synthetic skills prove each behaviour:
# the copy and its keys, the reports, the refusal that writes nothing, `base:` moving
# only on a clean run, and a second run that changes nothing.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
TOOL="$HERE/../scripts/import-base.sh"
. "$HERE/lib/assert.sh"

T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
command -v jq >/dev/null 2>&1 || { skipped 30 "import-base needs jq"; summary; exit; }

B="$T/base"; S="$T/skills"; C="$T/config.json"
mkdir -p "$B/stk/rules/references" "$B/other" "$S/inspire-code-stk/references"
cat > "$B/stk/rules/SKILL.md" <<'EOF'
---
name: rules
description: base rules
---

Intro of the rules.

## Errors

Throw with a cause.

### Examples

From the Acme util package.

## Logging

Prose before the subsections.

### Examples

A second Examples, under Logging.

```markdown
## Not a heading, inside a fence
```

## Versioning

Every route under /v1.
EOF
printf '# Whole file\n\nKept as one zone.\n\n## Part\n\nPart text.\n' > "$B/stk/rules/references/whole.md"
printf 'notes\n' > "$B/other/README.md"
git -C "$B" init -q && git -C "$B" add -A && git -C "$B" -c user.email=t@t -c user.name=t commit -qm base
SHA="$(git -C "$B" rev-parse --short=7 HEAD)"

cat > "$C" <<'EOF'
{
  "forbid": [{ "pattern": "Acme", "reason": "an organization's name" }],
  "exclude_folders": [{ "folder": "other", "reason": "not a stack" }],
  "stacks": [{
    "stack": "stk", "base": "stk", "skill": "inspire-code-stk",
    "greenfield": [{ "from": "the Acme util package", "to": "the project's test support", "reason": "greenfield" }],
    "exclude": [{ "key": "stk/rules/SKILL.md#Versioning", "reason": "conflicts with Bindings" }]
  }]
}
EOF

skill() {
  cat > "$S/inspire-code-stk/SKILL.md" <<'EOF'
---
name: inspire-code-stk
description: test stack
stack: stk
---

## Layering
INSPIRE's own text.
EOF
  cat > "$S/inspire-code-stk/references/rules.md" <<'EOF'
# Rules

<!-- base:start stk/rules/SKILL.md# -->
<!-- base:end -->

<!-- base:start stk/rules/SKILL.md#Errors -->
<!-- base:end -->

**INSPIRE:** an override outside the zone.

<!-- base:start stk/rules/SKILL.md#Errors/Examples -->
<!-- base:end -->

<!-- base:start stk/rules/SKILL.md#Logging -->
<!-- base:end -->

<!-- base:start stk/rules/SKILL.md#Logging/Examples -->
<!-- base:end -->

<!-- base:start stk/rules/references/whole.md -->
<!-- base:end -->
EOF
}
run() { out="$(bash "$TOOL" --config "$C" --skills "$S" "$@" "$B" 2>&1)"; code=$?; }
R="$S/inspire-code-stk/references/rules.md"; K="$S/inspire-code-stk/SKILL.md"

# --- a clean run ------------------------------------------------------------------------
skill
premise "the zones start empty" "! grep -F 'Throw with a cause' '$R' >/dev/null"
run
eq "a clean run exits 0" "$code" 0
has "the summary counts the zones" "$out" "stk (inspire-code-stk): 6 zones, 6 changed, 1 excluded; 0 unmapped"
check "a ## zone gets its heading and prose" "grep -Fx '## Errors' '$R' >/dev/null && grep -Fx 'Throw with a cause.' '$R' >/dev/null"
check "the text before the first ## is its own key, front matter dropped" "grep -Fx 'Intro of the rules.' '$R' >/dev/null && ! grep -F 'description: base rules' '$R' >/dev/null"
check "a ## zone with ### under it stops at the first ###" "awk '/base:start stk\\/rules\\/SKILL.md#Logging sha256/{f=1;next} /base:end/{f=0} f' '$R' | grep -Fx 'Prose before the subsections.' >/dev/null && ! awk '/base:start stk\\/rules\\/SKILL.md#Logging sha256/{f=1;next} /base:end/{f=0} f' '$R' | grep -F 'second Examples' >/dev/null"
check "two ### with the same title under different ## get different keys" "awk '/#Errors\\/Examples sha256/{f=1;next} /base:end/{f=0} f' '$R' | grep -F 'project' >/dev/null && awk '/#Logging\\/Examples sha256/{f=1;next} /base:end/{f=0} f' '$R' | grep -F 'second Examples' >/dev/null"
check "a heading inside a fence stays in its section" "awk '/#Logging\\/Examples sha256/{f=1;next} /base:end/{f=0} f' '$R' | grep -F 'Not a heading' >/dev/null"
check "the greenfield table is applied" "grep -F \"From the project's test support.\" '$R' >/dev/null && ! grep -F Acme '$R' >/dev/null"
check "a whole-file zone holds the whole file" "grep -Fx '# Whole file' '$R' >/dev/null && grep -Fx 'Part text.' '$R' >/dev/null"
check "text outside the zones is kept" "grep -Fx '**INSPIRE:** an override outside the zone.' '$R' >/dev/null"
check "every start marker now carries a hash" "[ \$(grep -c 'base:start .* sha256:[0-9a-f]\\{64\\} -->' '$R') -eq 6 ]"
check "an excluded section gets no zone" "! grep -F '/v1' '$R' >/dev/null"
check "base: is written on a clean run" "grep -Fx 'base: inspire-skills@$SHA' '$K' >/dev/null"
has "the run names the base commit" "$out" "base: inspire-skills@$SHA"
eq "a first base: goes right under stack:" "$(awk '/^stack:/{getline; print; exit}' "$K")" "base: inspire-skills@$SHA"

# --- a second run changes nothing -------------------------------------------------------
cp "$R" "$T/r1"; cp "$K" "$T/k1"
run
eq "a second run exits 0" "$code" 0
has "a second run changes no zone" "$out" "6 zones, 0 changed"
check "a second run leaves the reference byte-identical" "cmp -s '$R' '$T/r1'"
check "a second run leaves base: where it was" "cmp -s '$K' '$T/k1'"
eq "a second run keeps one base: line" "$(grep -c '^base:' "$K")" "1"
has "a second run writes no file" "$out" "0 files written"

# --- dry run ----------------------------------------------------------------------------
skill; cp "$R" "$T/r0"
run --dry-run
has "a dry run says what would change" "$out" "files would change"
check "a dry run writes nothing" "cmp -s '$R' '$T/r0'"
check "a dry run writes no base:" "! grep '^base:' '$K' >/dev/null"

# --- a hand edit refuses the whole run --------------------------------------------------
skill; run
sed -i.bak 's/^Throw with a cause\.$/Throw however you like./' "$R" && rm -f "$R.bak"
cp "$R" "$T/edited"; cp "$K" "$T/kedited"
run
eq "a hand edit exits 2" "$code" 2
has "a hand edit names the zone" "$out" "the zone stk/rules/SKILL.md#Errors was edited by hand"
has "a hand edit says nothing was written" "$out" "refused; nothing written"
check "a hand edit leaves the file as it was" "cmp -s '$R' '$T/edited'"
check "a hand edit leaves base: as it was" "cmp -s '$K' '$T/kedited'"

# --- reports: unmapped, orphan, excluded zone, forbidden text ---------------------------
skill
awk 'BEGIN{d=0} /base:start stk\/rules\/SKILL.md#Logging\/Examples/{d=1;next} d && /base:end/{d=0;next} !d' "$R" > "$T/x"
mv "$T/x" "$R"
printf '\n<!-- base:start stk/rules/SKILL.md#Gone -->\n<!-- base:end -->\n' >> "$R"
printf '\n<!-- base:start stk/rules/SKILL.md#Versioning -->\n<!-- base:end -->\n' >> "$R"
run
eq "a run with reports exits 1" "$code" 1
has "a base section with no zone is unmapped" "$out" "unmapped stk/rules/SKILL.md#Logging/Examples"
has "a zone the base no longer has is an orphan" "$out" "orphan zone stk/rules/SKILL.md#Gone"
has "a zone on an excluded key is reported" "$out" "excluded zone stk/rules/SKILL.md#Versioning"
has "a run with reports does not move base:" "$out" "base: not moved"
check "a run with reports still fills the zones it can" "grep -Fx 'Throw with a cause.' '$R' >/dev/null"
check "a run with reports writes no base:" "! grep '^base:' '$K' >/dev/null"

skill
jq '.stacks[0].greenfield = []' "$C" > "$T/c2" && cp "$C" "$T/c.keep" && mv "$T/c2" "$C"
run
has "a forbidden pattern left in a zone is reported" "$out" "forbidden in stk/rules/SKILL.md#Errors/Examples"
eq "a forbidden pattern exits 1" "$code" 1
mv "$T/c.keep" "$C"

skill
jq '.stacks[0].greenfield += [{"from": "text the base never had", "to": "x", "reason": "r"}] | .stacks[0].exclude += [{"key": "stk/rules/SKILL.md#Gone", "reason": "r"}]' "$C" > "$T/c3"
out="$(bash "$TOOL" --config "$T/c3" --skills "$S" "$B" 2>&1)"; code=$?
has "a greenfield entry the base no longer has is reported" "$out" "stale greenfield entry text the base never had"
has "an exclusion the base no longer has is reported" "$out" "stale exclusion stk/rules/SKILL.md#Gone"
eq "stale entries exit 1" "$code" 1

# --- guards: a changed zone next to an INSPIRE decision is named for the reviewer -------
skill
jq '.stacks[0].guards = [{"keys": ["stk/rules/SKILL.md#Errors"], "decision": "errors carry a cause (note)"}]' "$C" > "$T/cg"
out="$(bash "$TOOL" --config "$T/cg" --skills "$S" "$B" 2>&1)"; code=$?
has "a guarded zone filled for the first time is named for review" "$out" "review stk/rules/SKILL.md#Errors: changed next to an INSPIRE decision: errors carry a cause (note)"
out="$(bash "$TOOL" --config "$T/cg" --skills "$S" "$B" 2>&1)"; code=$?
hasnt "an unchanged guarded zone is not named" "$out" "review stk/rules/SKILL.md#Errors"
outside() { awk '/^<!-- base:start /{ print "<zone>"; z = 1; next } /^<!-- base:end -->$/{ z = 0; next } !z' "$1"; }
outside "$R" > "$T/outside.before"
sed -i.bak 's/^Throw with a cause\.$/Throw with a cause, always./' "$B/stk/rules/SKILL.md" && rm -f "$B/stk/rules/SKILL.md.bak"
git -C "$B" -c user.email=t@t -c user.name=t commit -qam 'base moves'
out="$(bash "$TOOL" --config "$T/cg" --skills "$S" "$B" 2>&1)"; code=$?
has "a guarded zone the base changed is named with its decision" "$out" "review stk/rules/SKILL.md#Errors: changed next to an INSPIRE decision"
eq "a review note alone does not fail the run" "$code" 0
check "a review note does not hold base: back" "grep -Fx \"base: inspire-skills@\$(git -C '$B' rev-parse --short=7 HEAD)\" '$K' >/dev/null"
outside "$R" > "$T/outside.after"
premise "the base move did reach a zone" "grep -Fx 'Throw with a cause, always.' '$R' >/dev/null"
check "every byte outside the zones is untouched when the base moves" "cmp -s '$T/outside.before' '$T/outside.after'"
jq '.stacks[0].guards = [{"keys": ["stk/rules/SKILL.md#Nowhere"], "decision": "d"}]' "$C" > "$T/cg2"
out="$(bash "$TOOL" --config "$T/cg2" --skills "$S" "$B" 2>&1)"; code=$?
has "a guard on a key no zone has is stale" "$out" "stale guard stk/rules/SKILL.md#Nowhere"
eq "a stale guard exits 1" "$code" 1

# --- a base folder no stack maps --------------------------------------------------------
skill
mkdir -p "$B/newstack" && printf 'x\n' > "$B/newstack/a.md" && git -C "$B" add -A && git -C "$B" -c user.email=t@t -c user.name=t commit -qm more
run
has "a base folder with no stack is reported" "$out" "unmapped folder newstack"
eq "an unmapped folder exits 1" "$code" 1
run --stack stk
hasnt "a run narrowed with --stack does not judge other folders" "$out" "unmapped folder"

# --- malformed markers and configuration ------------------------------------------------
skill
printf '\n<!-- base:start stk/rules/SKILL.md#Errors -->\n' >> "$R"
run
eq "a start marker with no end exits 2" "$code" 2
skill
printf '\n<!-- base:end -->\n' >> "$R"
run
has "a base:end with no start is refused" "$out" "base:end with no base:start"
skill
jq '.stacks[0].exclude[0].reason = ""' "$C" > "$T/bad.json"
out="$(bash "$TOOL" --config "$T/bad.json" --skills "$S" "$B" 2>&1)"; code=$?
eq "an exclusion without a reason is a configuration error" "$code" 2
printf 'dirty\n' > "$B/stk/dirty.md"
run
has "a base with uncommitted changes is refused" "$out" "uncommitted changes"
rm -f "$B/stk/dirty.md"

summary
