#!/usr/bin/env bash
#
# plugin/scripts/migrations.sh — the pending update migrations of a project, for
# /inspire:update and /inspire:migrate. The rules live in lib/migrations.sh.
#
# Usage:
#   migrations.sh pending    --project-root PATH        # the pending ids, in order
#   migrations.sh add        --project-root PATH ID...  # add ids to the pending file
#   migrations.sh settle     --project-root PATH ID...  # drop ids from the pending file
#   migrations.sh concept-kb                            # every id with needs: concept-kb
#
# stdout: one id per line. exit: 0 ok · 1 bad usage or unwritable file.

set -uo pipefail

SCRIPT_DIR="$(cd -P "$(dirname "$0")" && pwd -P)"
PLUGIN_ROOT="$(cd -P "$SCRIPT_DIR/.." && pwd -P)"
. "$SCRIPT_DIR/lib/common.sh"
. "$SCRIPT_DIR/lib/migrations.sh"

usage() {
  sed -n '6,10p' "$0" | sed 's/^# \{0,1\}//' >&2
  exit 1
}

[ $# -ge 1 ] || usage
command="$1"
shift

project_root=""
if [ "${1:-}" = "--project-root" ]; then
  [ $# -ge 2 ] || usage
  project_root="$2"
  shift 2
fi

case "$command" in
  pending)
    [ -n "$project_root" ] && [ $# -eq 0 ] || usage
    migrations_pending "$PLUGIN_ROOT" "$project_root"
    ;;
  add)
    [ -n "$project_root" ] && [ $# -ge 1 ] || usage
    migrations_add "$PLUGIN_ROOT" "$project_root" "$@"
    ;;
  settle)
    [ -n "$project_root" ] && [ $# -ge 1 ] || usage
    migrations_settle "$project_root" "$@"
    ;;
  concept-kb)
    [ -z "$project_root" ] && [ $# -eq 0 ] || usage
    migrations_needing_concept_kb "$PLUGIN_ROOT"
    ;;
  *)
    usage
    ;;
esac
