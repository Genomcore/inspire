#!/usr/bin/env bash
#
# plugin/scripts/migrate-links.sh — rewrite every [[wikilink]] in a concept-layout
# knowledge base as a relative Markdown link to the target file (adr-markdown-links).
#
# The link step of /inspire:migrate: its own run, once migrate-kb.sh's moves are
# committed, so git records every move as a rename (adr-markdown-links D6).
#
# Usage:
#   migrate-links.sh [--kb DIR] [--dry-run] [--since REV] [--count]
#     --since REV   the commit before the KB moved, for a KB with no move record
#     --count       print how many wikilinks the KB holds outside code, and nothing else
#
# A link resolves through, in order: its path, mapped through the move record
# (01_spec/_migration/plan.tsv, else the renames `git diff -M` finds since the move);
# its path against the current files; the id index (lib/wikilinks.sh), which resolves
# a wikilink the way the validators did before 0.17.0, the screen id map
# (01_spec/_migration/id-map.json) included, so the link names the file they read;
# its target as a pre-move file name, mapped through the move record, where a name
# two files had resolves nothing.
#
# A wikilink no route resolves is settled without a person, since one left in the KB
# stops the Factory (D6): an id that names an artifact type gets its draft from the
# shipped template, and anything else becomes its text.
#
# A Markdown link that names nothing where it stands is rebased through the move record
# and the layout (D7); one it can neither rebase nor resolve becomes its text, so a
# migrated KB holds no broken link. A template is converted like any file, its
# placeholders mapped through the layout, and its links are never unlinked or listed
# as broken; nothing under 01_spec/_migration/ is touched.
#
# Output (stdout): the plan, one tab-separated line per step —
#   link <file> <line> <source> <wikilink> <markdown> ·
#   draft <file> <line> draft <wikilink> <markdown> · drafted <new file> <kind> ·
#   unlinked <file> <line> <link> <text> <why> ·
#   link <file> <line> rebased <old link> <new link> · note <text>
# In act mode the files are rewritten, the drafts written, and the plan is saved to
# 01_spec/_migration/links.tsv, when it changed anything.
#
# Exit: 0 converted (or nothing to do) · 1 refused (a layered KB, or moves git has not
# committed) · 2 usage · 127 Bun is missing.
#
# It leaves a link inside a code span or a fenced block as written, and no wikilink
# outside one. Which text is a link, and where it starts and ends, is the deriver's
# answer (base/bin/deriver.js, on Bun): this script parses no link itself. It reads git
# and never writes to it. bash 3.2 compatible.

set -uo pipefail

KB="inspire_kb"
DRY=0
COUNT=0
SINCE=""

usage() { sed -n '2,46p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --kb) KB="${2:?}"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --since) SINCE="${2:?}"; shift 2 ;;
    --count) COUNT=1; shift ;;
    -h|--help) usage ;;
    *) printf 'migrate-links: unknown argument: %s\n' "$1" >&2; exit 2 ;;
  esac
done

# The runtime library, pointed at this KB. The wikilink index names files by the normalized KB path, so the
# KB is normalized the same way.
HERE="$(cd -P "$(dirname "$0")" && pwd -P)"
{ . "$HERE/../base/bin/_lib.sh" && . "$HERE/lib/wikilinks.sh"; } || { printf 'migrate-links: cannot read the plugin library\n' >&2; exit 1; }
KB="$(sdd_scope_norm "$KB")"
SPEC="$KB/01_spec"
SDD_KB_ROOT="$KB"; SDD_SPEC_ROOT="$SPEC"
[ -d "$KB" ] || { printf 'migrate-links: no knowledge base at %s\n' "$KB" >&2; exit 1; }
command -v bun >/dev/null 2>&1 || {
  printf 'migrate-links: Bun is not installed. The deriver reads the links, and it runs on Bun.\n  install via: curl -fsSL https://bun.sh/install | bash   (or: brew install oven-sh/bun/bun)\n' >&2
  exit 127
}

WORK="$(mktemp -d -t inspire-links.XXXXXX)"
trap 'rm -rf "$WORK" "${WIKILINK_INDEX_FILE:-}" "${SDD_ENTITY_INDEX_FILE:-}"' EXIT
FILES="$WORK/files.txt"
# _migration/ holds what the migration could not place; no link there is converted,
# rebased or listed (D2).
find "$KB" -type f -name '*.md' | awk -v p="$KB/" '{ r = substr($0, length(p) + 1) } r !~ /(^|\/)_migration\// { print r }' \
  | LC_ALL=C sort > "$FILES"
