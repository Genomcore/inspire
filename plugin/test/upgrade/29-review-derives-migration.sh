#!/usr/bin/env bash
# The 0.30.1 update migration finds the units the review now reports as errors. Its
# detection is the bash block of its own `## Detect`, run here as the update runs it:
# from the root of a project whose .inspire/bin and inspire_kb are in place.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
BIN="$PLUGIN_ROOT/base/bin"
FIXTURES="$BIN/test/fixtures/derive-refusals"
MIGRATION="$PLUGIN_ROOT/skills/update/migrations/0.30.1-review-derives.md"
. "$HERE/lib/assert.sh"

T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
awk '/^## Detect$/{d=1} d && /^```bash$/{b=1; next} b && /^```$/{exit} b' "$MIGRATION" > "$T/detect.sh"
premise "the migration's Detect holds a bash block" "[ -s '$T/detect.sh' ] && bash -n '$T/detect.sh'"

project() {
  local p="$T/$1"
  mkdir -p "$p/.inspire"
  cp -R "$BIN" "$p/.inspire/bin"
  cp -R "$FIXTURES/$1/spec/kb" "$p/inspire_kb"
  printf '%s' "$p"
}
detect() { ( cd "$1" && bash "$T/detect.sh" ); }

if ! command -v bun >/dev/null 2>&1; then
  skipped 9 "no Bun"
  summary
  exit 0
fi

p="$(project action-behavior-mixed)"
out="$(detect "$p" 2>/dev/null)"; code=$?
eq "a project with a refused accepted action: detection exits 0" "$code" 0
has "and prints the refusal as a JSON line" "$out" '"OS-A2:'
check "every line it prints is an error finding" \
  "printf '%s\n' \"\$out\" | jq -e -s 'length > 0 and all(.severity == \"error\" and .rule == \"derive-refusals\")' >/dev/null"

p="$(project accepted-entity-unreadable-frontmatter)"
out="$(detect "$p" 2>/dev/null)"
has "a unit whose frontmatter does not parse is found too" "$out" "its frontmatter could not be read"

p="$(project clean)"
out="$(detect "$p" 2>&1)"; code=$?
eq "a clean project: detection exits 0" "$code" 0
eq "and prints nothing, so there is nothing to do" "$out" ""

mkdir -p "$T/tools"
for t in jq yq git awk sed grep find sort cat dirname basename mktemp rm tr wc head env bash; do
  q="$(command -v "$t" 2>/dev/null)" && ln -s "$q" "$T/tools/$t"
done
p="$(project action-behavior-mixed)"
err="$(cd "$p" && PATH="$T/tools" bash "$T/detect.sh" 2>&1 >/dev/null)"; code=$?
out="$(cd "$p" && PATH="$T/tools" bash "$T/detect.sh" 2>/dev/null)"
eq "without Bun, detection exits 127, so the migration stays pending" "$code" 127
has "and says Bun is missing" "$err" "Bun is not installed"
eq "and prints no finding that could read as nothing to do" "$out" ""

summary
