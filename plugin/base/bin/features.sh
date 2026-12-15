#!/usr/bin/env bash
# .inspire/bin/features.sh
#
# Lists the features of the specification, and finds them by text: the place to
# look for a feature to build, or for a goal to add.
#
# Usage:
#   .inspire/bin/features.sh [--json] [TEXT…]
#
# With no text it lists every feature (`*.feature.md`) under the specification,
# by id; with a text, those whose id or title holds it, in any case. Several
# words are one text. A feature under `_migration/` and a template are never
# listed. Run it from the repository root. SDD_KB_ROOT and SDD_SPEC_ROOT name
# the knowledge base and the specification, as for every script here.
#
# Stdout is one line per feature, `{id}  {title}  [{priority}]  {state}`, with
# `none` for a priority or state the feature does not write; nothing when no
# feature matches. With --json it is a JSON list of {id, title, path, priority,
# state}, null for one not written. It writes nothing.
# Exit code: 0 listed (also when none matches) · 5 specification root
# missing · 127 Bun is not installed.
#
# The deriver is deriver.js, beside this script. It runs on Bun, with no
# dependency to install. A bunfig.toml or .env in the project configures nothing
# in it.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

if ! command -v bun >/dev/null 2>&1; then
  echo "features.sh: Bun is not installed, and the deriver runs on it. Install it from https://bun.sh and run this again." >&2
  exit 127
fi

format=--lines
if [ "${1:-}" = "--json" ]; then
  format=
  shift
fi

exec bun --config=/dev/null --no-env-file "$SCRIPT_DIR/deriver.js" project features ${format:+"$format"} "$@"