# The links of every file, with the place of each: one deriver process for the KB.
SCAN="$WORK/scan.tsv"
sdd_deriver links --positions --root "$KB" --list "$FILES" > "$SCAN" || { printf 'migrate-links: the deriver could not read %s\n' "$KB" >&2; exit 1; }
# The deriver as a command awk runs for a text that is in no file yet.
DERIVER="bun --config=/dev/null --no-env-file '$(printf '%s' "$SDD_BIN_DIR/deriver.js" | sed "s/'/'\\\\''/g")'"

# Shared by the count and the conversion. Each file is read whole (RS is set to a byte
# a Markdown file never holds), so its bytes, the last newline included, survive.
read -r -d '' AWK_LIB <<'AWK'
function dir_of(p) { return match(p, /\/[^\/]*$/) ? substr(p, 1, RSTART - 1) : "" }
function join_path(d, t) { return (d == "" || substr(t, 1, 1) == "/") ? t : d "/" t }
function normpath(p,   n, a, s, i, k, r) {
  n = split(p, a, "/"); k = 0
  for (i = 1; i <= n; i++) {
    if (a[i] == "" || a[i] == ".") continue
    if (a[i] == ".." && k > 0 && s[k] != "..") { k--; continue }
    s[++k] = a[i]
  }
  r = ""; for (i = 1; i <= k; i++) r = r (i > 1 ? "/" : "") s[i]
  return r == "" ? "." : r
}
function relpath(p, start,   na, nb, a, b, i, c, r) {
  na = split(normpath(p), a, "/"); if (a[1] == ".") na = 0
  nb = split(normpath(start), b, "/"); if (b[1] == ".") nb = 0
  c = 0; while (c < na && c < nb && a[c + 1] == b[c + 1]) c++
  r = ""; for (i = c + 1; i <= nb; i++) r = r "../"
  for (i = c + 1; i <= na; i++) r = r a[i] "/"
  sub(/\/$/, "", r)
  return r == "" ? "." : r
}
function slurp(f,   t) { t = ""; RS = "\001"; getline t < f; close(f); return t }
# The deriver's rows for one text (`deriver.js links --positions`): `W line fm column
# length` for a wikilink it reads, `M line fm column length bracket target path` for a
# Markdown link to a KB path that is in no other link's text, and `C n`, the wikilinks
# it takes for code. Columns and lengths count bytes; bracket is where `](` starts in
# the link.
function unesc(s,   o, i, c) {
  o = ""
  while ((i = index(s, "\\")) > 0) { c = substr(s, i + 1, 1); o = o substr(s, 1, i - 1) (c == "t" ? "\t" : c); s = substr(s, i + 2) }
  return o s
}
function take(l,   a) {
  split(l, a, "\t")
  if (a[1] == "W") { NW++; WLN[NW] = a[2] + 0; WFM[NW] = a[3] + 0; WCOL[NW] = a[4] + 0; WLEN[NW] = a[5] + 0 }
  else if (a[1] == "M") {
    NM++; MLN[NM] = a[2] + 0; MCOL[NM] = a[4] + 0; MLEN[NM] = a[5] + 0; MMT[NM] = a[6] + 0
    MDEST[NM] = unesc(a[7]); MPATH[NM] = unesc(a[8])
  }
  else if (a[1] == "C") NCODE = a[2] + 0
}
# next_scan() — the rows of the next file of SCAN, which lists the KB in LIST order.
# slurp reads a file as one record, so the two readers of rows set the separator back.
function next_scan(   l) {
  NW = 0; NM = 0; NCODE = 0; RS = "\n"
  while ((getline l < SCAN) > 0) { take(l); if (substr(l, 1, 2) == "C\t") return }
}
# scan_text(t) — the rows of a text that is in no file yet.
function scan_text(t,   cmd, l) {
  NW = 0; NM = 0; NCODE = 0; RS = "\n"
  printf "%s", t > TMP; close(TMP)
  cmd = DERIVER " links --positions \047" TMP "\047"
  while ((cmd | getline l) > 0) take(l)
  close(cmd)
}
# wikilinks(t) — the wikilinks of t, from the rows read last: NL of them, each at LS
# (start) to LE (end, exclusive) on line LLN, inner text LIN, the line before it LPRE;
# LFM marks frontmatter.
function wikilinks(t,   n, k, base, w, line) {
  NL = 0; n = split(t, BL, "\n"); base = 0; w = 1
  for (k = 1; k <= n; k++) {
    line = BL[k]
    for (; w <= NW && WLN[w] == k; w++) {
      NL++; LS[NL] = base + WCOL[w]; LE[NL] = LS[NL] + WLEN[w]; LLN[NL] = k; LFM[NL] = WFM[w]
      LIN[NL] = substr(line, WCOL[w] + 2, WLEN[w] - 4); LPRE[NL] = substr(line, 1, WCOL[w] - 1)
    }
    base += length(line) + 1
  }
}
AWK

