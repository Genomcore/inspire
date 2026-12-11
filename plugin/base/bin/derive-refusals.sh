#!/usr/bin/env bash
# .inspire/bin/derive-refusals.sh
#
# Derives the contract of every unit in scope and reports each refusal. The
# contract is what INSPIRE Factory builds a unit from, so a unit that is refused
# here is refused there, before a run starts. The deriver (deriver.js, on Bun) is
# the one implementation of each OS-* class of
# `.claude/skills/_references/derived-contract.md`: no other rule reports one for
# an entity, an action or a screen. The OS-F* classes are review's own, because a
# use-case file is not a unit.
#
# A refusal is an ERROR on a unit INSPIRE Factory would build: lifecycle
# `accepted` or `stable`, which for a catalog entry is the state `to-extract` or
# `implemented`. On any other unit it is a WARNING, so a draft can be committed
# while it is written.
#
# Each finding names the class, what is wrong and the remedy:
#   {class}: {message} — remedy: {remedy}
#
# Usage:
#   derive-refusals.sh [scope]     scope: a directory or a file under the spec root
#
# Exit: 0 no error · 1 at least one error · 127 a tool is missing.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127

RULE="derive-refusals"
SCOPE="$(sdd_scope_intersect "${1:-}" "$SDD_SPEC_ROOT")"
[ -n "$SCOPE" ] || exit 0

REFUSALS="$(mktemp -t sdd-refusals.XXXXXX)"
trap 'rm -f "$REFUSALS"' EXIT

if ! sdd_deriver refusals "$SCOPE" > "$REFUSALS"; then
  sdd_finding error "$RULE" "$SCOPE" "the deriver could not read the units in scope, so none was derived"
  exit 1
fi

# One jq for every refusal. A unit that could not be derived at all carries no
# class: its message is the deriver's error. Such a unit, and one whose frontmatter
# does not parse, is an error whatever its lifecycle, which nobody could read.
jq -c --arg rule "$RULE" '
  (.frontmatter_error // "") as $unreadable
  | (if .class == "" or $unreadable != "" or .lifecycle == "accepted" or .lifecycle == "stable" then "error" else "warning" end) as $severity
  | .class as $class
  | (if $class == "" then "the unit could not be derived: " + .message
     elif (.message | startswith($class + ":")) then .message
     else $class + ": " + .message end) as $message
  | {severity: $severity, rule: $rule, target: (if .target == "" then .path else .target end),
     message: ($message
       + (if $unreadable == "" then "" else " (its frontmatter could not be read, so its lifecycle is unknown: " + $unreadable + ")" end)
       + (if .remedy == "" then "" else " — remedy: " + .remedy end))}' "$REFUSALS" >&2

grep -q '"lifecycle":"\(accepted\|stable\)"\|"class":""\|"frontmatter_error":"[^"]' "$REFUSALS" && exit 1
exit 0
