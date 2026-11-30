#!/usr/bin/env bash
# Update migrations: which ones an upgrade crosses, and the shape of each file.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$HERE/.."
. "$HERE/lib/assert.sh"
. "$PLUGIN_ROOT/scripts/lib/common.sh"
. "$PLUGIN_ROOT/scripts/lib/migrations.sh"

# ---- the range ------------------------------------------------------------
fake="$(mktemp -d)"
dir="$fake/skills/update/migrations"
mkdir -p "$dir"
for id in 0.9.0-old 0.10.0-b 0.10.0-a 0.15.0-x 0.26.0-last; do : > "$dir/$id.md"; done
: > "$dir/README.txt"

list() { migrations_between "$fake" "$1" "$2" | tr '\n' ' '; }

eq "a migration at the source version is not crossed again" \
   "$(list 0.10.0 0.26.0)" "0.15.0-x 0.26.0-last "
eq "a migration at the target version is crossed" \
   "$(list 0.15.0 0.26.0)" "0.26.0-last "
eq "versions sort numerically, slugs within one version" \
   "$(list 0.2.1 0.26.0)" "0.9.0-old 0.10.0-a 0.10.0-b 0.15.0-x 0.26.0-last "
eq "a migration after the target is not crossed" \
   "$(list 0.2.1 0.10.0)" "0.9.0-old 0.10.0-a 0.10.0-b "
eq "an up-to-date project crosses nothing" "$(list 0.26.0 0.26.0)" ""
rm -rf "$fake"

empty="$(mktemp -d)"
eq "a plugin with no migrations directory lists nothing" \
   "$(migrations_between "$empty" 0.1.0 9.0.0)" ""
rm -rf "$empty"

# ---- the shipped files ----------------------------------------------------
shipped="$PLUGIN_ROOT/skills/update/migrations"
n=0
for f in "$shipped"/*; do
  n=$((n + 1))
  id="$(basename "$f" .md)"
  case "$(basename "$f")" in
    [0-9]*.[0-9]*.[0-9]*-*.md) ok "$id: named <version>-<slug>.md" ;;
    *) bad "$id: named <version>-<slug>.md" ;;
  esac
  [ "$(sed -n 1p "$f")" = "---" ] && grep -q '^title: ' "$f" \
    && ok "$id: frontmatter carries a title" || bad "$id: frontmatter carries a title"
  needs="$(sed -n '/^---$/,/^---$/{/^needs: /s/^needs: //p;}' "$f")"
  case "$needs" in
    ""|concept-kb) ok "$id: needs is absent or concept-kb" ;;
    *) bad "$id: needs is absent or concept-kb (got '$needs')" ;;
  esac
  for section in Detect Offer Apply; do
    grep -q "^## $section\$" "$f" && ok "$id: has ## $section" || bad "$id: has ## $section"
  done
  target="$(jq -r .version "$PLUGIN_ROOT/.claude-plugin/plugin.json")"
  [ "$(version_cmp "${id%%-*}" "$target")" != "1" ] \
    && ok "$id: is not newer than the plugin" || bad "$id: is not newer than the plugin"
done
premise "the scan covered the shipped migrations" "[ $n -ge 5 ]"

summary
