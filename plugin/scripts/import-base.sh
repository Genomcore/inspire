#!/usr/bin/env bash
# Import the development team's coding rules (the base, Genomcore/inspire-skills) into
# INSPIRE's stack skills. Maintainer tool: it ships nothing to a project.
#
#   import-base.sh [--dry-run] [--stack <id>]... [--skills <dir>] <inspire-skills checkout>
#
# Every stack in import-base.json runs in one invocation; --stack narrows the run to the
# named stacks, for a pilot. Stacks differ only in that configuration, never in this code.
#
# A base section lives in the INSPIRE file it belongs to, between two marker comments:
#
#   <!-- base:start nestjs/testing/SKILL.md#Assertions/Never these matchers sha256:<hash> -->
#   …the base section, with the stack's greenfield table applied…
#   <!-- base:end -->
#
# The key is the stack's base folder, the file in the base and the section's heading path:
# `file#H2` for a `##` section (its heading and the prose before its first `###`),
# `file#H2/H3` for a `###` under it, `file#` for the text before the first `##` (front
# matter dropped), and `file` alone for the whole file (front matter dropped). A `####` or
# deeper heading stays inside its section. Headings inside fenced blocks are not headings.
# A start marker with no hash is a new zone: the run fills it. Only this tool writes
# between the markers; the hash is how it sees a hand edit.
#
# For each stack, the run:
#   - fills every zone with its base section, after the greenfield table;
#   - reports a zone whose key the base no longer has (orphan), a zone whose key is
#     excluded, a base section with neither a zone nor an exclusion (unmapped), a zone
#     whose text matches a `forbid` pattern of the configuration, an exclusion or a
#     greenfield entry the base no longer has (stale), and, on a run of every stack, a
#     base folder that no stack maps and no `exclude_folders` entry names;
#   - fails, writing nothing to any stack, when a zone's text no longer matches its hash
#     or a marker is malformed.
# A zone listed under a `guards` entry of the configuration sits next to an INSPIRE
# decision outside the markers. When its text changes, the summary names it with the
# decision, so the pull request that carries the import is reviewed where the base can
# contradict INSPIRE; that is information for the reviewer, not a failure. A guard on a
# key no zone has is reported as stale.
# The run never merges anything: its output is meant for a pull request a person reviews.
# It writes `base: inspire-skills@<sha>` into every run stack's SKILL.md front matter only
# when nothing was reported for any of them; otherwise `base:` stays where it was.
#
# Exit: 0 clean; 1 something reported (zones written, `base:` not moved); 2 refused
# (hand edit, malformed marker, bad configuration or usage), nothing written.
# Needs bash 3.2+, awk, jq, git.
set -uo pipefail
export LC_ALL=C

HERE="$(cd -P "$(dirname "$0")" && pwd -P)"
. "$HERE/lib/common.sh" || { echo "import-base.sh: cannot read lib/common.sh" >&2; exit 2; }
. "$HERE/../base/bin/_lib.sh" || { echo "import-base.sh: cannot read the plugin library" >&2; exit 2; }

CONFIG="$HERE/import-base.json"
SKILLS="$HERE/../base/skills"
DRY=0
ONLY=""
BASE=""

usage() { echo "usage: import-base.sh [--dry-run] [--stack <id>]... [--skills <dir>] <inspire-skills checkout>" >&2; exit 2; }
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --stack) [ $# -ge 2 ] || usage; ONLY="$ONLY $2"; shift ;;
    --skills) [ $# -ge 2 ] || usage; SKILLS="$2"; shift ;;
    --config) [ $# -ge 2 ] || usage; CONFIG="$2"; shift ;;
    -h|--help) usage ;;
    -*) usage ;;
    *) [ -z "$BASE" ] || usage; BASE="$1" ;;
  esac
  shift
done
[ -n "$BASE" ] || usage
[ -d "$BASE" ] || { echo "import-base.sh: $BASE is not a directory" >&2; exit 2; }
[ -d "$SKILLS" ] || { echo "import-base.sh: $SKILLS is not a directory" >&2; exit 2; }
[ -f "$CONFIG" ] || { echo "import-base.sh: no configuration at $CONFIG" >&2; exit 2; }
command -v jq >/dev/null 2>&1 || { echo "import-base.sh: needs jq" >&2; exit 2; }
SHA="$(git -C "$BASE" rev-parse --short=7 HEAD 2>/dev/null)" \
  || { echo "import-base.sh: $BASE is not a git checkout" >&2; exit 2; }
