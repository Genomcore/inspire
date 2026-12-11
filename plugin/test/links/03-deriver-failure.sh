#!/usr/bin/env bash
# A deriver that fails is never a file with no links. Each rule that reads links
# stops with exit 2 and says why, and the review fails, instead of passing a KB it
# never read: a cycle and a broken link stay findings.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
BIN="$PLUGIN_ROOT/base/bin"
. "$HERE/lib/assert.sh"

if ! command -v bun >/dev/null 2>&1; then
  skipped 15 "no Bun"
  summary
  exit 0
fi

T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
cp -R "$BIN/test/fixtures/acyclic-deps/md-cycle/spec" "$T/p"
printf '# Note\n\nSee [gone](gone.md).\n' > "$T/p/kb/01_spec/note.md"
mkdir -p "$T/broken"
printf '#!/bin/sh\necho "deriver crashed" >&2\nexit 1\n' > "$T/broken/bun"
chmod +x "$T/broken/bun"

run() { ( cd "$T/p" && SDD_KB_ROOT=kb SDD_SPEC_ROOT=kb/01_spec "$@" ); }
crashing() { ( cd "$T/p" && PATH="$T/broken:$PATH" SDD_KB_ROOT=kb SDD_SPEC_ROOT=kb/01_spec "$@" ); }

out="$(run bash "$BIN/acyclic-deps.sh" 2>&1 >/dev/null)"; code=$?
premise "with a working deriver, acyclic-deps reports the cycle" "[ $code -eq 1 ] && printf '%s' \"\$out\" | grep -q cycle"
out="$(run bash "$BIN/links-resolve.sh" 2>&1 >/dev/null)"; code=$?
premise "with a working deriver, links-resolve reports the broken link" "[ $code -eq 1 ] && printf '%s' \"\$out\" | grep -q gone.md"

for rule in acyclic-deps.sh links-resolve.sh; do
  err="$(crashing bash "$BIN/$rule" 2>&1 >/dev/null)"; code=$?
  eq "when the deriver fails, $rule stops with exit 2" "$code" 2
  has "$rule says the deriver could not read the links" "$err" "the deriver could not read the links of"
  has "$rule says it gives no verdict" "$err" "without a verdict"
done

out="$(crashing env SDD_REVIEW_RULES="acyclic-deps.sh links-resolve.sh" bash "$BIN/review.sh" 2>&1)"; code=$?
eq "the review exits 2 when its rules could not read the links" "$code" 2
has "and says its rules could not run" "$out" "review: FAIL — one or more rules could not run"
has "and names the rule that gave no verdict" "$out" "review: acyclic-deps.sh stopped without a verdict (exit 2)"
check "and never reports a pass" "! printf '%s' \"\$out\" | grep -q 'review: PASS'"

# The pre-commit hook runs the review on the staged specs. When the review could not
# read them, the commit is blocked with the reason, never let through as clean.
G="$T/g"
mkdir -p "$G/.inspire" "$G/.claude/inspire"
cp -R "$BIN" "$G/.inspire/bin"
cp -R "$PLUGIN_ROOT/base/hooks" "$G/.claude/inspire/hooks"
cp -R "$T/p/kb" "$G/inspire_kb"
( cd "$G" && git init -q && git add -A ) >/dev/null 2>&1
err="$(cd "$G" && PATH="$T/broken:$PATH" bash .claude/inspire/hooks/pre-commit.sh "git commit -m x" 2>&1 >/dev/null)"; code=$?
eq "when the review could not read the staged specs, pre-commit blocks (exit 2)" "$code" 2
has "pre-commit says the review could not check them" "$err" "pre-commit: blocked — the review could not check the staged specs (exit 2)"
has "and shows what the review said" "$err" "the deriver could not read the links of"
err="$(cd "$G" && bash .claude/inspire/hooks/pre-commit.sh "git commit -m x" 2>&1 >/dev/null)"; code=$?
eq "with a working deriver, pre-commit blocks on the cycle as a finding" "$code" 2
has "and names it" "$err" "cycle"

summary
