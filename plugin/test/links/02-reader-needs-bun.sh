#!/usr/bin/env bash
# The deriver reads every link, and it runs on Bun. A script that reads links says so
# and stops when Bun is missing, and never reads a file as holding no link.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
BIN="$PLUGIN_ROOT/base/bin"
. "$HERE/lib/assert.sh"

T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/p/inspire_kb/01_spec" "$T/tools"
printf '# A\n\nSee [gone](gone.md) and [[wiki]].\n' > "$T/p/inspire_kb/01_spec/a.md"
# Every tool the scripts need but Bun, so only Bun is missing.
for t in jq yq git awk sed grep find sort cat dirname basename mktemp rm tr wc head env bash; do
  p="$(command -v "$t" 2>/dev/null)" && ln -s "$p" "$T/tools/$t"
done
no_bun() { ( cd "$T/p" && PATH="$T/tools" SDD_KB_ROOT=inspire_kb "$@" ); }

premise "Bun is hidden from the scripts under test" "! PATH='$T/tools' command -v bun"

if command -v bun >/dev/null 2>&1; then
  out="$(cd "$T/p" && SDD_KB_ROOT=inspire_kb bash "$BIN/links-resolve.sh" 2>&1 >/dev/null)"
  has "with Bun, links-resolve reports the broken link" "$out" "gone.md"
  has "and the wikilink" "$out" "[[wiki]]"
else
  skipped 2 "no Bun"
fi

for rule in links-resolve.sh screen-coherence.sh store-coherence.sh stack-prose.sh spec-identity.sh derive-refusals.sh review.sh; do
  err="$(no_bun bash "$BIN/$rule" 2>&1 >/dev/null)"; code=$?
  eq "without Bun, $rule stops with exit 127" "$code" 127
  has "$rule names Bun" "$err" "missing required tool: bun"
  has "$rule says how to install it" "$err" "https://bun.sh/install"
done

err="$(no_bun bash "$PLUGIN_ROOT/scripts/migrate-links.sh" --count 2>&1 >/dev/null)"; code=$?
eq "without Bun, migrate-links stops with exit 127" "$code" 127
has "and names Bun" "$err" "Bun is not installed"

# A rule that reads no link does not need Bun.
err="$(no_bun bash "$BIN/no-todos.sh" 2>&1 >/dev/null)"; code=$?
check "without Bun, a rule that reads no link still runs" "[ $code -ne 127 ]"

summary