[ -z "$(git -C "$BASE" status --porcelain 2>/dev/null)" ] \
  || { echo "import-base.sh: $BASE has uncommitted changes; import a commit, not a working tree" >&2; exit 2; }

T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT

# ---- configuration ---------------------------------------------------------------------
# Every greenfield entry and every exclusion carries a reason; an entry without one is a
# configuration error, not a default.
if ! jq -e '
    (.stacks | type == "array" and length > 0)
    and all(.stacks[]; (.stack|type=="string") and (.base|type=="string") and (.skill|type=="string")
      and all((.greenfield // [])[]; (.from|type=="string") and (.from|length>0) and (.to|type=="string") and (.reason|type=="string") and (.reason|length>0))
      and all((.exclude // [])[]; (.key|type=="string") and (.reason|type=="string") and (.reason|length>0))
      and all((.guards // [])[]; (.keys|type=="array") and (.keys|length>0) and all(.keys[]; type=="string") and (.decision|type=="string") and (.decision|length>0)))
    and all((.forbid // [])[]; (.pattern|type=="string") and (.reason|type=="string") and (.reason|length>0))
    and all((.exclude_folders // [])[]; (.folder|type=="string") and (.reason|type=="string") and (.reason|length>0))
  ' "$CONFIG" >/dev/null 2>&1; then
  echo "import-base.sh: $CONFIG is not valid: every stack needs stack, base and skill; every greenfield entry from, to and reason; every exclusion key and reason; every forbid pattern and reason; every excluded folder folder and reason; every guard keys and decision" >&2
  exit 2
fi
jq -r '.stacks[] | [.stack, .base, .skill] | @tsv' "$CONFIG" > "$T/stacks.tsv"
jq -r '(.forbid // [])[] | .pattern' "$CONFIG" > "$T/forbid.txt"
if [ -n "$ONLY" ]; then
  for s in $ONLY; do
    awk -F'\t' -v s="$s" '$1 == s { f = 1 } END { exit !f }' "$T/stacks.tsv" \
      || { echo "import-base.sh: no stack '$s' in $CONFIG" >&2; exit 2; }
  done
  awk -F'\t' -v only="$ONLY" 'BEGIN { n = split(only, a, " "); for (i = 1; i <= n; i++) keep[a[i]] = 1 } $1 in keep' \
    "$T/stacks.tsv" > "$T/stacks.run"
else
  cp "$T/stacks.tsv" "$T/stacks.run"
fi

# ---- base sections ---------------------------------------------------------------------
# sections <base root> <stack folder> → key<TAB>abs file<TAB>first line<TAB>last line, one
# row per key. Trailing blank lines are not part of a section.
SECTIONS_AWK="${SDD_AWK_FENCE_FUNCS}"'
  function title(line) { sub(/^#+[ \t]+/, "", line); sub(/[ \t]+#+[ \t]*$/, "", line); sub(/[ \t]+$/, "", line); return line }
  function close_section(end) {
    if (cur == "") return
    while (end >= cstart && blank[end]) end--
    if (end >= cstart) printf "%s\t%s\t%d\t%d\n", cur, FILENAME, cstart, end
    cur = ""
  }
  FNR == 1 {
    if (NR > 1) { close_section(lastline); if (bodystart) printf "%s\t%s\t%d\t%d\n", rel, prevfile, bodystart, lastnb }
    rel = substr(FILENAME, length(root) + 2); prevfile = FILENAME
    fm = ($0 == "---"); h2 = ""; cur = ""; bodystart = 0; lastnb = 0; split("", blank)
    if (fm) { lastline = FNR; next }
    cur = rel "#"; cstart = FNR
  }
  fm { if ($0 == "---") { fm = 0; cur = rel "#"; cstart = FNR + 1 } lastline = FNR; next }
  {
    blank[FNR] = ($0 ~ /^[ \t]*$/)
    if (!blank[FNR]) { lastnb = FNR; if (!bodystart) bodystart = FNR }
    lastline = FNR
    if (sdd_fence($0) || sdd_in_fence()) next
    if ($0 ~ /^## /)  { close_section(FNR - 1); h2 = title($0); cur = rel "#" h2; cstart = FNR }
    else if ($0 ~ /^### /) { close_section(FNR - 1); cur = rel "#" h2 "/" title($0); cstart = FNR }
  }
  END { if (NR) { close_section(lastline); if (bodystart) printf "%s\t%s\t%d\t%d\n", rel, prevfile, bodystart, lastnb } }
'
sections() {
  local root="$1" dir="$2" files
  files="$(cd "$root" && find "$dir" -type f -name '*.md' | sort)"
  [ -n "$files" ] || return 0
  # One awk per file keeps the fence state from leaking across files.
  printf '%s\n' "$files" | while IFS= read -r f; do
    awk -v root="$root" "$SECTIONS_AWK" "$root/$f"
  done
}

# ---- INSPIRE markers -------------------------------------------------------------------
# markers <skill dir> → abs file<TAB>start line<TAB>end line<TAB>key<TAB>hash, or a line
# starting with ERROR for a malformed marker.
MARKERS_AWK="${SDD_AWK_FENCE_FUNCS}"'
  FNR == 1 { if (open) { printf "ERROR\t%s:%d: base:start with no base:end\n", prevfile, ostart } open = 0; prevfile = FILENAME; split("", fence_reset) }
  {
    if (!open && (sdd_fence($0) || sdd_in_fence())) next
    if ($0 ~ /^<!-- base:start .* -->$/) {
      if (open) { printf "ERROR\t%s:%d: base:start inside the zone opened at line %d\n", FILENAME, FNR, ostart; next }
      m = $0; sub(/^<!-- base:start /, "", m); sub(/ -->$/, "", m)
      h = ""
      if (match(m, / sha256:[0-9a-f]+$/)) { h = substr(m, RSTART + 8); m = substr(m, 1, RSTART - 1) }
      if (h != "" && length(h) != 64) { printf "ERROR\t%s:%d: hash is not a sha256\n", FILENAME, FNR; next }
      if (m == "") { printf "ERROR\t%s:%d: base:start with no key\n", FILENAME, FNR; next }
      open = 1; ostart = FNR; okey = m; ohash = h; next
    }
    if ($0 == "<!-- base:end -->") {
      if (!open) { printf "ERROR\t%s:%d: base:end with no base:start\n", FILENAME, FNR; next }
      printf "%s\t%d\t%d\t%s\t%s\n", FILENAME, ostart, FNR, okey, ohash
      open = 0; next
    }
    if ($0 ~ /^<!-- base:/) printf "ERROR\t%s:%d: not a base marker: %s\n", FILENAME, FNR, $0
  }
  END { if (open) printf "ERROR\t%s:%d: base:start with no base:end\n", prevfile, ostart }
'
markers() {
  find "$1" -type f -name '*.md' | sort | while IFS= read -r f; do awk "$MARKERS_AWK" "$f"; done
}

# ---- greenfield table ------------------------------------------------------------------
# Literal replacement, in configuration order: no regex, so an entry means what it says.
GREEN_AWK='
  BEGIN { n = 0; while ((getline l < pairs) > 0) { split(l, p, "\t"); n++; from[n] = p[1]; to[n] = p[2] } }
  {
    line = $0
    for (i = 1; i <= n; i++) {
      out = ""; rest = line
      while ((k = index(rest, from[i])) > 0) { out = out substr(rest, 1, k - 1) to[i]; rest = substr(rest, k + length(from[i])) }
      line = out rest
    }
    print line
  }
'

# ---- run -------------------------------------------------------------------------------
REFUSED=0
REPORTED=0
: > "$T/refusals"; : > "$T/writes"
sumline() { printf '%s\n' "$*" >> "$T/summary"; }
: > "$T/summary"

# A base folder that no stack maps and no exclusion names is a stack INSPIRE has not
# decided on: reported, so a new stack in the base is never skipped in silence. A run
# narrowed with --stack does not judge the other folders.
if [ -z "$ONLY" ]; then
  { cut -f2 "$T/stacks.tsv"; jq -r '(.exclude_folders // [])[] | .folder' "$CONFIG"; } | sort -u > "$T/known-folders"
  (cd "$BASE" && find . -mindepth 1 -maxdepth 1 -type d ! -name '.*' | sed 's|^\./||' | sort) > "$T/base-folders"
  comm -23 "$T/base-folders" "$T/known-folders" > "$T/new-folders"
  if [ -s "$T/new-folders" ]; then
    sumline "base folders with no stack and no exclusion: $(grep -c '' "$T/new-folders")"
    sed 's|^|  unmapped folder |' "$T/new-folders" >> "$T/summary"
    REPORTED=1
  fi
fi

while IFS="$(printf '\t')" read -r stack folder skill; do
  sd="$SKILLS/$skill"
  W="$T/work/$stack"; mkdir -p "$W"
  [ -d "$sd" ] || { echo "ERROR $stack: no skill $sd" >> "$T/refusals"; REFUSED=1; continue; }
  [ -d "$BASE/$folder" ] || { echo "ERROR $stack: no folder $folder in the base" >> "$T/refusals"; REFUSED=1; continue; }

  jq -r --arg s "$stack" '.stacks[] | select(.stack == $s) | (.greenfield // [])[] | [.from, .to] | @tsv' "$CONFIG" > "$W/green.tsv"
  jq -r --arg s "$stack" '.stacks[] | select(.stack == $s) | (.exclude // [])[] | .key' "$CONFIG" > "$W/exclude.txt"
  jq -r --arg s "$stack" '.stacks[] | select(.stack == $s) | (.guards // [])[] | .decision as $d | .keys[] | [., $d] | @tsv' "$CONFIG" > "$W/guards.tsv"

  sections "$BASE" "$folder" > "$W/sections.tsv"
  dups="$(cut -f1 "$W/sections.tsv" | sort | uniq -d)"
  if [ -n "$dups" ]; then
    printf '%s\n' "$dups" | sed "s|^|ERROR $stack: the base has two sections with the key |" >> "$T/refusals"; REFUSED=1; continue
  fi
  markers "$sd" > "$W/markers.tsv"
  if grep '^ERROR' "$W/markers.tsv" >/dev/null; then
    grep '^ERROR' "$W/markers.tsv" | sed "s|^ERROR\t|ERROR $stack: |" >> "$T/refusals"; REFUSED=1; continue
  fi
  dupm="$(cut -f4 "$W/markers.tsv" | sort | uniq -d)"
  if [ -n "$dupm" ]; then
    printf '%s\n' "$dupm" | sed "s|^|ERROR $stack: two zones with the key |" >> "$T/refusals"; REFUSED=1; continue
  fi

  # Hand edits: a zone's text must still hash to what the last run wrote.
  n=0
  while IFS="$(printf '\t')" read -r f s e key hash; do
    n=$((n + 1))
    [ -n "$hash" ] || continue
    if [ "$e" -gt $((s + 1)) ]; then sed -n "$((s + 1)),$((e - 1))p" "$f" > "$W/zone.$n"; else : > "$W/zone.$n"; fi
    [ "$(sha256_of "$W/zone.$n")" = "$hash" ] \
      || { echo "ERROR $stack: ${f#$SKILLS/}:$s: the zone $key was edited by hand" >> "$T/refusals"; REFUSED=1; }
  done < "$W/markers.tsv"

  # Coverage. A whole-file zone or a whole-file exclusion covers every section of its file.
  awk -F'\t' -v pre="$folder/" '
    FILENAME ~ /exclude.txt$/ { ex[$0] = 1; next }
    FILENAME ~ /markers.tsv$/ { mk[$4] = 1; next }
    {
      key = $1; file = key; sub(/#.*$/, "", file)
      if (key in ex || key in mk) next
      if (index(key, "#") && (file in ex || file in mk)) next
      if (!index(key, "#")) next          # a whole file needs no zone of its own
      print key
    }
  ' "$W/exclude.txt" "$W/markers.tsv" "$W/sections.tsv" > "$W/unmapped"
  awk -F'\t' '
    FILENAME ~ /sections.tsv$/ { have[$1] = 1; next }
    FILENAME ~ /exclude.txt$/ { ex[$0] = 1; next }
    { if ($4 in ex) print "excluded\t" $4; else if (!($4 in have)) print "orphan\t" $4 }
  ' "$W/sections.tsv" "$W/exclude.txt" "$W/markers.tsv" > "$W/orphans"
  awk -F'\t' 'FILENAME ~ /sections.tsv$/ { have[$1] = 1; next } !($0 in have) { print }' \
    "$W/sections.tsv" "$W/exclude.txt" > "$W/stale-exclusions"

  # Render every zone and rewrite its file into the work tree.
  changed=0; zones=0
  cut -f1 "$W/markers.tsv" | sort -u > "$W/files"
  while IFS= read -r f; do
    out="$W/out/${f#$SKILLS/}"; mkdir -p "$(dirname "$out")"
    : > "$W/plan"
    while IFS="$(printf '\t')" read -r mf s e key hash; do
      [ "$mf" = "$f" ] || continue
      zones=$((zones + 1))
      row="$(awk -F'\t' -v k="$key" '$1 == k { print; exit }' "$W/sections.tsv")"
      z="$W/new.$zones"
      if [ -n "$row" ] && ! grep -Fx -- "$key" "$W/exclude.txt" >/dev/null; then
        bf="$(printf '%s' "$row" | cut -f2)"; bs="$(printf '%s' "$row" | cut -f3)"; be="$(printf '%s' "$row" | cut -f4)"
        sed -n "${bs},${be}p" "$bf" | awk -v pairs="$W/green.tsv" "$GREEN_AWK" > "$z"
      else
        # Orphan or excluded: keep the text, so the report is a decision, not a loss.
        if [ "$e" -gt $((s + 1)) ]; then sed -n "$((s + 1)),$((e - 1))p" "$f" > "$z"; else : > "$z"; fi
      fi
      if [ -s "$T/forbid.txt" ]; then
        while IFS= read -r pat; do
          grep -nE -- "$pat" "$z" | sed "s|^|forbid\t$key\t|" >> "$W/forbidden"
        done < "$T/forbid.txt"
      fi
      h="$(sha256_of "$z")"
      [ "$h" = "$hash" ] || changed=$((changed + 1))
      printf '%d\t%d\t%s\t%s\t%s\n' "$s" "$e" "$key" "$h" "$z" >> "$W/plan"
      # A zone that matches the base differently from last time, next to an INSPIRE
      # decision about it: the pull request's reviewer reads the two together.
      if [ "$h" != "$hash" ]; then
        awk -F'\t' -v k="$key" '$1 == k { print "review\t" k "\t" $2 }' "$W/guards.tsv" >> "$W/review"
      fi
    done < "$W/markers.tsv"
    awk -F'\t' -v plan="$W/plan" '
      BEGIN { while ((getline l < plan) > 0) { split(l, p, "\t"); start[p[1]] = p[2]; key[p[1]] = p[3]; hash[p[1]] = p[4]; body[p[1]] = p[5] } }
      FNR in start {
        print "<!-- base:start " key[FNR] " sha256:" hash[FNR] " -->"
        while ((getline l < body[FNR]) > 0) print l
        close(body[FNR]); skip = start[FNR]; next
      }
      skip && FNR < skip { next }
      skip && FNR == skip { print; skip = 0; next }
      { print }
    ' "$f" > "$out"
    if ! cmp -s "$f" "$out"; then printf '%s\t%s\n' "$out" "$f" >> "$T/writes"; fi
  done < "$W/files"

  # A guard on a key no zone has guards nothing: reported, like a stale exclusion.
  awk -F'\t' 'FILENAME ~ /markers.tsv$/ { mk[$4] = 1; next } !($1 in mk) { print $1 }' \
    "$W/markers.tsv" "$W/guards.tsv" | sort -u > "$W/stale-guards"
  touch "$W/review"
  # A greenfield entry whose text the base no longer has does nothing: reported, so the
  # adaptation it stood for is looked at again instead of lapsing in silence.
  : > "$W/stale-greenfield"
  cut -f1 "$W/green.tsv" | while IFS= read -r from; do
    [ -n "$from" ] || continue
    grep -rF -- "$from" "$BASE/$folder" >/dev/null 2>&1 || printf '%s\n' "$from" >> "$W/stale-greenfield"
  done
  touch "$W/forbidden"
  nu=$(grep -c '' "$W/unmapped"); no=$(grep -c '' "$W/orphans"); nf=$(grep -c '' "$W/forbidden"); nx=$(grep -c '' "$W/stale-exclusions"); ng=$(grep -c '' "$W/stale-greenfield"); nsg=$(grep -c '' "$W/stale-guards"); nr=$(grep -c '' "$W/review")
  sumline "$stack ($skill): $zones zones, $changed changed, $(grep -c '' "$W/exclude.txt") excluded; $nu unmapped, $no orphan or excluded zones, $nf forbidden lines, $nx stale exclusions, $ng stale greenfield entries, $nsg stale guards; $nr changed zones to review against an INSPIRE decision"
  sed "s|^|  unmapped $folder/|;s|$folder/$folder/|$folder/|" "$W/unmapped" >> "$T/summary"
  awk -F'\t' '{ printf "  %s zone %s\n", ($1 == "orphan" ? "orphan" : "excluded"), $2 }' "$W/orphans" >> "$T/summary"
  awk -F'\t' '{ printf "  forbidden in %s, line %s\n", $2, $3 }' "$W/forbidden" >> "$T/summary"
  sed 's|^|  stale exclusion |' "$W/stale-exclusions" >> "$T/summary"
  sed 's|^|  stale greenfield entry |' "$W/stale-greenfield" >> "$T/summary"
  sed 's|^|  stale guard |' "$W/stale-guards" >> "$T/summary"
  awk -F'\t' '{ printf "  review %s: changed next to an INSPIRE decision: %s\n", $2, $3 }' "$W/review" >> "$T/summary"
  [ $((nu + no + nf + nx + ng + nsg)) -eq 0 ] || REPORTED=1
done < "$T/stacks.run"

if [ "$REFUSED" -ne 0 ]; then
  cat "$T/refusals" >&2
  echo "import-base.sh: refused; nothing written" >&2
  exit 2
fi

cat "$T/summary"

# base: moves only on a clean run, and to the same commit in every stack that ran.
if [ "$REPORTED" -eq 0 ]; then
  while IFS="$(printf '\t')" read -r stack folder skill; do
    f="$SKILLS/$skill/SKILL.md"
    [ -f "$f" ] || continue
    w="$(grep -F -- "$f" "$T/writes" | cut -f1)"
    src="${w:-$f}"
    out="$T/fm.$stack"
    # A first base: goes right under stack:, with the fields that say what the skill is.
    awk -v v="base: inspire-skills@$SHA" '
      NR == FNR { if (FNR == 1 && $0 == "---") f1 = 1; else if (f1 && $0 == "---") f1 = 0; else if (f1 && /^base:/) has = 1; next }
      FNR == 1 && $0 == "---" { fm = 1; print; next }
      fm && /^base:/ { print v; next }
      fm && /^stack:/ && !has { print; print v; has = 1; next }
      fm && $0 == "---" { if (!has) print v; has = 1; fm = 0; print; next }
      { print }
    ' "$src" "$src" > "$out"
    if ! cmp -s "$f" "$out"; then
      grep -vF -- "$f" "$T/writes" > "$T/writes.new"; mv "$T/writes.new" "$T/writes"
      printf '%s\t%s\n' "$out" "$f" >> "$T/writes"
    fi
  done < "$T/stacks.run"
  echo "base: inspire-skills@$SHA"
else
  echo "base: not moved (see the reports above)"
fi

if [ "$DRY" -eq 1 ]; then
  echo "dry run: $(grep -c '' "$T/writes") files would change"
else
  while IFS="$(printf '\t')" read -r from to; do cat "$from" > "$to"; done < "$T/writes"
  echo "$(grep -c '' "$T/writes") files written"
fi
[ "$REPORTED" -eq 0 ] || exit 1
exit 0
