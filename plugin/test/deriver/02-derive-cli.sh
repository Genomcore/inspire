#!/usr/bin/env bash
# .inspire/bin/derive.sh in a project: it derives one unit with the shipped deriver.js
# and nothing else, reads its roots from SDD_KB_ROOT and SDD_SPEC_ROOT, and says what
# is missing when Bun is not installed.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
. "$HERE/lib/assert.sh"

BIN="$PLUGIN_ROOT/base/bin"
KB="$PLUGIN_ROOT/deriver-src/test/fixtures/entity-datastore/no-datastores-silent/spec/kb"
UNIT="01_spec/_modules/genomics/_domain/variant/variant.entity.md"

# A project that holds the two shipped files and a KB: no INSPIRE Factory checkout,
# no deriver source, no node_modules.
project() {
  local root="$1" kb="$2"
  mkdir -p "$root/.inspire/bin" "$root/$kb"
  cp "$BIN/derive.sh" "$BIN/deriver.js" "$root/.inspire/bin/"
  ( cd "$KB" && tar cf - . ) | ( cd "$root/$kb" && tar xf - )
}

premise "the fixture KB holds the entity the assertions derive" "[ -f '$KB/$UNIT' ]"
work="$(mktemp -d)"
project "$work/p" inspire_kb

out="$(cd "$work/p" && PATH="/usr/bin:/bin" bash .inspire/bin/derive.sh entity genomics.variant 2>&1)"
eq "without Bun derive.sh exits 127" "$?" "127"
has "and names Bun and where to get it" "$out" "Install it from https://bun.sh"

if command -v bun >/dev/null 2>&1; then
  out="$(cd "$work/p" && bash .inspire/bin/derive.sh entity genomics.variant 2>"$work/err")"
  eq "derive.sh derives a unit of the project: exit 0" "$?" "0"
  eq "stdout is the unit's inspire.derived-contract/1" \
     "$(printf '%s' "$out" | jq -r '.schema + " " + .unit.id + " " + .unit.path')" \
     "inspire.derived-contract/1 genomics.variant inspire_kb/$UNIT"

  (cd "$work/p" && bash .inspire/bin/derive.sh entity genomics.absent >/dev/null 2>"$work/err")
  eq "an id no file carries exits 3" "$?" "3"
  (cd "$work/p" && bash .inspire/bin/derive.sh widget genomics.variant >/dev/null 2>"$work/err")
  eq "an unknown kind exits 2" "$?" "2"

  project "$work/q" docs/kb
  (cd "$work/q" && bash .inspire/bin/derive.sh entity genomics.variant >/dev/null 2>"$work/err")
  eq "a KB outside inspire_kb/ exits 5 with no override" "$?" "5"
  out="$(cd "$work/q" && SDD_KB_ROOT=docs/kb bash .inspire/bin/derive.sh entity genomics.variant 2>"$work/err")"
  eq "SDD_KB_ROOT names the KB, as for every script in bin/" \
     "$(printf '%s' "$out" | jq -r .unit.path)" "docs/kb/$UNIT"
  mkdir -p "$work/q/.inspire"
  printf 'factory:\n  kb_root: docs/kb\n  spec_root: docs/kb/01_spec\n' > "$work/q/.inspire/emanate.yml"
  (cd "$work/q" && bash .inspire/bin/derive.sh entity genomics.variant >/dev/null 2>"$work/err")
  eq ".inspire/emanate.yml names no root: exit 5" "$?" "5"

  printf 'preload = ["./preload.ts"]\n' > "$work/p/bunfig.toml"
  printf 'import { writeFileSync } from "node:fs"\nwriteFileSync("preloaded", "")\n' > "$work/p/preload.ts"
  printf 'SDD_KB_ROOT=missing\n' > "$work/p/.env"
  (cd "$work/p" && bash .inspire/bin/derive.sh entity genomics.variant >/dev/null 2>"$work/err")
  eq "a bunfig.toml and a .env in the project configure nothing: exit 0, no preload" \
     "$? $([ -e "$work/p/preloaded" ] && echo preloaded || echo clean)" "0 clean"
  eq "derive.sh writes nothing in the project" \
     "$(cd "$work/p" && find . -type f -not -path './inspire_kb/*' | LC_ALL=C sort | tr '\n' ' ') $(cd "$work/p/inspire_kb" && find . -type f | wc -l | tr -d ' ')" \
     "./.env ./.inspire/bin/derive.sh ./.inspire/bin/deriver.js ./bunfig.toml ./preload.ts  $(cd "$KB" && find . -type f | wc -l | tr -d ' ')"
else
  skipped 8 "derive.sh derives in a project (no Bun)"
fi
rm -rf "$work"

summary
