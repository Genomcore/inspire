#!/usr/bin/env bash
# An update warns a NestJS project whose package.json does not run check-schema-names.mjs,
# which the NestJS skill gates, and stops warning once the lint script runs it. While it
# warns, it runs the shipped check once on the package's src/ and lists the duplicate
# class names to rename first, or says in one line that it could not list them.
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
  "warnings \"\$dry\" | grep >/dev/null '^source/package.json does not run check-schema-names.mjs'"

out="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "the update warns that package.json does not run the schema-name check" \
  "warnings \"\$out\" | grep >/dev/null '^source/package.json does not run check-schema-names.mjs'"
check "the warning names where to copy it from" \
  "warnings \"\$out\" | grep 'does not run check-schema-names.mjs' | grep >/dev/null 'inspire-code-nestjs/references/'"
check "the update copies the check into the skill" \
  "[ -f '$proj/.claude/skills/inspire-code-nestjs/references/check-schema-names.mjs' ]"

if command -v node >/dev/null 2>&1; then
  eq "the warning lists the duplicate class name with its files" \
    "$(warnings "$out" | grep "$LISTED" | sed 's/.*: //')" \
    "AddressRequest is declared in source/src/billing/address.dto.ts, source/src/shipping/address.dto.ts."
  check "a listed duplicate gives no could-not-list line" "! warnings \"\$out\" | grep >/dev/null '$UNLISTED'"

  printf '%s\n' 'export class ShippingAddressRequest {}' > "$proj/source/src/shipping/address.dto.ts"
  unique="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
  premise "the gate still warns with no duplicates" \
    "warnings \"\$unique\" | grep >/dev/null 'does not run check-schema-names.mjs'"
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
    "warnings \"\$nonode\" | grep >/dev/null 'does not run check-schema-names.mjs'"
  eq "without node one line says the duplicates could not be listed" \
    "$(warnings "$nonode" | grep -c "$UNLISTED")" 1
  check "the line names why" "warnings \"\$nonode\" | grep '$UNLISTED' | grep >/dev/null '(node is not on PATH)'"
else
  skipped 3 "node or docker in /usr/bin or /bin cannot be hidden from PATH"
fi

printf '%s\n' '{ "scripts": { "lint": "oxlint && node check-schema-names.mjs" } }' > "$proj/source/package.json"
installed="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "no warning once the lint script runs the check" \
  "! warnings \"\$installed\" | grep >/dev/null 'check-schema-names\|DTO class names'"

fixture_cleanup "$work"
summary