if [ "$COUNT" -eq 1 ]; then
  awk -F'\t' '$1 == "W" { c++ } END { print c + 0 }' "$SCAN"
  exit 0
fi

for l in 01_adr 02_modules 03_features 04_domain 05_screens; do
  if [ -d "$KB/$l" ]; then
    printf 'migrate-links: %s is on the layered layout. Run migrate-kb.sh and commit the moves first.\n' "$KB" >&2
    exit 1
  fi
done

# Moves not yet committed would land in one commit with the link edits, and git would
# lose them as renames (D6). The move plan, the link plan and the drafts an earlier
# conversion wrote are the converter's own files, so a second run before the commit
# is not refused.
uncommitted=""; git_note=""
if git -C "$KB" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  prefix="$(git -C "$KB" rev-parse --show-prefix)"
  OWN="$WORK/own.txt"; : > "$OWN"
  [ -f "$SPEC/_migration/links.tsv" ] && awk -F'\t' -v pre="$prefix" '
      $1 == "drafted" && (i = index($2, "/01_spec/")) { print pre substr($2, i + 1) }' "$SPEC/_migration/links.tsv" > "$OWN"
  uncommitted="$(GIT_OPTIONAL_LOCKS=0 git -C "$KB" -c core.quotepath=false status --porcelain --untracked-files=all -- . 2>/dev/null \
    | awk -v skip="${prefix}01_spec/_migration/" -v own="$OWN" '
        BEGIN { while ((getline l < own) > 0) OWNED[l] = 1 }
        { p = substr($0, 4); sub(/^.* -> /, "", p); gsub(/"/, "", p) }
        index(p, skip) == 1 || (p in OWNED) { next }
        substr($0, 1, 2) == "??" || substr($0, 1, 2) ~ /[RAD]/ { print "  " substr($0, 1, 2) " " p }')"
  if [ -n "$uncommitted" ] && [ "$DRY" -eq 0 ]; then
    printf 'migrate-links: %s has moves, additions or deletions git has not committed. Commit the moves on their own first (/inspire:migrate Step 3), then convert:\n%s\n' "$KB" "$(printf '%s\n' "$uncommitted" | head -10)" >&2
    exit 1
  fi
else
  git_note="the KB is not in a git work tree, so nothing checks that its moves are committed"
fi

# ── the move record: old <TAB> new, both relative to the KB ──────────────────
RENAMES="$WORK/renames.tsv"; : > "$RENAMES"
if [ -f "$SPEC/_migration/plan.tsv" ]; then
  # Plan paths carry the KB directory the migration ran with; the part before
  # /01_spec/ in a destination is that directory, whatever --kb says now.
  awk -F'\t' '
    ($1 == "move" || $1 == "unplaced") && (p = index($3, "/01_spec/")) {
      pre = substr($3, 1, p)
      if (index($2, pre) == 1) printf "%s\t%s\n", substr($2, length(pre) + 1), substr($3, length(pre) + 1)
    }' "$SPEC/_migration/plan.tsv" > "$RENAMES"
  record="01_spec/_migration/plan.tsv"
elif git -C "$KB" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if [ -z "$SINCE" ]; then
    # The last commit that touched a layered directory is the one that moved it away.
    moved="$(GIT_OPTIONAL_LOCKS=0 git -C "$KB" log -1 --format=%H -- 01_adr 02_modules 03_features 04_domain 05_screens 2>/dev/null)"
    [ -n "$moved" ] && SINCE="$moved^"
  fi
  if [ -n "$SINCE" ]; then
    # No rename limit: above it git stops pairing edited moves and lists them as D + A.
    GIT_OPTIONAL_LOCKS=0 git -C "$KB" -c core.quotepath=false -c diff.renameLimit=0 diff --name-status -M --relative "$SINCE" HEAD 2>/dev/null \
      | awk -F'\t' '$1 ~ /^R/ { printf "%s\t%s\n", $2, $3 }' > "$RENAMES"
    record="git renames since $SINCE"
  else
    record="none: no plan.tsv, and git history shows no layered directory"
  fi
else
  record="none: no plan.tsv, and the KB is not in a git work tree"
fi

wikilink_index

# Every path under the KB, so a Markdown link is checked without reading a directory,
# which awk cannot open.
ALLF="$WORK/all-files.txt"; ALLD="$WORK/all-dirs.txt"
find "$KB" -type f | awk -v p="$KB/" '{ print substr($0, length(p) + 1) }' > "$ALLF"
find "$KB" -type d | awk -v p="$KB/" '{ print ($0 == substr(p, 1, length(p) - 1)) ? "." : substr($0, length(p) + 1) }' > "$ALLD"

# draft_file <kind> <path> <id parts…> — an artifact's draft from its shipped template
# (adr-kb-structure D4), in its first state. Each identity placeholder is filled, and a
# link whose target does not exist (a placeholder, a sample) becomes its text, so the
# draft links nothing that is not there.
TEMPLATES="$HERE/../base/skills"
draft_file() {
  local kind="$1" dest="$2" a="$3" b="$4" c="$5" tpl
  case "$kind" in
    adr) tpl="$TEMPLATES/inspire-adr/templates/adr.template.md" ;;
    adr.rationale) tpl="$TEMPLATES/inspire-adr/templates/adr.rationale.template.md" ;;
    entity|action) tpl="$TEMPLATES/inspire-domain/templates/$kind.template.md" ;;
    screen) tpl="$TEMPLATES/inspire-screens/templates/screen.template.md" ;;
  esac
  local filled="$WORK/draft.md" places="$WORK/draft.scan"
  LC_ALL=C awk -v kind="$kind" -v a="$a" -v b="$b" -v c="$c" '
    function fill(s, from, to,   i, o) {
      o = ""; while ((i = index(s, from)) > 0) { o = o substr(s, 1, i - 1) to; s = substr(s, i + length(from)) }
      return o s
    }
    {
      l = $0
      if (kind ~ /^adr/) { title = a; gsub(/-/, " ", title); l = fill(fill(l, "{Title}", title), "{slug}", a) }
      else if (kind == "screen") {
        title = b; gsub(/-/, " ", title)
        l = fill(fill(fill(fill(fill(l, "{Screen Title}", title), "{face}", a), "{slug}", b), "{screen}", b), "{module}", "")
      }
      else l = fill(fill(fill(l, "{{MODULE}}", a), "{{ENTITY}}", b), "{{ACTION}}", c)
      print l
    }' "$tpl" > "$filled"
  sdd_deriver links --positions "$filled" > "$places"
  LC_ALL=C awk -v SCAN="$places" -v dir="$(dirname "$dest")" "$AWK_LIB"'
    function there(p,   q) {
      q = (substr(p, 1, 1) == "/") ? p : dir "/" p; gsub(/\047/, "\047\\\047\047", q)
      return system("test -e \047" q "\047") == 0
    }
    BEGIN { next_scan(); i = 1 }
    {
      res = ""; off = 0
      for (; i <= NM && MLN[i] == NR; i++) {
        st = MCOL[i]; tok = substr($0, st, MLEN[i]); bang = (substr(tok, 1, 1) == "!")
        if (MPATH[i] ~ /[{}]/ || !there(MPATH[i])) tok = substr(tok, bang + 2, MMT[i] - 2 - bang)
        res = res substr($0, off + 1, st - off - 1) tok; off = st + MLEN[i] - 1
      }
      print res substr($0, off + 1)
    }' "$filled" > "$dest"
}

