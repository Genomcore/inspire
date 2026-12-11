#!/usr/bin/env bash
# An update warns a NestJS project whose package.json does not run
# .inspire/bin/check-schema-names.mjs, which the NestJS skill gates, and stops warning once
# the lint script runs it from there. A lint script that runs a copy in the package still
# warns: the project's formatter checks the copy and no update reaches it. While it warns,
# it runs the shipped check once on the package's src/ and lists the duplicate class names
# to rename first, or says in one line that it could not list them.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$HERE/.."
REPO="$(cd -P "$HERE/../.." && pwd -P)"
SCRIPT="$PLUGIN_ROOT/scripts/materialize.sh"
. "$HERE/lib/assert.sh"
. "$HERE/lib/fixtures.sh"
. "$HERE/lib/visor-helpers.sh"

work="$(mktemp -d)"
proj="$(fixture_from_tag v0.15.0 "$work" "$REPO")"
premise "the project resolves the nestjs profile" \
  "yq --front-matter=extract '.profiles[]' '$proj/inspire_kb/00_bootstrap/stack.md' | grep -x >/dev/null nestjs"
mkdir -p "$proj/source/src/billing" "$proj/source/src/shipping"
printf '%s\n' '{ "scripts": { "lint": "oxlint" } }' > "$proj/source/package.json"
printf '%s\n' 'export class AddressRequest {}' > "$proj/source/src/billing/address.dto.ts"
printf '%s\n' 'export class AddressRequest {}' > "$proj/source/src/shipping/address.dto.ts"

warnings() { printf '%s' "$1" | jq -r '.warnings[]'; }
LISTED='^Rename before the lint script runs check-schema-names.mjs, or lint fails'
UNLISTED='^The duplicate DTO class names in source/src could not be listed'

dry="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
check "a dry run warns that package.json does not run the schema-name check" \
  "warnings \"\$dry\" | grep >/dev/null '^source/package.json does not run .inspire/bin/check-schema-names.mjs'"

out="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "the update warns that package.json does not run the schema-name check" \
  "warnings \"\$out\" | grep >/dev/null '^source/package.json does not run .inspire/bin/check-schema-names.mjs'"
check "the warning gives the check's path from the package" \
  "warnings \"\$out\" | grep 'does not run .inspire/bin/check-schema-names.mjs' | grep -F >/dev/null 'oxlint && node ../.inspire/bin/check-schema-names.mjs'"
check "the warning says to delete a copy in the package" \
  "warnings \"\$out\" | grep 'does not run .inspire/bin/check-schema-names.mjs' | grep >/dev/null 'copy of check-schema-names.mjs, delete it'"
check "the update installs the check in .inspire/bin" \
  "cmp -s '$PLUGIN_ROOT/base/bin/check-schema-names.mjs' '$proj/.inspire/bin/check-schema-names.mjs'"
check "the update puts no copy of the check in the source root" \
  "[ -z \"\$(find '$proj/source' -name check-schema-names.mjs)\" ]"

if command -v node >/dev/null 2>&1; then
  eq "the warning lists the duplicate class name with its files" \
    "$(warnings "$out" | grep "$LISTED" | sed 's/.*: //')" \
    "AddressRequest is declared in source/src/billing/address.dto.ts, source/src/shipping/address.dto.ts."
  check "a listed duplicate gives no could-not-list line" "! warnings \"\$out\" | grep >/dev/null '$UNLISTED'"

  printf '%s\n' 'export class ShippingAddressRequest {}' > "$proj/source/src/shipping/address.dto.ts"
  unique="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
  premise "the gate still warns with no duplicates" \
    "warnings \"\$unique\" | grep >/dev/null 'does not run .inspire/bin/check-schema-names.mjs'"
  check "no duplicates give no list" "! warnings \"\$unique\" | grep >/dev/null '$LISTED'"
  check "no duplicates give no could-not-list line" "! warnings \"\$unique\" | grep >/dev/null '$UNLISTED'"

  ln -s "$work/missing.ts" "$proj/source/src/shipping/gone.ts"
  crashed="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
  check "a check that crashes lists no duplicate" "! warnings \"\$crashed\" | grep >/dev/null '$LISTED'"
  eq "a check that crashes gives one could-not-list line" "$(warnings "$crashed" | grep -c "$UNLISTED")" 1
  rm "$proj/source/src/shipping/gone.ts"
