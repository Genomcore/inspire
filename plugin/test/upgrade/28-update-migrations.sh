#!/usr/bin/env bash
# Update migrations: which ones an upgrade crosses, and the shape of each file.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
REPO="$(cd -P "$HERE/../.." && pwd -P)"
PLUGIN_ROOT="$HERE/.."
. "$HERE/lib/assert.sh"
. "$HERE/lib/fixtures.sh"
. "$PLUGIN_ROOT/scripts/lib/common.sh"
. "$PLUGIN_ROOT/scripts/lib/migrations.sh"

# ---- the range ------------------------------------------------------------
fake="$(mktemp -d)"
dir="$fake/skills/update/migrations"
mkdir -p "$dir"
for id in 0.9.0-old 0.10.0-b 0.10.0-a 0.15.0-x 0.26.0-last; do : > "$dir/$id.md"; done
printf -- '---\ntitle: X\nneeds: concept-kb\n---\n' > "$dir/0.15.0-x.md"
printf -- '---\ntitle: A\n---\n\nneeds: concept-kb\n' > "$dir/0.10.0-a.md"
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
eq "only a frontmatter needs: concept-kb counts" \
   "$(migrations_needing_concept_kb "$fake")" "0.15.0-x"

# ---- the pending file -----------------------------------------------------
proj="$(mktemp -d)"
pending="$proj/.inspire/migrations-pending"
eq "no pending file, nothing pending" "$(migrations_pending "$fake" "$proj")" ""
migrations_write_pending "$fake" "$proj" 0.10.0 0.26.0
eq "the crossed migrations are stored" "$(tr '\n' ' ' < "$pending")" "0.15.0-x 0.26.0-last "
printf '0.9.0-old\ngone-0.1.0\n' >> "$pending"
eq "pending and crossed merge in order, and an id with no file is dropped" \
   "$(migrations_to_offer "$fake" "$proj" 0.15.0 0.26.0 | tr '\n' ' ')" "0.9.0-old 0.15.0-x 0.26.0-last "
eq "an up-to-date project still offers what is pending" \
   "$(migrations_to_offer "$fake" "$proj" 0.26.0 0.26.0 | tr '\n' ' ')" "0.9.0-old 0.15.0-x 0.26.0-last "
migrations_settle "$proj" 0.15.0-x
eq "settling removes the id" "$(migrations_pending "$fake" "$proj" | tr '\n' ' ')" "0.9.0-old 0.26.0-last "
migrations_settle "$proj" 0.9.0-old 0.26.0-last gone-0.1.0
check "settling the last id removes the file" "[ ! -e '$pending' ]"
migrations_settle "$proj" 0.9.0-old
eq "settling with no file is a no-op" "$?" "0"
migrations_write_pending "$fake" "$proj" 0.26.0 0.26.0
check "nothing to store writes no file" "[ ! -e '$pending' ]"
rm -rf "$proj"

# ---- the CLI --------------------------------------------------------------
CLI="$PLUGIN_ROOT/scripts/migrations.sh"
proj="$(mktemp -d)"; mkdir -p "$proj/.inspire"
printf '0.26.0-react-start-up-query\n0.24.0-e2e-template-database\n' > "$proj/.inspire/migrations-pending"
eq "cli: pending lists in order" "$(bash "$CLI" pending --project-root "$proj" | tr '\n' ' ')" \
   "0.24.0-e2e-template-database 0.26.0-react-start-up-query "
bash "$CLI" settle --project-root "$proj" 0.24.0-e2e-template-database
eq "cli: settle drops the id" "$(cat "$proj/.inspire/migrations-pending")" "0.26.0-react-start-up-query"
has "cli: concept-kb lists the shipped ones" "$(bash "$CLI" concept-kb | tr '\n' ' ')" "0.15.0-heading-keys"
bash "$CLI" settle --project-root "$proj" >/dev/null 2>&1
eq "cli: settle with no id is a usage error" "$?" "1"
bash "$CLI" add --project-root "$proj" 0.15.0-heading-keys 0.26.0-react-start-up-query gone-0.1.0
eq "cli: add merges in order, once, and drops an id with no file" \
   "$(tr '\n' ' ' < "$proj/.inspire/migrations-pending")" "0.15.0-heading-keys 0.26.0-react-start-up-query "
fresh="$(mktemp -d)"
bash "$CLI" add --project-root "$fresh" $(bash "$CLI" concept-kb)
eq "cli: add creates the file, as /inspire:migrate does when it moves the KB" \
   "$(bash "$CLI" pending --project-root "$fresh" | tr '\n' ' ')" "$(bash "$CLI" concept-kb | tr '\n' ' ')"
rm -rf "$fresh"
rm -rf "$proj" "$fake"

# ---- an update cut off after the lock -------------------------------------
MZ="$PLUGIN_ROOT/scripts/materialize.sh"
target="$(jq -r .version "$PLUGIN_ROOT/.claude-plugin/plugin.json")"
FIXTURE_WORK="$(mktemp -d)"
# The tag is spelled out: run.sh greps these call sites for what to pre-build.
FIXTURE_BASE="$(fixture_from_tag v0.25.0 "$FIXTURE_WORK" "$REPO")"
fixture_require "$FIXTURE_BASE" v0.25.0
p="$(mktemp -d)/proj"; mkdir -p "$p" && cp -R "${FIXTURE_BASE:?}/." "$p/"
crossed="$(migrations_between "$PLUGIN_ROOT" 0.25.0 "$target" | tr '\n' ' ')"
premise "0.25.0 crosses at least one migration" "[ -n '$crossed' ]"

bash "$MZ" --mode update --dry-run --plugin-root "$PLUGIN_ROOT" --project-root "$p" \
  --source-root source --prototype-root prototype >/dev/null 2>&1
check "a dry run writes no pending file" "[ ! -e '$p/.inspire/migrations-pending' ]"

out="$(bash "$MZ" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$p" \
  --source-root source --prototype-root prototype 2>/dev/null)"
eq "update moves the lock" "$(jq -r .inspire_version "$p/.inspire.lock")" "$target"
eq "update stores the crossed migrations" "$(tr '\n' ' ' < "$p/.inspire/migrations-pending")" "$crossed"
eq "update's JSON lists them" "$(printf '%s' "$out" | jq -r '.migrations|join(" ")') " "$crossed"

out="$(bash "$MZ" --mode plan --plugin-root "$PLUGIN_ROOT" --project-root "$p" 2>/dev/null)"
eq "after the cut, the plan still offers them" "$(printf '%s' "$out" | jq -r '.migrations|join(" ")') " "$crossed"
out="$(bash "$MZ" --mode update --plugin-root "$PLUGIN_ROOT" --project-root "$p" \
  --source-root source --prototype-root prototype 2>/dev/null)"
eq "a second update keeps them" "$(printf '%s' "$out" | jq -r '.migrations|join(" ")') " "$crossed"

for id in $crossed; do bash "$CLI" settle --project-root "$p" "$id"; done
out="$(bash "$MZ" --mode plan --plugin-root "$PLUGIN_ROOT" --project-root "$p" 2>/dev/null)"
eq "once settled, nothing is offered" "$(printf '%s' "$out" | jq -r '.migrations|length')" "0"
rm -rf "$(dirname "$p")"; fixture_cleanup "$FIXTURE_WORK"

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
