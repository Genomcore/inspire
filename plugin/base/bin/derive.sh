#!/usr/bin/env bash
# .inspire/bin/derive.sh
#
# Derives the contract of one unit: what INSPIRE Factory builds the unit from.
# The contract, its claims and the refusal classes are specified in
# .claude/skills/_references/derived-contract.md.
#
# Usage:
#   .inspire/bin/derive.sh <kind> <id>
#   .inspire/bin/derive.sh <kind> --file <path>
#
# <kind> is entity, action, screen, component, pattern, layout, bundle, process
# or store. Run it from the repository root. SDD_KB_ROOT and SDD_SPEC_ROOT name
# the knowledge base and the specification, as for every script here.
#
# It writes nothing. Stdout is the contract as JSON; stderr is the report.
# Exit code: 0 derived · 2 usage · 3 unit not found · 4 refused · 5 roots
# missing · 127 Bun is not installed.
#
# The deriver is deriver.js, beside this script. It runs on Bun, with no
# dependency to install. A bunfig.toml or .env in the project configures nothing
# in it.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

if ! command -v bun >/dev/null 2>&1; then
  echo "derive.sh: Bun is not installed, and the deriver runs on it. Install it from https://bun.sh and run this again." >&2
  exit 127
fi

exec bun --config=/dev/null --no-env-file "$SCRIPT_DIR/deriver.js" derive "$@"
