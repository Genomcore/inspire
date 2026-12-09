#!/usr/bin/env bash
# The deriver: the file shipped as base/bin/deriver.js against its source in
# deriver-src/, and against a fresh build and the source's own tests when Bun is present.
# The types are checked only when deriver-src/ has its development dependencies installed:
# this file never installs them, so it needs no registry.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
. "$HERE/lib/assert.sh"

SRC="$PLUGIN_ROOT/deriver-src"
BUILT="$PLUGIN_ROOT/base/bin/deriver.js"
BUILD="$PLUGIN_ROOT/scripts/build-deriver.sh"

# --- the shipped copy ------------------------------------------------------
premise "the source and the shipped file exist" "[ -f '$SRC/src/deriver.ts' ] && [ -f '$BUILT' ]"
eq "the shipped file names the hash of the source it was built from" \
   "$(sed -n 's|^// source-sha256: ||p' "$BUILT")" "$(bash "$BUILD" --source-hash)"
check "the shipped file names the Bun that built it" "grep -Eq '^// bun: [0-9]+\.[0-9]+\.[0-9]+' '$BUILT'"
# git's output is captured under && so a git that cannot run fails the check.
check "no node_modules is tracked under deriver-src/" \
  "tracked=\"\$(git -C '$PLUGIN_ROOT' ls-files -- deriver-src)\" && [ -n \"\$tracked\" ] \
   && ! printf '%s\n' \"\$tracked\" | grep >/dev/null node_modules"
check "the source declares no runtime dependency" "jq -e '.dependencies == null' '$SRC/package.json' >/dev/null"

# --- a fresh build, and the source's tests ---------------------------------
BUILD_LABEL="a fresh build of deriver-src equals the shipped file"
TEST_LABEL="the source's own tests pass"
TYPES_LABEL="the source passes tsc --noEmit"
if command -v bun >/dev/null 2>&1; then
  out="$(mktemp -d)"
  if [ "$(bun --version)" = "$(sed -n 's|^// bun: ||p' "$BUILT")" ]; then
    if bash "$BUILD" --out "$out/deriver.js" >"$out/log" 2>&1; then
      check "$BUILD_LABEL" "cmp -s '$out/deriver.js' '$BUILT'"
    else
      bad "$BUILD_LABEL (the build failed: $(tail -n 3 "$out/log" | tr '\n' ' '))"
    fi
  else
    skip "$BUILD_LABEL (this Bun is $(bun --version), the file was built by $(sed -n 's|^// bun: ||p' "$BUILT"))"
  fi
  if ( cd "$SRC" && bun test ) >"$out/test.log" 2>&1; then
    ok "$TEST_LABEL"
  else
    bad "$TEST_LABEL ($(grep -E ' fail$|^\(fail\)' "$out/test.log" | head -n 3 | tr '\n' ' '))"
  fi
  if [ -x "$SRC/node_modules/.bin/tsc" ]; then
    if ( cd "$SRC" && bun run typecheck ) >"$out/types.log" 2>&1; then
      ok "$TYPES_LABEL"
    else
      bad "$TYPES_LABEL ($(grep -E 'error TS' "$out/types.log" | head -n 3 | tr '\n' ' '))"
    fi
  else
    skip "$TYPES_LABEL (run bun install in plugin/deriver-src first)"
  fi
  PATH="/usr/bin:/bin" bash "$BUILD" --out "$out/none.js" >"$out/log" 2>&1
  eq "without Bun the build stops with exit 2 and writes nothing" "$? $([ -e "$out/none.js" ] && echo written || echo none)" "2 none"
  rm -rf "$out"
else
  skip "$BUILD_LABEL (no Bun)"
  skip "$TEST_LABEL (no Bun)"
  skip "$TYPES_LABEL (no Bun)"
  skip "without Bun the build stops with exit 2 and writes nothing (no Bun to hide)"
fi

summary