# ── convert ──────────────────────────────────────────────────────────────────
OUT="$WORK/out"; mkdir -p "$OUT"
PLAN="$WORK/links.tsv"
CHANGED="$WORK/changed.tsv"; : > "$CHANGED"
STATS="$WORK/stats.tsv"
DRAFTS="$WORK/drafts.tsv"; : > "$DRAFTS"
# Byte semantics in every pass, so a span is masked and a file rewritten byte for byte.
# A path that starts with `/` resolves from the repository root (D2), passed to awk
# relative to the KB.
KB_ABS="$(cd "$KB" && pwd -P)"; ROOT_ABS="$(cd "$(sdd_repo_root)" && pwd -P)"
LC_ALL=C awk -v KB="$KB" -v LIST="$FILES" -v RENAMES="$RENAMES" -v INDEX="$WIKILINK_INDEX_FILE" \
    -v ALLF="$ALLF" -v ALLD="$ALLD" -v KB_ABS="$KB_ABS" -v ROOT_ABS="$ROOT_ABS" \
    -v OUT="$OUT" -v CHANGED="$CHANGED" -v STATS="$STATS" -v DRAFTS="$DRAFTS" \
    -v SCAN="$SCAN" -v TMP="$WORK/text.md" -v DERIVER="$DERIVER" "$AWK_LIB$WIKILINK_AWK_RESOLVE"'
  function exists(p,   r, x) { r = (getline x < (KB "/" p)); if (r >= 0) close(KB "/" p); return r >= 0 }
  # A path outside the KB, or absolute, is asked of the file system once. A draft this
  # run makes is there.
  function present(p,   q) {
    if ((p in FSET) || (p in DSET) || (p in DRAFTED)) return 1
    if (substr(p, 1, 1) != "/" && p !~ /^\.\.(\/|$)/) return 0
    if (!(p in OUTSIDE)) {
      q = (substr(p, 1, 1) == "/") ? p : KB "/" p; gsub(/\047/, "\047\\\047\047", q)
      OUTSIDE[p] = (system("test -e \047" q "\047") == 0)
    }
    return OUTSIDE[p]
  }
  # rebase(f, t) — t with each Markdown link that names nothing rebased (D7). The
  # links are the rows read last for t: frontmatter is read, code is not.
  function rebase(f, t,   n, k, i, out, line, res, off, s, ml, mt, rtok, ntok, d0, nd, inner, lead, w) {
    n = split(t, BL, "\n"); out = ""; i = 1
    for (k = 1; k <= n; k++) {
      line = BL[k]; res = ""; off = 0
      for (; i <= NM && MLN[i] == k; i++) {
        s = MCOL[i]; ml = MLEN[i]; mt = MMT[i]; rtok = substr(line, s, ml); ntok = rtok; d0 = MDEST[i]
        UNLINK = ""
        nd = rebased(f, d0, MPATH[i], k, rtok)
        if (nd != "") {
          inner = substr(rtok, mt + 2, ml - mt - 2); lead = match(inner, /[^ ]/) - 1
          w = (substr(inner, lead + 1, 1) == "<") ? "<" d0 ">" : d0
          ntok = substr(rtok, 1, mt + 1) substr(inner, 1, lead) nd substr(inner, lead + length(w) + 1) ")"
          printf "link\t%s/%s\t%d\trebased\t%s\t%s\n", KB, f, k, flat(rtok), flat(ntok)
        } else if (UNLINK != "") {
          ntok = md_text(rtok, mt)
          printf "unlinked\t%s/%s\t%d\t%s\t%s\t%s\n", KB, f, k, flat(rtok), flat(ntok), UNLINK
        }
        res = res substr(line, off + 1, s - off - 1) ntok; off = s + ml - 1
      }
      out = out (k > 1 ? "\n" : "") res substr(line, off + 1)
    }
    return out
  }
  # The text of the link token rtok, whose `](` is at p.
  function md_text(rtok, p) {
    if (substr(rtok, 1, 1) == "!") { rtok = substr(rtok, 2); p-- }
    return substr(rtok, 2, p - 2)
  }
  # No link points into _migration/ (D7): what the migration could not place stays there.
  function placed(p) { return p !~ /^01_spec\/_migration(\/|$)/ }
  # layered(p) — where the layout puts what the layered path p named (D7): a layered
  # directory goes to the concept directory that took its contents, its README to the
  # README of that directory when there is one, a subdirectory to the directory of its
  # module or face with any deeper path kept, and a screen index to its face _index.md.
  function layered(p,   n, s, d, i) {
    n = split(p, s, "/")
    if (s[1] == "01_adr") d = "01_spec/_adr"
    else if (s[1] == "02_modules" || s[1] == "03_features" || s[1] == "04_domain") d = "01_spec/_modules"
    else if (s[1] == "05_screens") d = "01_spec/_faces"
    else return ""
    if (n == 1) return d
    if (n == 2 && s[2] == "README.md") return present(d "/README.md") ? d "/README.md" : d
    if (s[1] == "01_adr" || index(s[2], ".")) return ""
    d = d "/" s[2]; i = 3
    if (s[1] == "03_features") d = d "/_features"
    else if (s[1] == "04_domain") d = d "/_domain"
    else if (s[1] == "05_screens" && (n == 3 || n == 4) && s[n] == "_index.md") return d "/_index.md"
    else if (s[1] == "05_screens" && n >= 3) { d = d "/_screens"; i = 4 }
    for (; i <= n; i++) d = d "/" s[i]
    return d
  }
  # nearest(c) — c where it exists; where c is a directory (its last segment has no
  # extension) that does not, the nearest directory on that path that does (D7). A file
  # or a placeholder gets no stand-in.
  function nearest(c,   b) {
    if (present(c)) return c
    if (placeholder(c)) return ""
    b = c; sub(/.*\//, "", b)
    if (index(b, ".")) return ""
    while (sub(/\/[^\/]*$/, "", c)) if (placed(c) && present(c)) return c
    return ""
  }
  # retired(old) — a file the migration retired: its move record took it to
  # _migration/retired/, or it is the surface roster or a layered theme file (D6).
  function retired(old,   b) {
    if ((old in REN) && REN[old] ~ /^01_spec\/_migration\/retired\//) return 1
    b = old; sub(/.*\//, "", b)
    return b == "surfaces.md" || b == "theme.md" || b == "theme.tokens.json"
  }
  # A template placeholder: braces or an ellipsis where a name belongs.
  function placeholder(t) { return t ~ /[{}]/ || index(t, "…") }
  function is_template(f) { return f ~ /(^|\/)(_template|[^\/]*\.template)\.md$/ }
  # rebased(f, written, path) — the new destination of a link that names nothing
  # where it stands, or "": then UNLINK holds why it becomes its text (retired,
  # placeholder, broken), or nothing when it stands as written.
  function rebased(f, written, path, ln, rtok,   abs, cur, src, old, nt, c, anchor) {
    UNLINK = ""
    abs = (substr(path, 1, 1) == "/")
    cur = normpath(abs ? ROOT "/" substr(path, 2) : join_path(dir_of(f), path))
    if (present(cur)) return ""
    if (!abs) {
      src = (f in BACK) ? BACK[f] : f
      old = normpath(join_path(dir_of(src), path)); nt = ""
      # A placeholder in a template names no file: it takes the layout, and is not checked.
      if (is_template(f) && placeholder(path)) {
        if ((c = layered(old)) == "" || (c = angle(relpath(c, dir_of(f)))) == written) return ""
        st["rebased"]++; return c
      }
      if ((old in REN) && placed(REN[old]) && present(REN[old])) nt = REN[old]
      else if ((c = layered(old)) != "" && (c = nearest(c)) != "") nt = c
      else if (old != cur && placed(old) && present(old)) nt = old
      else if ((old in DMAP) && !(old in DCLASH) && placed(DMAP[old]) && present(DMAP[old])) nt = DMAP[old]
      if (nt != "") {
        anchor = (match(written, /[#?]/)) ? substr(written, RSTART) : ""
        st["rebased"]++
        return angle(relpath(nt, dir_of(f)) anchor)
      }
      if (retired(old)) UNLINK = "retired"
    }
    # A template is not checked (D2): its placeholders name nothing yet. Anywhere else
    # a link that still names nothing becomes its text, so no broken link is left (D7).
    if (is_template(f)) return ""
    if (UNLINK == "") UNLINK = placeholder(written) ? "placeholder" : "broken"
    st["unlinked"]++; st["unlinked:" UNLINK]++
    return ""
  }
  # The index holds files outside the KB too; a KB link converts only to a KB file.
  function in_kb(p) {
    if (p == "" || index(p, KB "/") != 1) return ""
    p = substr(p, length(KB) + 2)
    return exists(p) ? p : ""
  }
  # raw is the target as the reader takes it: untrimmed, anchor included.
  function resolve(src, raw, target,   cand, seg, p) {
    if (index(target, "/")) {
      cand = normpath(join_path(dir_of((src in BACK) ? BACK[src] : src), target))
      if (cand !~ /\.md$/) cand = cand ".md"
      if ((cand in REN) && placed(REN[cand]) && exists(REN[cand])) { HOW = "moved-path"; return REN[cand] }
      if ((p = layered(cand)) != "" && exists(p)) { HOW = "moved-path"; return p }
      cand = normpath(join_path(dir_of(src), target))
      if (cand !~ /\.md$/) cand = cand ".md"
      if (placed(cand) && exists(cand)) { HOW = "path"; return cand }
    }
    if ((p = in_kb(wiki_resolve(raw))) != "" && placed(p)) { HOW = "id"; return p }
    seg = target; sub(/.*\//, "", seg); seg = tolower(seg); sub(/\.md$/, "", seg)
    if ((seg in STEM) && !(seg in STEMCLASH) && placed(STEM[seg]) && exists(STEM[seg])) { HOW = "moved-stem"; return STEM[seg] }
    return ""
  }
  # settle(src, target) — a wikilink no route resolves, settled without a person (D6).
  # An id that names an artifact type gets its draft: DRAFT is its path, recorded in
  # DRAFTS for the act run to create from the template. Anything else becomes its
  # text: DRAFT is "" and WHY says why.
  function settle(src, target,   t, c, n, s, m, f2, cand) {
    DRAFT = ""; WHY = ""; t = target
    if (placeholder(t)) { WHY = "placeholder"; return }
    cand = normpath(join_path(dir_of((src in BACK) ? BACK[src] : src), t))
    if (cand !~ /\.md$/) cand = cand ".md"
    if (retired(cand)) { WHY = "retired"; return }
    if (t ~ /^adr-[a-z0-9][a-z0-9-]*(\.rationale)?$/) {
      m = substr(t, 5); c = (m ~ /\.rationale$/); sub(/\.rationale$/, "", m)
      draft("adr", "01_spec/_adr/" m ".adr.md", m)
      draft("adr.rationale", "01_spec/_adr/" m ".adr.rationale.md", m)
      DRAFT = "01_spec/_adr/" m (c ? ".adr.rationale.md" : ".adr.md"); return
    }
    c = t; gsub(/::/, ".", c)
    if (c !~ /^[a-z0-9][a-z0-9_-]*(\.[a-z0-9][a-z0-9_-]*)+$/) { WHY = "no artifact type"; return }
    n = split(c, s, ".")
    if (n == 3 && exists("01_spec/_modules/" s[1] "/_domain/" s[2] "/" s[2] ".entity.md")) {
      DRAFT = "01_spec/_modules/" s[1] "/_domain/" s[2] "/" s[2] "." s[3] ".action.md"
      draft("action", DRAFT, s[1] "\t" s[2] "\t" s[3]); return
    }
    if (n != 2) { WHY = "no artifact type"; return }
    m = (("01_spec/_modules/" s[1]) in DSET); f2 = (("01_spec/_faces/" s[1]) in DSET)
    if (m && (index(t, "::") || !f2)) {
      DRAFT = "01_spec/_modules/" s[1] "/_domain/" s[2] "/" s[2] ".entity.md"
      draft("entity", DRAFT, s[1] "\t" s[2]); return
    }
    if (f2 && !index(t, "::") && !m) {
      DRAFT = "01_spec/_faces/" s[1] "/_screens/" s[2] ".screen.md"
      draft("screen", DRAFT, s[1] "\t" s[2]); return
    }
    WHY = (m && f2) ? "a module and a face share the name" : "no artifact type"
  }
  # One line per draft file, once, unless the file is already there.
  function draft(kind, p, ids) {
    if ((p in DRAFTED) || exists(p)) return
    DRAFTED[p] = 1; st["drafts"]++
    printf "%s\t%s\t%s\n", kind, p, ids > DRAFTS
  }
  function flat(s) { gsub(/[\t\n]/, " ", s); return s }
  function trim(s) { sub(/^[ \t\n\r]+/, "", s); sub(/[ \t\n\r]+$/, "", s); return s }
  # A destination with a space or a parenthesis goes in <…>, the CommonMark form.
  function angle(p) { return p ~ /[ ()]/ ? "<" p ">" : p }
  # A frontmatter link is a quoted YAML string (D3): inside quotes it is escaped for
  # them, and where it starts a value unquoted it gets double quotes of its own.
  function yaml(md, pre,   dq, sq, s) {
    s = pre; gsub(/\\./, "", s); dq = gsub(/"/, "", s) % 2; sq = gsub(/\047/, "", s) % 2
    if (sq) { gsub(/\047/, "\047\047", md); return md }
    if (!dq && pre !~ /(^|[:,[-])[ \t]*$/) return md
    s = ""; while (match(md, /[\\"]/)) { s = s substr(md, 1, RSTART - 1) "\\" substr(md, RSTART, 1); md = substr(md, RSTART + 1) }
    return dq ? s md : "\"" s md "\""
  }
  BEGIN {
    ROOT = relpath(ROOT_ABS, KB_ABS)
    while ((getline l < RENAMES) > 0) {
      split(l, a, "\t"); REN[a[1]] = a[2]; BACK[a[2]] = a[1]
      if (a[1] !~ /\.md$/) continue
      s = a[1]; sub(/.*\//, "", s); s = tolower(substr(s, 1, length(s) - 3))
      if ((s in STEM) && STEM[s] != a[2]) STEMCLASH[s] = 1
      STEM[s] = a[2]
    }
    # A directory whose moved files all went to one directory moved there.
    for (o in REN) {
      od = dir_of(o); nd = dir_of(REN[o])
      if (od == "") continue
      if ((od in DMAP) && DMAP[od] != nd) DCLASH[od] = 1
      DMAP[od] = nd
    }
    while ((getline l < ALLF) > 0) FSET[l] = 1
    while ((getline l < ALLD) > 0) DSET[l] = 1
    while ((getline l < INDEX) > 0) wiki_ix_add(l)
    while ((getline f < LIST) > 0) files[++nf] = f
    close(LIST)
    for (n = 1; n <= nf; n++) {
      f = files[n]; t = slurp(KB "/" f); next_scan(); wikilinks(t); st["code"] += NCODE
      out = ""; pos = 1; changed = 0
      for (w = 1; w <= NL; w++) {
        inner = LIN[w]; ln = LLN[w]; target = inner; alias = ""
        if ((p = index(inner, "|"))) {
          alias = substr(inner, p + 1)
          target = substr(inner, 1, p - ((p > 1 && substr(inner, p - 1, 1) == "\\") ? 2 : 1))
        }
        raw = target; target = trim(target); anchor = ""
        if ((p = index(target, "#"))) { anchor = substr(target, p); target = trim(substr(target, 1, p - 1)) }
        if (target == "" && anchor != "") { HOW = "path"; rel = "" }
        else if ((path = resolve(f, raw, target)) != "") rel = relpath(path, dir_of(f))
        else {
          settle(f, target)
          if (DRAFT != "") { HOW = "draft"; path = DRAFT; rel = relpath(path, dir_of(f)) }
          else {
            md = (alias != "") ? alias : target anchor
            if (LFM[w]) md = yaml(md, LPRE[w])
            out = out substr(t, pos, LS[w] - pos) md; pos = LE[w]; changed = 1
            st["unlinked"]++; st["unlinked:" WHY]++
            printf "unlinked\t%s/%s\t%d\t%s\t%s\t%s\n", KB, f, ln, flat("[[" inner "]]"), flat(md), WHY
            continue
          }
        }
        if (alias != "") text = alias
        else if (target == "") text = substr(anchor, 2)
        else { text = target; sub(/.*\//, "", text) }
        md = "[" text "](" angle(rel anchor) ")"
        if (LFM[w]) md = yaml(md, LPRE[w])
        out = out substr(t, pos, LS[w] - pos) md; pos = LE[w]; changed = 1
        st[HOW]++; if (HOW != "draft") st["converted"]++
        printf "%s\t%s/%s\t%d\t%s\t%s\t%s\n", (HOW == "draft" ? "draft" : "link"), KB, f, ln, HOW, flat("[[" inner "]]"), flat(md)
      }
      out = changed ? out substr(t, pos) : t
      # A text the conversion changed is read again; one it left alone keeps its rows.
      if (changed) { nchanged++; scan_text(out) }
      out = rebase(f, out)
      if (out == t) continue
      printf "%s", out > (OUT "/" n); close(OUT "/" n)
      printf "%s\t%s\n", f, OUT "/" n > CHANGED
    }
    close(CHANGED); close(DRAFTS)
    printf "files\t%d\n", nchanged > STATS
    for (k in st) printf "%s\t%d\n", k, st[k] > STATS
  }' > "$PLAN"

awk -F'\t' -v kb="$KB" '{ print "drafted\t" kb "/" $2 "\t" $1 }' "$DRAFTS" >> "$PLAN"
tally() { awk -F'\t' -v k="$1" '$1 == k { print $2; f = 1 } END { if (!f) print 0 }' "$STATS"; }
converted="$(tally converted)"
{
  printf 'note\tmove record: %s (%s renames)\n' "$record" "$(wc -l < "$RENAMES" | tr -d ' ')"
  [ -n "$git_note" ] && printf 'note\t%s\n' "$git_note"
  [ -n "$uncommitted" ] && printf 'note\tthe act run refuses until the moves are committed: git lists %s uncommitted move(s), addition(s) or deletion(s)\n' "$(printf '%s\n' "$uncommitted" | wc -l | tr -d ' ')"
  printf 'note\tlinks: %s converted in %s file(s) (moved-path %s, path %s, id %s, moved-stem %s), %s draft link(s), %s new draft(s), %s in code left as written\n' \
    "$converted" "$(tally files)" "$(tally moved-path)" "$(tally path)" "$(tally id)" "$(tally moved-stem)" \
    "$(tally draft)" "$(tally drafts)" "$(tally code)"
  printf 'note\tMarkdown links: %s rebased through the move record\n' "$(tally rebased)"
  printf 'note\tunlinked: %s link(s) became their text%s\n' "$(tally unlinked)" \
    "$(LC_ALL=C sort "$STATS" | awk -F'\t' 'index($1, "unlinked:") == 1 { o = o (o == "" ? "" : ", ") substr($1, 10) " " $2 }
                    END { if (o != "") print " (" o ")" }')"
} >> "$PLAN"

if [ "$DRY" -eq 1 ]; then
  cat "$PLAN"
  printf 'note\tdry run: nothing was written\n'
  exit 0
fi

while IFS="$(printf '\t')" read -r rel src; do
  cat "$src" > "$KB/$rel"
done < "$CHANGED"
# Every draft is on disk before any is filled, so an ADR and its rationale link each other.
while IFS="$(printf '\t')" read -r kind rel _; do
  mkdir -p "$(dirname "$KB/$rel")" && : > "$KB/$rel"
done < "$DRAFTS"
while IFS="$(printf '\t')" read -r kind rel a b c; do
  draft_file "$kind" "$KB/$rel" "$a" "$b" "$c"
done < "$DRAFTS"
if [ -s "$CHANGED" ] && [ -d "$SPEC" ]; then
  mkdir -p "$SPEC/_migration"
  cp "$PLAN" "$SPEC/_migration/links.tsv"
fi
cat "$PLAN"
exit 0