else
  skipped 7 "listing the duplicates needs node on PATH"
fi

if no_host_runtime; then
  visor_bin "$work/bin"
  nonode="$(PATH="$work/bin:/usr/bin:/bin" "$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
  check "without node the gate still warns" \
    "warnings \"\$nonode\" | grep >/dev/null 'does not run .inspire/bin/check-schema-names.mjs'"
  eq "without node one line says the duplicates could not be listed" \
    "$(warnings "$nonode" | grep -c "$UNLISTED")" 1
  check "the line names why" "warnings \"\$nonode\" | grep '$UNLISTED' | grep >/dev/null '(node is not on PATH)'"
else
  skipped 3 "node or docker in /usr/bin or /bin cannot be hidden from PATH"
fi

printf '%s\n' '{ "scripts": { "lint": "oxlint && node check-schema-names.mjs" } }' > "$proj/source/package.json"
copied="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "a lint script that runs a copy in the package still warns" \
  "warnings \"\$copied\" | grep >/dev/null '^source/package.json does not run .inspire/bin/check-schema-names.mjs'"

printf '%s\n' '{ "scripts": { "lint": "oxlint && node ../.inspire/bin/check-schema-names.mjs" } }' > "$proj/source/package.json"
installed="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "no warning once the lint script runs the check from .inspire/bin" \
  "! warnings \"\$installed\" | grep >/dev/null 'check-schema-names\|DTO class names'"

# A project whose source root is the repository root runs the check by ./.inspire/bin, the
# form oxlint needs for a jsPlugins entry, so the two warnings name one path.
yq --front-matter=process -i '.source_root = "."' "$proj/inspire_kb/00_bootstrap/stack.md"
printf '%s\n' '{ "scripts": { "lint": "oxlint" } }' > "$proj/package.json"
rooted="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
check "with the source root at the project root, the path starts with ./" \
  "warnings \"\$rooted\" | grep 'does not run .inspire/bin/check-schema-names.mjs' | grep -F >/dev/null 'oxlint && node ./.inspire/bin/check-schema-names.mjs'"

# A project on a version that shipped both scripts in the skills' references/ gets them
# in .inspire/bin, and the update takes the old files out of the skills.
mkdir -p "$work/moved"
moved="$(fixture_from_tag v0.29.0 "$work/moved" "$REPO")"
premise "0.29.0 ships the schema-name check in the NestJS skill" \
  "[ -f '$moved/.claude/skills/inspire-code-nestjs/references/check-schema-names.mjs' ]"
premise "0.29.0 ships the escape-hatch plugin in the TypeScript skill" \
  "[ -f '$moved/.claude/skills/inspire-code-typescript/references/oxlint-escape-hatches.mjs' ]"
mkdir -p "$moved/source/src"
cp "$moved/.claude/skills/inspire-code-nestjs/references/check-schema-names.mjs" "$moved/source/check-schema-names.mjs"
printf '%s\n' '{ "scripts": { "lint": "oxlint && node check-schema-names.mjs" } }' > "$moved/source/package.json"
updated="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$moved" 2>/dev/null)"
check "an update from 0.29.0 offers the migration that points the config at .inspire/bin" \
  "printf '%s' \"\$updated\" | jq -r '.migrations[]' | grep -x >/dev/null 0.30.0-gate-scripts-in-inspire-bin"
check "the migration waits in the pending file until it is settled" \
  "grep -x >/dev/null 0.30.0-gate-scripts-in-inspire-bin '$moved/.inspire/migrations-pending'"
check "the update leaves the project's copy for the migration to delete" \
  "[ -f '$moved/source/check-schema-names.mjs' ]"
check "the update removes the schema-name check from the skill" \
  "[ ! -e '$moved/.claude/skills/inspire-code-nestjs/references/check-schema-names.mjs' ]"
check "the update removes the escape-hatch plugin from the skill" \
  "[ ! -e '$moved/.claude/skills/inspire-code-typescript/references/oxlint-escape-hatches.mjs' ]"
check "the update installs both in .inspire/bin" \
  "cmp -s '$PLUGIN_ROOT/base/bin/check-schema-names.mjs' '$moved/.inspire/bin/check-schema-names.mjs' && cmp -s '$PLUGIN_ROOT/base/bin/oxlint-escape-hatches.mjs' '$moved/.inspire/bin/oxlint-escape-hatches.mjs'"

fixture_cleanup "$work"
summary
