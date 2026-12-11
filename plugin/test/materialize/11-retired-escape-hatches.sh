#!/usr/bin/env bash
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$HERE/.."
REPO="$(cd -P "$HERE/../.." && pwd -P)"
SCRIPT="$PLUGIN_ROOT/scripts/materialize.sh"
. "$HERE/lib/assert.sh"
. "$HERE/lib/fixtures.sh"

work="$(mktemp -d)"
proj="$(fixture_from_tag v0.15.0 "$work" "$REPO")"
premise "the 0.15.0 project ships the ratchet" "[ -f '$proj/.inspire/bin/escape-hatch-ratchet.sh' ]"

config='{ "scope": ["source/src"], "extensions": ["ts"], "patterns": [{ "id": "as-any", "regex": "as any", "ceiling": 0 }] }'
printf '%s\n' "$config" > "$proj/.escape-hatches.json"

dry="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
check "a dry run warns about .escape-hatches.json" \
  "printf '%s' \"\$dry\" | jq -r '.warnings[]' | grep >/dev/null '^.escape-hatches.json is no longer read'"

out="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "the update warns about .escape-hatches.json" \
  "printf '%s' \"\$out\" | jq -r '.warnings[]' | grep >/dev/null '^.escape-hatches.json is no longer read'"
check "the warning points at the lint config" \
  "printf '%s' \"\$out\" | jq -r '.warnings[]' | grep >/dev/null 'no-restricted-disable'"
eq "the update leaves .escape-hatches.json as it was" "$(cat "$proj/.escape-hatches.json")" "$config"
check "the update deletes the ratchet" "[ ! -e '$proj/.inspire/bin/escape-hatch-ratchet.sh' ]"

rm -f "$proj/.escape-hatches.json"
again="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "no warning once the file is gone" \
  "! printf '%s' \"\$again\" | jq -r '.warnings[]' | grep >/dev/null 'escape-hatches'"

premise "the project resolves the nestjs profile" \
  "yq --front-matter=extract '.profiles[]' '$proj/inspire_kb/00_bootstrap/stack.md' | grep -x >/dev/null nestjs"
mkdir -p "$proj/source"
printf '%s\n' '{ "rules": { "typescript/no-explicit-any": "error" } }' > "$proj/source/.oxlintrc.json"

dry="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
check "a dry run warns that the oxlint config lacks the escape-hatch plugin" \
  "printf '%s' \"\$dry\" | jq -r '.warnings[]' | grep >/dev/null '^source/.oxlintrc.json lacks the escape-hatch plugin'"

out="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "the update warns that the oxlint config lacks the escape-hatch plugin" \
  "printf '%s' \"\$out\" | jq -r '.warnings[]' | grep >/dev/null '^source/.oxlintrc.json lacks the escape-hatch plugin'"
check "the warning names the pre-PR hook" \
  "printf '%s' \"\$out\" | jq -r '.warnings[]' | grep 'lacks the escape-hatch plugin' | grep >/dev/null 'pre-PR hook'"
check "the warning gives the plugin's path from the config" \
  "printf '%s' \"\$out\" | jq -r '.warnings[]' | grep 'lacks the escape-hatch plugin' | grep -F >/dev/null '\"../.inspire/bin/oxlint-escape-hatches.mjs\" in jsPlugins'"
check "the update installs the plugin in .inspire/bin" \
  "cmp -s '$PLUGIN_ROOT/base/bin/oxlint-escape-hatches.mjs' '$proj/.inspire/bin/oxlint-escape-hatches.mjs'"

printf '%s\n' '{ "jsPlugins": ["./oxlint-escape-hatches.mjs"], "rules": {
  "escape-hatches/require-reason": "error",
  "escape-hatches/no-restricted-disable": ["error", ["typescript/no-explicit-any"]],
  "escape-hatches/no-double-cast": "error" } }' > "$proj/source/.oxlintrc.json"
copied="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "a config that loads a copy in the package still warns" \
  "printf '%s' \"\$copied\" | jq -r '.warnings[]' | grep >/dev/null '^source/.oxlintrc.json lacks the escape-hatch plugin'"
check "the warning says to delete the copy" \
  "printf '%s' \"\$copied\" | jq -r '.warnings[]' | grep 'lacks the escape-hatch plugin' | grep >/dev/null 'take it out of jsPlugins and delete it'"
eq "a config warns once, whatever it lacks" \
  "$(printf '%s' "$copied" | jq -r '.warnings[]' | grep -c '^source/.oxlintrc.json lacks the escape-hatch plugin')" 1

printf '%s\n' '{ "jsPlugins": ["../.inspire/bin/oxlint-escape-hatches.mjs"], "rules": {
  "escape-hatches/require-reason": "error",
  "escape-hatches/no-restricted-disable": ["error", ["typescript/no-explicit-any"]],
  "escape-hatches/no-double-cast": "error" } }' > "$proj/source/.oxlintrc.json"
installed="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" 2>/dev/null)"
check "no warning once the config loads the plugin from .inspire/bin with its three rules" \
  "! printf '%s' \"\$installed\" | jq -r '.warnings[]' | grep >/dev/null 'escape-hatch'"

# At the project root the entry starts with ./: oxlint reads ".inspire/bin/…" as a package
# name and fails to load it, so a warning without ./ would break the lint it fixes.
yq --front-matter=process -i '.source_root = "."' "$proj/inspire_kb/00_bootstrap/stack.md"
printf '%s\n' '{ "rules": {} }' > "$proj/.oxlintrc.json"
rooted="$("$SCRIPT" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$proj" --dry-run 2>/dev/null)"
check "a config at the project root is told to list the plugin by ./.inspire/bin" \
  "printf '%s' \"\$rooted\" | jq -r '.warnings[]' | grep '^\(\./\)\{0,1\}\.oxlintrc.json lacks the escape-hatch plugin' | grep -F >/dev/null '\"./.inspire/bin/oxlint-escape-hatches.mjs\" in jsPlugins'"

fixture_cleanup "$work"
summary
