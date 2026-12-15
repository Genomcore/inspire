// The INSPIRE deriver. Built by plugin/scripts/build-deriver.sh; edit plugin/deriver-src/ instead.
// source-sha256: f0642e312fd91d869a50506a4c1cb96791a3e63dd9edf967dd78f88a09a989be
// bun: 1.4.2
// @bun
// src/contracts/derivation-context.ts
import { readFileSync as readFileSync3, statSync } from "fs";
import { resolve as resolve5 } from "path";

// src/config/normalize-root.ts
function normalizeRoot(path) {
  return path.replace(/\/{2,}/g, "/").replace(/^(\.\/)+/, "").replace(/(.)\/+$/, "$1");
}

// src/kb/read-kb-roots.ts
function readKbRoots(env = process.env) {
  const kbRoot = normalizeRoot(env.SDD_KB_ROOT || "inspire_kb");
  const specRoot = normalizeRoot(env.SDD_SPEC_ROOT || `${kbRoot}/01_spec`);
  return { kbRoot, specRoot };
}

// src/kb/typed-name.ts
import { basename } from "path";
var typedExtensions = new Set(["action", "adr", "bundle", "component", "entity", "face", "feature", "layout", "module", "pattern", "process", "screen", "store", "template"]);
function typedName(path) {
  const name = basename(path, ".md");
  const extension = name.slice(name.lastIndexOf(".") + 1);
  if (!name.includes(".") || !typedExtensions.has(extension))
    return name;
  return name.slice(0, name.lastIndexOf("."));
}

// src/contracts/catalog-name.ts
function catalogName(link) {
  const target = link.split("#")[0]?.trim() ?? "";
  const segment = target.slice(target.lastIndexOf("/") + 1);
  return typedName(segment.endsWith(".md") ? segment : `${segment}.md`);
}

// src/contracts/fingerprint-payload.ts
import { createHash } from "crypto";

// src/contracts/normalize-text.ts
function normalizeText(value) {
  return value.replace(/[ \t\r\n]+/g, " ").trim();
}

// src/kb/is-spec-file.ts
import { basename as basename2 } from "path";
function isSpecFile(path) {
  const name = basename2(path);
  if (!name.endsWith(".md") || name.endsWith(".template.md"))
    return false;
  return name.endsWith(".adr.rationale.md") || typedName(name) !== name.slice(0, -".md".length);
}

// src/kb/parse-links.ts
import { posix } from "path";

// src/kb/decode-link-path.ts
var punctuation = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";
var hex = /^[0-9A-Fa-f]{2}$/;
function decodeLinkPath(written) {
  let unescaped = "";
  for (let index = 0;index < written.length; index++) {
    const next = written[index + 1] ?? "";
    if (written[index] === "\\" && next !== "" && punctuation.includes(next)) {
      unescaped += next;
      index++;
    } else
      unescaped += written[index] ?? "";
  }
  const bytes = [];
  const encoder = new TextEncoder;
  for (let index = 0;index < unescaped.length; index++) {
    const pair = unescaped.slice(index + 1, index + 3);
    if (unescaped[index] === "%" && hex.test(pair)) {
      bytes.push(Number.parseInt(pair, 16));
      index += 2;
    } else
      bytes.push(...encoder.encode(unescaped[index] ?? ""));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

// src/kb/scan-markdown.ts
var wikiPattern = /\[\[[^\][]+\]\]/;
var everyWiki = /\[\[[^\][]+\]\]/g;
var blankLine = /^[ \t]*\r?$/;
var emptyQuote = /^ {0,3}>[ \t>]*\r?$/;
var heading = /^ {0,3}#{1,6}([ \t]|\r?$)/;
var breakStart = /^ {0,3}[-*_=]/;
var breakLine = /^(\*\*\*+|___+|-+|=+)$/;
var quote = /^ {0,3}>/;
var listItem = /^[ \t]*([-+*]|[0-9]+[.)])([ \t]|\r?$)/;
var listInterrupt = /^ {0,3}([-+*]|0*1[.)])[ \t]+[^ \t\r]/;
var delimiterRow = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*\r?$/;
var external = /^([A-Za-z][A-Za-z0-9+.-]*:\/\/|(mailto|tel|data):)/;
function scanMarkdown(source) {
  const scanner = new MarkdownScanner;
  scanner.scan(source);
  const read = scanner.links.filter((link) => link.form === "wiki").length;
  return { links: scanner.links, code: scanner.code, frontmatterEnd: scanner.frontmatterEnd, wikilinksInCode: scanner.wikilinks - read };
}

class MarkdownScanner {
  links = [];
  code = [];
  frontmatterEnd = 0;
  wikilinks = 0;
  paragraph = [];
  listOpened = false;
  quoteOpened = false;
  fenceChar = "";
  fenceLength = 0;
  fenceAt = 0;
  scan(source) {
    const texts = source.split(`
`);
    if (source.endsWith(`
`))
      texts.pop();
    let offset = 0;
    let frontmatter = false;
    for (const [index, text] of texts.entries()) {
      const line = { text, number: index + 1, offset };
      offset += text.length + 1;
      this.wikilinks += text.match(everyWiki)?.length ?? 0;
      if (index === 0 && isDelimiter(text)) {
        frontmatter = true;
      } else if (frontmatter) {
        if (isDelimiter(text)) {
          frontmatter = false;
          this.frontmatterEnd = line.number;
        } else
          this.scanText([line]);
      } else if (this.fence(text)) {
        this.flush();
        if (this.fenceChar !== "")
          this.fenceAt = line.number;
        else
          this.code.push({ kind: "fence", from: this.fenceAt, to: line.number, text: "" });
      } else if (this.fenceChar === "")
        this.addLine(line);
    }
    this.flush();
    if (frontmatter)
      this.frontmatterEnd = texts.length + 1;
    if (this.fenceChar !== "")
      this.code.push({ kind: "fence", from: this.fenceAt, to: texts.length, text: "" });
  }
  fence(text) {
    let indent = 0;
    while (text[indent] === " ")
      indent++;
    if (indent > 3)
      return false;
    const rest = text.slice(indent);
    const char = rest[0] ?? "";
    if (char !== "`" && char !== "~")
      return false;
    let run = 0;
    while (rest[run] === char)
      run++;
    if (run < 3)
      return false;
    const info = rest.slice(run);
    if (this.fenceChar === "") {
      if (char === "`" && info.includes("`"))
        return false;
      this.fenceChar = char;
      this.fenceLength = run;
      return true;
    }
    if (char === this.fenceChar && run >= this.fenceLength && /^\s*$/.test(info)) {
      this.fenceChar = "";
      this.fenceLength = 0;
      return true;
    }
    return false;
  }
  addLine(line) {
    const text = line.text;
    if (blankLine.test(text) || emptyQuote.test(text)) {
      this.flush();
      return;
    }
    if (heading.test(text) || breakStart.test(text) && breakLine.test(text.replace(/[ \t\r]/g, ""))) {
      this.flush();
      this.scanText([line]);
      return;
    }
    if (quote.test(text)) {
      if (!this.quoteOpened)
        this.flush();
      this.quoteOpened = true;
    } else if (listItem.test(text) && (this.paragraph.length === 0 || this.listOpened || listInterrupt.test(text))) {
      this.flush();
      this.listOpened = true;
    }
    this.paragraph.push(line);
  }
  flush() {
    const lines = this.paragraph;
    let delimiter = -1;
    for (let index = 1;index < lines.length && delimiter === -1; index++) {
      const row = lines[index]?.text ?? "";
      if (row.includes("|") && (lines[index - 1]?.text ?? "").includes("|") && delimiterRow.test(row))
        delimiter = index;
    }
    if (delimiter === -1)
      this.scanText(lines);
    else {
      this.scanText(lines.slice(0, delimiter - 1));
      for (const row of lines.slice(delimiter - 1))
        this.scanText([row]);
    }
    this.paragraph = [];
    this.listOpened = false;
    this.quoteOpened = false;
  }
  scanText(lines) {
    const first = lines[0];
    if (first === undefined)
      return;
    const text = lines.map((line) => line.text).join(`
`);
    const { masked, spans } = unspan(text);
    for (const span of spans) {
      const from = first.number + newlines(text.slice(0, span.at));
      this.code.push({ kind: "span", from, to: from + newlines(span.text), text: span.text });
    }
    const maskedLines = masked.split(`
`);
    for (const [index, line] of lines.entries())
      this.scanLine(line.text, maskedLines[index] ?? "", line.number, line.offset, false);
  }
  scanLine(raw, masked, number, offset, nested) {
    let text = raw;
    let visible = masked;
    let at = offset;
    for (;; ) {
      const wiki = wikiPattern.exec(visible);
      const markdown = nextMarkdown(visible);
      if (wiki === null && markdown === null)
        return;
      let consumed;
      if (wiki !== null && (markdown === null || wiki.index <= markdown.start)) {
        const inner = text.slice(wiki.index + 2, wiki.index + wiki[0].length - 2);
        this.links.push(wikiLink(inner, number, at + wiki.index, at + wiki.index + wiki[0].length, nested));
        consumed = wiki.index + wiki[0].length;
      } else if (markdown !== null) {
        const { start, length, close } = markdown;
        const link = markdownLink(visible.slice(start, start + length), close, text.slice(start, start + length), number, at + start, nested);
        if (link !== null)
          this.links.push(link);
        this.scanLine(text.slice(start, start + close), visible.slice(start, start + close), number, at + start, true);
        consumed = start + length;
      } else
        return;
      text = text.slice(consumed);
      visible = visible.slice(consumed);
      at += consumed;
    }
  }
}
function isDelimiter(text) {
  return text === "---" || text === "---\r";
}
function newlines(text) {
  return text.split(`
`).length - 1;
}
function escaped(text, index, from) {
  let backslashes = 0;
  while (index - backslashes - 1 >= from && text[index - backslashes - 1] === "\\")
    backslashes++;
  return backslashes % 2 === 1;
}
function unspan(text) {
  const spans = [];
  let masked = "";
  let cursor = 0;
  for (;; ) {
    const open = text.indexOf("`", cursor);
    if (open === -1)
      break;
    if (escaped(text, open, cursor)) {
      masked += text.slice(cursor, open + 1);
      cursor = open + 1;
      continue;
    }
    let run = 0;
    while (text[open + run] === "`")
      run++;
    const fence = "`".repeat(run);
    let search = open + run;
    let close = -1;
    for (;; ) {
      const found = text.indexOf(fence, search);
      if (found === -1)
        break;
      let length = 0;
      while (text[found + length] === "`")
        length++;
      if (length === run) {
        close = found;
        break;
      }
      search = found + length;
    }
    if (close === -1) {
      masked += text.slice(cursor, open + run);
      cursor = open + run;
      continue;
    }
    const span = text.slice(open, close + run);
    spans.push({ at: open, text: span });
    masked += text.slice(cursor, open) + span.replace(/[^\n]/g, " ");
    cursor = close + run;
  }
  return { masked: masked + text.slice(cursor), spans };
}
function nextMarkdown(text) {
  let from = 0;
  for (;; ) {
    const open = text.indexOf("[", from);
    if (open === -1)
      return null;
    from = open + 1;
    if (escaped(text, open, 0))
      continue;
    const close = closingBracket(text, open);
    if (close === -1 || text[close + 1] !== "(")
      continue;
    const end = closingParenthesis(text, close + 2);
    if (end === -1 || !validTail(text.slice(close + 2, end)))
      continue;
    const image = open > 0 && text[open - 1] === "!" && !escaped(text, open - 1, 0);
    if (!image && holdsLink(text.slice(open + 1, close)))
      continue;
    const start = image ? open - 1 : open;
    return { start, length: end - start + 1, close: close - start + 1 };
  }
}
function closingBracket(text, open) {
  let depth = 0;
  for (let index = open;index < text.length; index++) {
    const char = text[index];
    if (char === "\\")
      index++;
    else if (char === "[")
      depth++;
    else if (char === "]" && --depth === 0)
      return index;
  }
  return -1;
}
function closingParenthesis(text, start) {
  if (text[start] === "<") {
    const angle = text.indexOf(">", start);
    return angle === -1 ? -1 : text.indexOf(")", angle + 1);
  }
  let depth = 0;
  for (let index = start;index < text.length; index++) {
    const char = text[index];
    if (char === "\\")
      index++;
    else if (char === "(")
      depth++;
    else if (char === ")" && depth-- === 0)
      return index;
  }
  return -1;
}
function holdsLink(text) {
  let rest = text;
  for (let token = nextMarkdown(rest);token !== null; token = nextMarkdown(rest)) {
    if (rest[token.start] !== "!")
      return true;
    rest = rest.slice(token.start + token.length);
  }
  return false;
}
function validTail(written) {
  let rest = written.replace(/^[ \t]+|[ \t]+$/g, "");
  if (rest.startsWith("<")) {
    rest = rest.slice(rest.indexOf(">") + 1);
    if (rest === "")
      return true;
    if (!/^[ \t]/.test(rest))
      return false;
  } else {
    const space = /[ \t]/.exec(rest);
    if (space === null)
      return true;
    rest = rest.slice(space.index);
  }
  rest = rest.replace(/^[ \t]+/, "");
  return /^"[^"]*"$/.test(rest) || /^'[^']*'$/.test(rest) || /^\([^()]*\)$/.test(rest);
}
function markdownLink(token, close, raw, line, start, nested) {
  const embed = token.startsWith("!");
  const body = embed ? token.slice(1) : token;
  const bracket = embed ? close - 1 : close;
  let target = body.slice(bracket + 1, body.length - 1).replace(/^ +| +$/g, "");
  if (target.startsWith("<"))
    target = target.slice(1).replace(/>.*$/s, "");
  else
    target = target.replace(/[ \t].*$/s, "");
  if (target === "" || target.startsWith("#") || external.test(target))
    return null;
  const path = decodeLinkPath(target.replace(/[#?].*$/s, ""));
  if (embed && !path.endsWith(".md"))
    return null;
  const written = (embed ? raw.slice(1) : raw).slice(1, bracket - 1);
  const text = written.replaceAll("\\|", "|");
  return { form: embed ? "embed" : "md", target, text: text === "" ? target : text, written, path, inner: "", nested, line, start, end: start + token.length };
}
function wikiLink(inner, line, start, end, nested) {
  const pipe = inner.indexOf("|");
  let target = inner;
  let text = inner;
  if (pipe !== -1) {
    target = inner.slice(0, pipe).replace(/\\$/, "");
    text = inner.slice(pipe + 1);
  }
  if (target === "")
    target = inner;
  return { form: "wiki", target, text: text === "" ? target : text, written: inner, path: "", inner, nested, line, start, end };
}

// src/kb/parse-links.ts
function parseLinks(text, from) {
  const links = [];
  for (const link of scanMarkdown(text).links) {
    if (link.form === "wiki")
      continue;
    const embed = link.form === "embed";
    const start = embed ? link.start + 1 : link.start;
    links.push({ target: link.target, text: link.text, written: link.written, embed, path: joinPath(from, link.path), start, end: link.end });
  }
  return links;
}
function joinPath(from, path) {
  const joined = path.startsWith("/") ? posix.normalize(path).slice(1) : posix.normalize(posix.join(posix.dirname(from), path));
  const trimmed = joined.replace(/\/+$/, "");
  return trimmed === "" ? "." : trimmed;
}

// src/kb/render-links.ts
function renderLinks(text, links, render) {
  let rendered = "";
  let position = 0;
  for (const link of links) {
    if (link.start < position)
      continue;
    rendered += text.slice(position, link.start) + render(link, text.slice(link.start, link.end));
    position = link.end;
  }
  return rendered + text.slice(position);
}

// src/kb/reduce-spec-links.ts
function reduceSpecLinks(text) {
  return renderLinks(text, parseLinks(text, ""), (link, written) => isSpecFile(link.path) ? link.text : written);
}

// src/contracts/fingerprint-payload.ts
function fingerprintPayload(parts) {
  let payload = "";
  for (const part of parts)
    payload = `${payload ? `${payload}\x1E` : ""}${normalizeText(reduceSpecLinks(part))}`;
  return `sha256:${createHash("sha256").update(payload).digest("hex")}`;
}

// src/contracts/markdown-document.ts
var {YAML } = globalThis.Bun;

// src/contracts/split-arguments.ts
function splitArguments(source) {
  if (source === "")
    return [];
  const parts = [];
  let current = "";
  let depth = 0;
  let regex = false;
  let argumentStart = true;
  for (let index = 0;index < source.length; index++) {
    const character = source[index] ?? "";
    if (regex) {
      current += character;
      if (character === "\\")
        current += source[++index] ?? "";
      else if (character === "/")
        regex = false;
      continue;
    }
    if (character === "/" && argumentStart) {
      regex = true;
      argumentStart = false;
    } else if (character === "(") {
      depth++;
      argumentStart = true;
    } else if (character === ")") {
      depth--;
      argumentStart = false;
    } else if (character === ",") {
      argumentStart = true;
      if (depth === 0) {
        parts.push(current.trim());
        current = "";
        continue;
      }
    } else if (!/[ \t]/.test(character))
      argumentStart = false;
    current += character;
  }
  parts.push(current.trim());
  return parts;
}

// src/contracts/parse-head.ts
function parseHead(source) {
  const opening = source.indexOf("(");
  const word = opening < 0 ? source : source.slice(0, opening);
  const args = opening < 0 || !source.endsWith(")") ? [] : splitArguments(source.slice(opening + 1, -1)).map(normalizeText);
  return { word, args };
}

// ../base/bin/section-ids.tsv
var section_ids_default = `entity	ENT1	Purpose	
entity	ENT2	Rationale	
entity	ENT3	Invariants	
entity	ENT4	Fields	
entity	ENT5	Touched by	
action	ACT1	Purpose	
action	ACT2	Inputs	
action	ACT3	Outputs	
action	ACT4	Entities	
action	ACT5	Preconditions	
action	ACT6	Behavior	
action	ACT7	Postconditions	
action	ACT8	Errors	
feature	UC1	Actor	
feature	UC2	Preconditions	
feature	UC3	Main flow	
feature	UC4	Alternative flows	
feature	UC5	Error flows	
feature	UC6	Postconditions	
feature	UC7	Acceptance criteria	
adr	ADR1	Context	
adr	ADR2	Decision	
adr	ADR3	Consequences	
adr	ADR4	Breaking changes	Consequences
adr	ADR5	Alternatives considered	
adr	ADR6	Related ADRs	
screen	SCR1	Purpose	
screen	SCR2	Bindings	
screen	SCR3	Parameters	Bindings
screen	SCR4	Data	Bindings
screen	SCR5	Dispatches	Bindings
screen	SCR6	Navigation	Bindings
screen	SCR7	States	Bindings
screen	SCR8	Render	
screen	SCR9	Module-specific deviations	
screen	SCR10	Current prototype	
screen	SCR11	Notes	
pattern	PAT1	Structure	
pattern	PAT2	Regions	
pattern	PAT3	Variants	
pattern	PAT4	Notes	
component	CMP1	Structure	
component	CMP2	API / Slots	
component	CMP3	States	
component	CMP4	Variants	
component	CMP5	Instances	
layout	LAY1	Frame	
layout	LAY2	Geometry	
layout	LAY3	Breakpoints	
layout	LAY4	Composition	
layout	LAY5	Variants	
layout	LAY6	Adopters	
layout	LAY7	Notes	
layout	LAY8	Bindings	
layout	LAY9	Data	Bindings
layout	LAY10	Dispatches	Bindings
layout	LAY11	Navigation	Bindings
layout	LAY12	States	Bindings
store	STO1	Purpose	
store	STO2	Server keys	
store	STO3	Client keys	
store	STO4	On error	
module	MOD1	Overview	
module	MOD2	Relationships	
module	MOD3	Use cases	
module	MOD4	Screens	
module	MOD5	Domain	
module	MOD6	Module ADRs	
spike	SPK1	Question	
spike	SPK2	Scope	
spike	SPK3	Learnings	
spike	SPK4	Outcome	
`;

// src/contracts/parse-section-ids.ts
function parseSectionIds(table) {
  const rows = [];
  for (const line of table.split(`
`)) {
    if (line === "")
      continue;
    const [format = "", id = "", name = "", parent = ""] = line.split("\t");
    rows.push({ format, id, name, parent });
  }
  return rows;
}

// src/contracts/section-ids.ts
var sectionIds = parseSectionIds(section_ids_default);

// src/contracts/section-name.ts
function sectionName(heading, format, parent = "") {
  if (format === undefined)
    return heading;
  const key = heading.replace(/:\s.*$/, "").replace(/:$/, "").trim();
  const row = sectionIds.find((candidate) => candidate.format === format && candidate.parent === parent && (candidate.id === key || candidate.name === key));
  return row === undefined ? heading : row.name;
}

// src/contracts/visible-lines.ts
function visibleLines(lines) {
  let marker = "";
  let length = 0;
  return lines.map((line) => {
    const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      const run = fence[1] ?? "";
      const rest = fence[2] ?? "";
      if (!marker && !(run[0] === "`" && rest.includes("`"))) {
        marker = run[0] ?? "";
        length = run.length;
        return "";
      }
      if (marker === run[0] && run.length >= length && rest.trim() === "") {
        marker = "";
        return "";
      }
    }
    return marker ? "" : line;
  });
}

// src/contracts/markdown-document.ts
class MarkdownDocument {
  source;
  plainText;
  format;
  metadata;
  lines;
  visible;
  constructor(source, plainText = reduceSpecLinks, format) {
    this.source = source;
    this.plainText = plainText;
    this.format = format;
    const raw = source.split(`
`);
    const end = raw[0] === "---" ? raw.indexOf("---", 1) : 0;
    let metadata = null;
    if (end > 0) {
      try {
        metadata = YAML.parse(raw.slice(1, end).join(`
`));
      } catch {
        metadata = null;
      }
    }
    this.metadata = metadata !== null && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : {};
    this.lines = stripComments(end < 0 ? [] : raw.slice(end > 0 ? end + 1 : 0));
    this.visible = visibleLines(this.lines);
  }
  scalar(key) {
    const value = this.metadata[key];
    return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : "";
  }
  section(name, subsection) {
    const lines = [];
    let parent = false;
    let capture = subsection === undefined;
    const visible = visibleLines(this.lines);
    for (let index = 0;index < this.lines.length; index++) {
      const line = visible[index] ?? "";
      if (this.headingName(line) === name) {
        parent = true;
        continue;
      }
      if (parent && line.startsWith("## "))
        break;
      if (!parent)
        continue;
      if (subsection !== undefined && line.startsWith("### ")) {
        if (capture)
          break;
        capture = this.headingName(line, name) === subsection;
        continue;
      }
      if (capture)
        lines.push(this.lines[index] ?? "");
    }
    return lines;
  }
  visibleSection(name) {
    return visibleLines(this.section(name));
  }
  hasSection(name) {
    return this.sectionNames().includes(name);
  }
  sectionNames() {
    return this.visible.filter((line) => line.startsWith("## ")).map((line) => this.headingName(line));
  }
  subsections(name) {
    return visibleLines(this.section(name)).filter((line) => line.startsWith("### ")).map((line) => this.headingName(line, name));
  }
  headingName(line, parent) {
    const prefix = parent === undefined ? "## " : "### ";
    if (!line.startsWith(prefix))
      return "";
    return sectionName(line.slice(prefix.length).trim(), this.format, parent);
  }
  header(marker) {
    return this.visible.find((line) => line.startsWith(marker))?.slice(marker.length).trim() ?? "";
  }
  tables(section, subsection) {
    const rows = [];
    let previous = "";
    let header;
    for (const line of this.section(section, subsection)) {
      if (!/^\s*\|/.test(line)) {
        previous = "";
        header = undefined;
        continue;
      }
      if (/^[ \t|:-]+$/.test(line)) {
        if (previous)
          header = tableCells(previous);
        previous = "";
      } else if (header !== undefined)
        rows.push({ header, cells: tableCells(line) });
      else
        previous = line;
    }
    return rows;
  }
  entries(section, step = false) {
    const entries = [];
    for (const line of this.section(section)) {
      if (!(step ? /^\d+\.\s/ : /^- /).test(line))
        continue;
      let rest = line.replace(step ? /^\d+\.\s*/ : /^- /, "").trim();
      const key = /^`([^`]*)`/.exec(rest)?.[1] ?? "";
      if (rest.startsWith("`") && /^`[^`]*`/.test(rest))
        rest = rest.slice(key.length + 2).trim();
      rest = rest.replace(/^\u2014\s*/, "");
      const first = rest.split("\u2014")[0]?.trim() ?? "";
      const rawHead = /^[a-z][a-z_]*(?:$|\()/.test(first) ? first : "";
      if (rawHead)
        rest = rest.slice(rawHead.length).trim().replace(/^\u2014\s*/, "");
      entries.push({ key, head: rawHead ? parseHead(rawHead) : null, rawHead, prose: normalizeText(rest) });
    }
    return entries;
  }
  constraints(section, field) {
    const lines = this.section(section, field).filter((line) => line.trim() !== "");
    const raw = lines.find((line) => line.startsWith("Constraints:"));
    const list = raw?.match(/^Constraints:\s*`(.+)`\s*$/)?.[1];
    return { lines, list };
  }
  prose(section) {
    return normalizeText(this.plainText(visibleLines(this.section(section)).filter((line) => !/^\s*\|/.test(line) && !/^\s*---+\s*$/.test(line)).join(`
`)));
  }
  bullets(section) {
    const items = [];
    let item = "";
    for (const line of [...this.section(section), ""]) {
      const marker = /^[ \t]*(?:\d+\.|[-*])[ \t]+/.exec(line);
      if (marker) {
        if (item)
          items.push(normalizeText(item));
        item = line.slice(marker[0].length);
      } else if (/^[ \t]+\S/.test(line) && item)
        item += ` ${line}`;
      else {
        if (item)
          items.push(normalizeText(item));
        item = "";
      }
    }
    return items;
  }
}
function tableCells(line) {
  return line.trim().replace(/\\\|/g, "\x01").replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.replaceAll("\x01", "|").trim());
}
function stripComments(lines) {
  const visible = visibleLines(lines);
  let comment = false;
  return lines.map((line, index) => {
    if (!comment && visible[index] === "" && line !== "")
      return line;
    let rest = line;
    let result = "";
    while (rest !== "") {
      const delimiter = comment ? "-->" : "<!--";
      const start = rest.indexOf(delimiter);
      if (start === -1)
        return result + (comment ? "" : rest);
      if (!comment)
        result += rest.slice(0, start);
      rest = rest.slice(start + delimiter.length);
      comment = !comment;
    }
    return result;
  });
}

// src/contracts/markdown-reading.ts
var markdownReading = {
  links: (text, from, linkedId) => parseLinks(text, from).map((link) => {
    const id = linkedId(link.path);
    return { id, target: id, start: link.start };
  }),
  plainText: reduceSpecLinks
};

// src/contracts/list-project-skills.ts
import { readdirSync } from "fs";
import { resolve } from "path";

// src/config/project-skills-root.ts
var projectSkillsRoot = ".claude/skills";

// src/errors/is-missing-file.ts
function isMissingFile(error) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

// src/planner/compare-text.ts
function compareText(left, right) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}

// src/contracts/list-project-skills.ts
function listProjectSkills(repoRoot, reader) {
  return listSkillDirectories(repoRoot).map((name) => `${projectSkillsRoot}/${name}/SKILL.md`).filter((path) => reader.exists(path));
}
function listSkillDirectories(repoRoot) {
  try {
    const entries = readdirSync(resolve(repoRoot, projectSkillsRoot), { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort(compareText);
  } catch (error) {
    if (isMissingFile(error))
      return [];
    throw error;
  }
}

// src/contracts/read-datastores.ts
function readDatastores(stack) {
  const stacks = new Map;
  const declared = stack?.metadata.datastores;
  if (declared !== null && typeof declared === "object" && !Array.isArray(declared)) {
    for (const [datastore, value] of Object.entries(declared))
      stacks.set(datastore, stackId(value));
  }
  const named = stack?.scalar("default_datastore") ?? "";
  const single = stacks.size === 1 ? [...stacks.keys()][0] ?? "" : "";
  return { stacks, defaultDatastore: named === "" ? single : named };
}
function stackId(value) {
  if (typeof value === "string")
    return value;
  return typeof value === "number" ? String(value) : "";
}

// src/contracts/read-datastore-stack.ts
function readDatastoreStack(repoRoot, kbRoot, reader) {
  const stackPath = `${kbRoot}/00_bootstrap/stack.md`;
  const stack = reader.exists(stackPath) ? reader.read(stackPath) : undefined;
  const datastores = readDatastores(stack);
  const profiles = stack?.metadata.profiles;
  const persisted = new Set;
  if (datastores.stacks.size > 0) {
    for (const path of listProjectSkills(repoRoot, reader)) {
      const skill = reader.read(path);
      if (skill.hasSection("Persistence"))
        persisted.add(skill.scalar("stack"));
    }
  }
  return { ...datastores, profiles: new Set(Array.isArray(profiles) ? profiles.map(String) : []), persisted };
}

// src/contracts/section-format.ts
import { basename as basename3 } from "path";
var formats = new Set(sectionIds.map((row) => row.format));
function sectionFormat(path) {
  const name = basename3(path, ".md");
  const extension = name.slice(name.lastIndexOf(".") + 1);
  return name.includes(".") && formats.has(extension) ? extension : undefined;
}

// src/contracts/default-shell-layout.ts
var defaultShellLayout = "shell";

// src/contracts/list-element.ts
function listElement(name) {
  if (!name.startsWith("list<") || !name.endsWith(">"))
    return;
  return name.slice("list<".length, -1).trim();
}

// src/errors/derivation-error.ts
class DerivationError extends Error {
  exitCode;
  constructor(exitCode, message) {
    super(message);
    this.exitCode = exitCode;
    this.name = "DerivationError";
  }
}

// src/kb/bundle-name-id.ts
import { basename as basename4 } from "path";
function bundleNameId(path) {
  const stem = basename4(path, ".bundle.md");
  const dot = stem.lastIndexOf(".");
  if (dot === -1)
    return stem;
  return stem.slice(0, dot);
}

// src/kb/list-markdown-files.ts
import { readdirSync as readdirSync2 } from "fs";
import { resolve as resolve2 } from "path";
function listMarkdownFiles(repoRoot, directory) {
  const files = [];
  const pending = [directory];
  while (pending.length > 0) {
    const relative = pending.pop() ?? "";
    for (const entry of readEntries(resolve2(repoRoot, relative), relative === directory)) {
      const child = `${relative}/${entry.name}`;
      if (entry.isDirectory())
        pending.push(child);
      else if (entry.isFile() && entry.name.endsWith(".md"))
        files.push(child);
    }
  }
  return files;
}
function readEntries(path, isRoot) {
  try {
    return readdirSync2(path, { withFileTypes: true });
  } catch (error) {
    if (isRoot && isMissingFile(error))
      return [];
    throw error;
  }
}

// src/kb/read-screen-id-map.ts
import { readFileSync } from "fs";
import { resolve as resolve3 } from "path";
function readScreenIdMap(repoRoot, specRoot) {
  const path = `${specRoot}/_migration/id-map.json`;
  let text;
  try {
    text = readFileSync(resolve3(repoRoot, path), "utf8");
  } catch (error) {
    if (isMissingFile(error))
      return new Map;
    throw error;
  }
  let document;
  try {
    document = JSON.parse(text);
  } catch {
    throw new Error(`${path} is not JSON`);
  }
  const screens = document !== null && typeof document === "object" && "screens" in document ? document.screens : undefined;
  if (screens === null || typeof screens !== "object" || Array.isArray(screens))
    throw new Error(`${path} must hold a screens object`);
  const aliases = new Map;
  for (const [oldId, newId] of Object.entries(screens)) {
    if (typeof newId !== "string" || newId === "")
      throw new Error(`${path} maps screen ${oldId} to no id`);
    aliases.set(oldId, newId);
  }
  return aliases;
}

// src/kb/referenced-kind.ts
import { basename as basename5 } from "path";
var unitExtensions = ["entity", "action", "screen", "component", "pattern", "layout", "bundle", "process", "store"];
function referencedKind(path) {
  const name = basename5(path);
  return unitExtensions.find((kind) => name.endsWith(`.${kind}.md`)) ?? null;
}

// src/planner/find-frontier.ts
import { readFileSync as readFileSync2 } from "fs";
import { resolve as resolve4 } from "path";
var catalogKinds = new Set(["component", "pattern", "layout"]);
function findFrontier(repoRoot, specRoot, acceptedOnly = true) {
  const candidates = [];
  for (const path of listMarkdownFiles(repoRoot, specRoot)) {
    const kind = referencedKind(path);
    if (kind !== null)
      candidates.push({ kind, path });
  }
  return candidates.filter((unit) => !acceptedOnly || isAccepted(resolve4(repoRoot, unit.path), unit.kind)).sort((left, right) => compareText(`${left.path}	${left.kind}`, `${right.path}	${right.kind}`));
}
function isAccepted(file, kind) {
  const lines = readFileSync2(file, "utf8").split(`
`);
  if (catalogKinds.has(kind)) {
    const state = lines.find((line) => line.startsWith("**State:**"))?.slice("**State:**".length).trim();
    return state === "to-extract";
  }
  if (lines[0] !== "---") {
    return false;
  }
  const end = lines.indexOf("---", 1);
  const frontmatter = lines.slice(1, end === -1 ? undefined : end);
  const declared = frontmatter.find((line) => line.startsWith("lifecycle:"));
  const lifecycle = declared?.slice("lifecycle:".length).replace(/\s+#.*$/, "").trim().replace(/^(["'])(.*)\1$/, "$2");
  return lifecycle === "accepted";
}

// src/contracts/derivation-context.ts
var catalogKinds2 = new Set(["component", "pattern", "layout"]);
var universal = new Set(["email", "uuid", "timestamp", "date", "password", "string", "integer", "number", "boolean", "json", "enum", "record"]);

class DerivationContext {
  repoRoot;
  reading;
  kbRoot;
  specRoot;
  candidates;
  claims = [];
  payloads = new Map;
  refused = [];
  binding;
  privateBindingProfile;
  requirements = new Map;
  documents = new Map;
  unit;
  document;
  aliases;
  faces;
  datastores;
  constructor(repoRoot, kind, target, byFile, env, reading = markdownReading) {
    this.repoRoot = repoRoot;
    this.reading = reading;
    const { kbRoot, specRoot } = readKbRoots(env);
    this.kbRoot = kbRoot;
    this.specRoot = specRoot;
    for (const root of [this.kbRoot, this.specRoot]) {
      if (!statSync(resolve5(repoRoot, root), { throwIfNoEntry: false })?.isDirectory()) {
        throw new DerivationError(5, `Knowledge base root is not a directory: ${root}`);
      }
    }
    this.candidates = findFrontier(repoRoot, this.specRoot, false);
    const path = byFile ? normalizeRoot(target) : this.findUnit(kind, target);
    if (!path || !this.candidates.some((candidate) => candidate.kind === kind && resolve5(repoRoot, candidate.path) === resolve5(repoRoot, path))) {
      throw new DerivationError(3, `No ${kind} artifact found for ${target}`);
    }
    this.document = this.read(path);
    this.unit = this.identity(kind, path);
  }
  read(path) {
    const key = resolve5(this.repoRoot, path);
    let document = this.documents.get(key);
    if (document === undefined) {
      document = new MarkdownDocument(readFileSync3(key, "utf8"), this.reading.plainText, sectionFormat(key));
      this.documents.set(key, document);
    }
    return document;
  }
  exists(path) {
    return statSync(resolve5(this.repoRoot, path), { throwIfNoEntry: false })?.isFile() === true;
  }
  identity(kind, path) {
    const doc = this.read(path);
    const id = this.artifactId(kind, path);
    const unit = { kind, id, path, lifecycle: doc.scalar("lifecycle") };
    if (catalogKinds2.has(kind)) {
      unit.state = doc.header("**State:**");
      unit.lifecycle = "";
      if (unit.state === "implemented")
        unit.lifecycle = "stable";
      else if (unit.state === "to-extract")
        unit.lifecycle = "accepted";
      return unit;
    }
    if (kind === "bundle") {
      unit.package = doc.scalar("package");
      return unit;
    }
    if (kind === "process")
      return unit;
    if (kind === "store") {
      unit.face = id;
      return unit;
    }
    unit.module = doc.scalar("module") || id.split(".")[0] || "";
    if (kind === "screen") {
      unit.face = id.split(".")[0] ?? "";
      unit.screen = doc.scalar("screen") || id.split(".").at(-1) || "";
    } else {
      unit.entity = doc.scalar("entity") || id.split(".")[1] || id;
      if (kind === "entity")
        unit.population = doc.scalar("population") || "internal";
      else
        unit.action = doc.scalar("action") || id.split(".").at(-1) || "";
    }
    return unit;
  }
  artifactId(kind, path) {
    const name = typedName(path);
    if (catalogKinds2.has(kind) || kind === "store")
      return name;
    const doc = this.read(path);
    const declared = doc.scalar("id").replaceAll("::", ".");
    if (declared)
      return declared;
    if (kind === "bundle")
      return bundleNameId(path);
    const module = doc.scalar("module");
    return (kind === "entity" || kind === "action") && module ? `${module}.${name}` : name;
  }
  linkedId(path) {
    if (!this.exists(path))
      return "";
    const kind = referencedKind(path);
    if (kind !== null)
      return this.artifactId(kind, path);
    return this.read(path).scalar("id").replaceAll("::", ".") || typedName(path);
  }
  links(text, from = this.unit.path) {
    return this.reading.links(text, from, (path) => this.linkedId(path));
  }
  findUnit(kind, target) {
    const id = target.replaceAll("::", ".");
    return this.candidates.find((candidate) => candidate.kind === kind && this.artifactId(kind, candidate.path) === id)?.path;
  }
  resolveScreen(target) {
    const id = target.replaceAll("::", ".");
    if (this.findUnit("screen", id) !== undefined)
      return id;
    const alias = this.screenAliases().get(id);
    if (alias !== undefined && this.findUnit("screen", alias) !== undefined)
      return alias;
    return;
  }
  screenAliases() {
    this.aliases ??= readScreenIdMap(this.repoRoot, this.specRoot);
    return this.aliases;
  }
  faceIds() {
    return new Set(this.faceFiles().keys());
  }
  faceFiles() {
    if (this.faces === undefined) {
      const faces = new Map;
      for (const path of listMarkdownFiles(this.repoRoot, this.specRoot)) {
        if (path.endsWith(".face.md"))
          faces.set(this.read(path).scalar("id") || typedName(path), path);
      }
      this.faces = faces;
    }
    return this.faces;
  }
  shellLayoutOf(face) {
    const path = this.faceFiles().get(face);
    const declared = path === undefined ? "" : this.read(path).scalar("shell_layout");
    return declared || defaultShellLayout;
  }
  isShellLayout(id) {
    const faces = [...this.faceFiles().keys()];
    if (!faces.length)
      return id === defaultShellLayout;
    return faces.some((face) => this.shellLayoutOf(face) === id);
  }
  storeKeys(face) {
    const path = this.candidates.find((candidate) => candidate.kind === "store" && typedName(candidate.path) === face)?.path;
    if (path === undefined)
      return;
    const keys = new Map;
    const document = this.read(path);
    for (const [section, kind] of [["Server keys", "server"], ["Client keys", "client"]]) {
      for (const { cells } of document.tables(section)) {
        const key = normalizeText(cells[0]?.replaceAll("`", "") ?? "");
        if (key && !keys.has(key))
          keys.set(key, kind);
      }
    }
    return keys;
  }
  datastoreStack() {
    this.datastores ??= readDatastoreStack(this.repoRoot, this.kbRoot, this);
    return this.datastores;
  }
  entityPath(id) {
    const parts = id.replaceAll("::", ".").split(".");
    const module = parts[0] ?? "";
    const entity = parts.at(-1) ?? "";
    return this.findUnit("entity", `${module}.${entity}`);
  }
  catalogPath(target, kinds = ["pattern", "component"]) {
    const name = catalogName(target);
    if (!name)
      return;
    return this.candidates.find((candidate) => kinds.includes(candidate.kind) && typedName(candidate.path) === name)?.path;
  }
  require(kind, id, ordering = true) {
    if (!id)
      return;
    const key = `${kind}\x1F${id}`;
    const previous = this.requirements.get(key);
    this.requirements.set(key, { kind, id, ordering: ordering || previous?.ordering === true });
  }
  claim(id, oracle, ...parts) {
    this.claims.push({ id, oracle, fingerprint: fingerprintPayload(parts) });
    this.payloads.set(id, parts);
  }
  refuse(code, message, target = this.unit.path, remedy) {
    const refusal = { class: code, target, message: normalizeText(`${code}: ${message}`), remedy: remedy ?? `Correct ${code} in ${target} and derive the contract again.` };
    if (!this.refused.some((existing) => JSON.stringify(existing) === JSON.stringify(refusal)))
      this.refused.push(refusal);
  }
  type(cell, where, target = this.unit.path) {
    const name = normalizeText(cell).replaceAll("`", "");
    if (["", "-", "\u2014", "\u2013"].includes(name)) {
      this.refuse("DR-T2", `${where} declares no semantic type`, target);
      return null;
    }
    const element = listElement(name);
    if (element !== undefined)
      return this.listType(name, element, where, target);
    const baseName = name.split("<")[0] ?? "";
    const projectRecord = name === "record" && this.semanticTypeRow(name) !== undefined;
    if (universal.has(baseName) && !projectRecord)
      return { name, base: baseName };
    const path = this.semanticTypesPath();
    const row = this.semanticTypeRow(name);
    const declaredBase = row?.[2] ?? "";
    const declaresList = listElement(declaredBase) !== undefined;
    const base = declaresList ? "list" : declaredBase.split("<")[0] ?? "";
    if (!base) {
      this.refuse("DR-T1", `${where} names semantic type \`${name}\`, which is in neither the universal vocabulary nor 00_bootstrap/semantic-types.md`, target);
    } else if (!declaresList && !universal.has(base)) {
      this.refuse("DR-T3", `project semantic type \`${name}\` declares no universal base type`, target, `declare a universal Base type for it in ${path}`);
    } else
      return { name, base };
    return null;
  }
  semanticTypesPath() {
    return `${this.kbRoot}/00_bootstrap/semantic-types.md`;
  }
  semanticTypeRow(name) {
    const path = this.semanticTypesPath();
    const lines = this.exists(path) ? this.read(path).source.split(`
`) : [];
    const rows = lines.map((line) => line.split("|").map((cell) => cell.trim().replaceAll("`", "")));
    return rows.find((cells) => cells[1] === name);
  }
  listType(name, element, where, target) {
    if (element === "" || listElement(element) !== undefined) {
      this.refuse("DR-T1", `${where} names \`${name}\`, a list whose element type is missing or is itself a list`, target);
      return null;
    }
    const resolved = this.type(element, `${where}'s list element`, target);
    if (resolved === null)
      return null;
    return { name, base: "list" };
  }
}

// src/contracts/bundle-entry-actions.ts
function bundleEntryActions(context, entry, from = context.unit.path) {
  const actions = [];
  for (const { target: id } of context.links(entry, from)) {
    if (!id)
      continue;
    if (id.includes(".")) {
      if (context.findUnit("action", id) !== undefined)
        actions.push(id);
      continue;
    }
    actions.push(...moduleActions(context, id));
  }
  return actions;
}
function moduleActions(context, module) {
  return context.candidates.filter((candidate) => candidate.kind === "action").map((candidate) => context.artifactId("action", candidate.path)).filter((id) => id.startsWith(`${module}.`));
}

// src/kb/bundle-type.ts
import { basename as basename6 } from "path";
function bundleType(path) {
  const stem = basename6(path, ".bundle.md");
  const dot = stem.lastIndexOf(".");
  if (dot === -1)
    return "";
  return stem.slice(dot + 1);
}

// src/kb/bundle-types.ts
var bundleTypes = ["api", "cli", "sdk", "library"];

// src/contracts/bundle-type-problem.ts
function bundleTypeProblem(context, path) {
  const type = bundleType(path);
  const nameId = bundleNameId(path);
  const declaredId = context.read(path).scalar("id");
  if (type === "" && bundleTypes.includes(nameId))
    return `bundle file ${path} names the type \`${nameId}\` and no id`;
  if (type === "")
    return `bundle file ${path} declares no type: name it \`${nameId}.{api|cli|sdk|library}.bundle.md\``;
  if (!bundleTypes.includes(type))
    return `bundle file ${path} has the type \`${type}\`, which is not one of ${bundleTypes.join(", ")}`;
  if (declaredId === "")
    return `bundle file ${path} declares no \`id:\``;
  if (bundleTypes.includes(declaredId))
    return `bundle ${path} has the id \`${declaredId}\`, which is a type word`;
  if (declaredId !== nameId)
    return `bundle ${path} declares the id \`${declaredId}\`, and its file name gives \`${nameId}\``;
  return null;
}

// src/contracts/link-id.ts
function linkId(context, from, source) {
  const link = context.links(source, from)[0];
  if (link !== undefined)
    return link.id;
  return source.split("#")[0]?.trim() ?? "";
}

// src/contracts/command-claim-parts.ts
function commandClaimParts(context, command, actionPath, action) {
  const inputs = firstCells(action, "Inputs");
  const outputFields = firstCells(action, "Outputs");
  const outputText = action.section("Outputs").join(`
`);
  const hasOutputLink = outputFields.length === 0 && context.links(outputText, actionPath).length > 0;
  const outputEntity = hasOutputLink ? linkId(context, actionPath, outputText).replaceAll("::", ".") : "";
  return ["command", command, inputs.join(","), outputEntity, outputFields.join(",")];
}
function firstCells(doc, section) {
  const names = doc.tables(section).map(({ cells }) => cells[0]?.replaceAll("`", "") ?? "").filter((name) => name !== "");
  return [...new Set(names)].sort(compareText);
}

// src/contracts/entry-command.ts
var afterLink = /\]\((?:<[^>]*>|[^)]*)\)(.*)$/;
function entryCommand(entry) {
  const rest = afterLink.exec(entry)?.[1] ?? "";
  const words = rest.replaceAll("`", "").replace(/^\s*(?:\u2014|\u2013|-|:)?\s*/, "");
  return normalizeText(words);
}

// src/contracts/is-guarded-action.ts
var guardHeads = new Set(["actor"]);
function isGuardedAction(doc) {
  return doc.entries("Preconditions").some(({ head }) => guardHeads.has(head?.word ?? ""));
}

// src/contracts/derive-cli-commands.ts
var remedy = "run /inspire-face type";
function deriveCliCommands(context) {
  const { document: doc, unit } = context;
  const commands = [];
  const used = new Set;
  for (const entry of doc.bullets("Actions")) {
    if (isWholeModuleEntry(context, entry)) {
      context.refuse("DR-N6", `cli bundle ${unit.id} lists a whole module in \`${entry}\`: list each action with its command`, unit.path, remedy);
      continue;
    }
    const action = bundleEntryActions(context, entry)[0];
    if (action === undefined)
      continue;
    const command = entryCommand(entry);
    if (command === "") {
      context.refuse("DR-N5", `cli bundle ${unit.id} entry \`${entry}\` names no command after its link`, unit.path, remedy);
      continue;
    }
    if (used.has(command)) {
      context.refuse("DR-N7", `cli bundle ${unit.id} uses the command \`${command}\` twice; entry \`${entry}\``);
      continue;
    }
    used.add(command);
    const actionPath = context.findUnit("action", action);
    if (actionPath === undefined)
      continue;
    const actionDoc = context.read(actionPath);
    if (isGuardedAction(actionDoc)) {
      context.refuse("DR-N8", `cli bundle ${unit.id} entry \`${entry}\` lists \`${action}\`, which has an actor(...) precondition: a command runs with no caller`);
      continue;
    }
    commands.push({ action, command });
    context.claim(`${unit.id}/command/${action}`, "test", ...commandClaimParts(context, command, actionPath, actionDoc));
  }
  return commands;
}
function isWholeModuleEntry(context, entry) {
  if (entry.includes("(whole module)"))
    return true;
  return context.links(entry).some(({ target }) => target !== "" && !target.includes("."));
}

// src/contracts/derive-bundle.ts
function deriveBundle(context) {
  const { document: doc, unit } = context;
  const bundlePackage = doc.scalar("package");
  const typeProblem = bundleTypeProblem(context, unit.path);
  if (typeProblem !== null)
    context.refuse("DR-N3", typeProblem, unit.path, "run /inspire-face type");
  if (!bundlePackage)
    context.refuse("DR-N1", "bundle declares no `package`, so its mount claim names no application");
  const members = new Set;
  for (const entry of doc.bullets("Actions")) {
    const resolved = bundleEntryActions(context, entry);
    if (resolved.length === 0)
      context.refuse("DR-N2", `\`## Actions\` entry \`${entry}\` resolves to no module or action`);
    for (const action of resolved)
      members.add(action);
  }
  if (!doc.bullets("Actions").length)
    context.refuse("DR-N2", "bundle names no action: `## Actions` lists none");
  const sorted = [...members].sort(compareText);
  for (const action of sorted)
    context.require("action", action);
  context.claim(`${unit.id}/mount/every-action`, "test", sorted.join(","), bundlePackage);
  if (typeProblem !== null || bundleType(unit.path) !== "cli")
    return { purpose: doc.prose("Purpose"), members: sorted };
  return { purpose: doc.prose("Purpose"), members: sorted, commands: deriveCliCommands(context) };
}

// src/contracts/link-ids.ts
function linkIds(context, from, text) {
  return context.links(text, from).map((link) => link.id);
}

// src/contracts/refuse-catalog-state.ts
function refuseCatalogState(context) {
  const state = context.unit.state ?? "";
  if (state === "implemented" || state === "to-extract")
    return;
  const reason = state ? `\`**State:** ${state}\` is outside the closed pair \`implemented\` | \`to-extract\`` : "the entry declares no `**State:**` line, so nothing says whether its code exists yet";
  context.refuse("DR-C1", reason);
}

// src/contracts/derive-catalog.ts
function deriveCatalog(context) {
  const { document: doc, unit } = context;
  refuseCatalogState(context);
  const common = { purpose: normalizeText(doc.header("**Purpose:**")), structure: doc.bullets("Structure"), variants: doc.bullets("Variants") };
  if (unit.kind === "component") {
    const props = catalogRows(context, "API / Slots", "prop").map(([name = "", carries = ""]) => {
      context.claim(`${unit.id}/prop/${name}`, "test", carries);
      return { name, carries: normalizeText(carries) };
    });
    if (!props.length)
      context.refuse("DR-C2", "component entry declares no `## API / Slots` props table, and its props are the whole of what it owns");
    const states = catalogRows(context, "States", "state").map(([key = "", when = "", presentation = ""]) => {
      context.claim(`${unit.id}/state/${key}`, "test", when, presentation);
      return { key, when: normalizeText(when), presentation: normalizeText(presentation) };
    });
    requireComponents(context, "**Components:**", true);
    requireComponents(context, "**Deferred components:**", false);
    return { ...common, props, states };
  }
  for (const link of linkIds(context, unit.path, doc.header("**Components:**")))
    context.require("component", catalogName(link));
  const invalid = [];
  const regions = catalogRows(context, "Regions", "region").map(([region = "", rawFill = "", rawAccepts = "", holds = ""]) => {
    const fill = normalizeText(rawFill.replaceAll("`", ""));
    const accepts = normalizeText(rawAccepts.replaceAll("`", ""));
    if (fill && !["required", "optional", "-", "\u2014"].includes(fill.toLowerCase()))
      invalid.push(`Fill \`${fill}\``);
    for (const token of accepts.toLowerCase().split(/[,|\s]+/).filter(Boolean)) {
      if (!["data", "dispatch", "nav", "static", "-", "\u2014"].includes(token))
        invalid.push(`Accepts \`${token}\``);
    }
    context.claim(`${unit.id}/region/${region}`, "test", fill, accepts, holds);
    return { region, fill, accepts, holds: normalizeText(holds) };
  });
  if (!regions.length)
    context.refuse("DR-C3", "pattern entry declares no `## Regions` table, so it has no holes to inject and nothing to join a screen against");
  if (invalid.length)
    context.refuse("DR-C5", `region value outside the closed vocabulary: ${invalid.join(", ")} \u2014 \`Fill\` is required|optional, \`Accepts\` is one or more of data|dispatch|nav|static`);
  return { ...common, regions };
}
function requireComponents(context, header, ordering) {
  const { document: doc, unit } = context;
  for (const link of linkIds(context, unit.path, doc.header(header))) {
    const id = catalogName(link);
    if (id !== unit.id)
      context.require("component", id, ordering);
  }
}
function catalogRows(context, section, what) {
  const seen = new Set;
  const rows = [];
  for (const { cells } of context.document.tables(section)) {
    const key = normalizeText(cells[0]?.replaceAll("`", "") ?? "");
    if (!key)
      context.refuse("DR-C4", `a ${what} row carries no key, so nothing can cite the claim it makes`);
    else if (seen.has(key))
      context.refuse("DR-C4", `${what} key \`${key}\` is declared twice, so one of the two claims can never be told from the other`);
    else {
      seen.add(key);
      rows.push([key, ...cells.slice(1)]);
    }
  }
  return rows;
}

// src/contracts/binding-claim-parts.ts
var anyVerb = new Set(["*", "* with id"]);
function bindingClaimParts(action, rule) {
  const route = [action.inputs, rowsText(routeRows(action, rule)), pluralRow(action, rule)?.text ?? ""];
  const guard = rowsText(guardRows(action, rule));
  return [
    { suffix: "binding/route", parts: ["route", ...route] },
    { suffix: "binding/dispatch", parts: ["dispatch", ...route] },
    { suffix: "binding/guard", parts: ["guard", action.roles, ...route, guard] }
  ];
}
function routeRows(action, rule) {
  const own = rule.routes.find((row) => row.key === action.verb);
  if (own !== undefined)
    return [own];
  return rule.routes.filter((row) => anyVerb.has(row.key));
}
function pluralRow(action, rule) {
  return rule.plurals.find((row) => row.key === action.entity) ?? rule.plurals.find((row) => row.key === "*");
}
function guardRows(action, rule) {
  if (action.roles === "public")
    return rule.guards.filter((row) => row.key === "public");
  return rule.guards.filter((row) => row.key.startsWith("actor("));
}
function rowsText(rows) {
  return rows.map((row) => row.text).join("\x1F");
}

// src/contracts/read-binding-rule.ts
function readBindingRule(doc) {
  const subsections = doc.subsections("Bindings");
  const tabled = ["Routes", "Plurals", "Guard"].some((name) => subsections.includes(name));
  if (!tabled) {
    const rows = readRows(doc);
    return { routes: rows, plurals: rows, guards: rows };
  }
  return { routes: readRows(doc, "Routes"), plurals: readRows(doc, "Plurals"), guards: readRows(doc, "Guard") };
}
function readRows(doc, subsection) {
  const rows = [];
  for (const { cells } of doc.tables("Bindings", subsection)) {
    const values = cells.map((cell) => normalizeText(cell.replaceAll("`", "")));
    const key = values[0] ?? "";
    if (key === "")
      continue;
    rows.push({ key, text: values.join(" | ") });
  }
  return rows;
}

// src/contracts/select-profile-skills.ts
function selectProfileSkills(profiles, skills) {
  const declared = new Set(profiles);
  for (const skill of skills.values()) {
    const language = skill.scalar("language");
    if (declared.has(skill.scalar("stack")) && language !== "")
      declared.add(language);
  }
  return [...skills].filter(([, skill]) => declared.has(skill.scalar("stack"))).map(([path]) => path);
}

// src/contracts/select-stack-skills.ts
function selectStackSkills(stack, skills) {
  const profiles = stack?.metadata.profiles;
  return selectProfileSkills(Array.isArray(profiles) ? profiles.map(String) : [], skills);
}

// src/contracts/find-binding-profile.ts
function findBindingProfile(context) {
  const stackPath = `${context.kbRoot}/00_bootstrap/stack.md`;
  const stack = context.exists(stackPath) ? context.read(stackPath) : undefined;
  const skills = new Map(listProjectSkills(context.repoRoot, context).map((path) => [path, context.read(path)]));
  const candidates = [];
  for (const path of selectStackSkills(stack, skills)) {
    const skill = context.read(path);
    if (skill.scalar("layer") !== "backend")
      continue;
    const text = skill.section("Bindings").join(`
`);
    if (normalizeText(text) === "")
      continue;
    candidates.push({ path, rule: readBindingRule(skill) });
  }
  if (candidates.length > 1) {
    context.refuse("DR-B1", `several backend skills declare ## Bindings: ${candidates.map(({ path }) => path).join(", ")}`, stackPath, `declare one backend skill with ## Bindings in ${stackPath}`);
    return;
  }
  return candidates[0];
}

// src/contracts/scan-api-bundles.ts
function scanApiBundles(context) {
  const scan = { listed: false, apiBundles: 0, problems: [] };
  const bundles = context.candidates.filter((candidate) => candidate.kind === "bundle").map((candidate) => candidate.path);
  for (const path of bundles) {
    const problem = bundleTypeProblem(context, path);
    if (problem !== null) {
      scan.problems.push({ path, message: problem });
      continue;
    }
    if (bundleType(path) !== "api")
      continue;
    scan.apiBundles += 1;
    if (!scan.listed)
      scan.listed = listsUnit(context, path);
  }
  return scan;
}
function listsUnit(context, path) {
  const unitId = context.unit.id;
  for (const entry of context.read(path).bullets("Actions")) {
    for (const { target: id } of context.links(entry, path)) {
      if (!id)
        continue;
      if (id.includes(".") ? id === unitId : unitId.startsWith(`${id}.`))
        return true;
    }
  }
  return false;
}

// src/contracts/derive-bindings.ts
function deriveBindings(context, inputNames, preconditions) {
  const profile = findBindingProfile(context);
  if (profile === undefined)
    return "none";
  const bundles = scanApiBundles(context);
  for (const { path, message } of bundles.problems)
    context.refuse("DR-N3", message, path, "run /inspire-face type");
  if (bundles.apiBundles === 0) {
    const stackPath = `${context.kbRoot}/00_bootstrap/stack.md`;
    context.refuse("DR-N4", `the backend skill ${profile.path} declares ## Bindings, and no {id}.api.bundle.md exists, so every action would be private`, stackPath, "run /inspire-face type");
  }
  if (!bundles.listed) {
    context.privateBindingProfile = profile.path;
    return "private";
  }
  const action = bindingAction(context, inputNames, preconditions);
  context.binding = { action, profile: profile.path };
  for (const { suffix, parts } of bindingClaimParts(action, profile.rule)) {
    context.claim(`${context.unit.id}/${suffix}`, "test", ...parts);
  }
  return "exposed";
}
function bindingAction(context, inputNames, preconditions) {
  const inputs = [...new Set(inputNames.filter((name) => name !== ""))].sort(compareText).join(",");
  const actorRoles = preconditions.filter(({ head }) => head?.word === "actor").map(({ head }) => head?.args[0] ?? "").filter((role) => role !== "");
  const roles = [...new Set(actorRoles)].sort(compareText);
  return {
    entity: context.unit.entity ?? "",
    verb: context.unit.action ?? "",
    inputs,
    roles: roles.length > 0 ? roles.join(",") : "public"
  };
}

// src/contracts/claim-oracle.ts
function claimOracle(word) {
  return ["unique", "nonnull", "default", "references", "immutable"].includes(word) ? "store" : "test";
}

// src/contracts/derive-constraints.ts
function deriveConstraints(context, doc, section, name, prefix) {
  const list = doc.constraints(section, name).list;
  const tokens = splitArguments(list ?? "").filter(Boolean);
  const heads = tokens.map(parseHead);
  const constraints = heads.map((head) => ({ ...head, oracle: claimOracle(head.word) }));
  if (prefix !== undefined) {
    for (const [index, constraint] of constraints.entries()) {
      const raw = tokens[index] ?? "";
      const canonical = raw.includes("(") ? `${constraint.word}(${constraint.args.join(",")})` : constraint.word;
      context.claim(`${prefix}/${name}/${constraint.word}`, constraint.oracle, canonical);
      if (constraint.word === "references") {
        const ordering = section !== "Fields" || constraints.some((entry) => entry.word === "nonnull");
        context.require("entity", constraint.args.join("\x1E").replaceAll("::", "."), ordering);
      }
    }
  }
  return constraints;
}

// src/contracts/resolve-entity-datastore.ts
function resolveEntityDatastore(stack, entity) {
  const named = entity.scalar("datastore");
  const { stacks, defaultDatastore } = stack;
  if (stacks.size === 0)
    return resolveWithoutDatastores(named, defaultDatastore);
  if (named !== "" && !stacks.has(named))
    return refused(`datastore: \`${named}\` is not in stack.md's datastores:`);
  const datastore = named === "" ? defaultDatastore : named;
  if (datastore === "")
    return refused(`stack.md declares ${String(stacks.size)} datastores and no default_datastore:, so the entity must name one with datastore:`);
  const stackId = stacks.get(datastore);
  if (stackId === undefined)
    return refused(`the entity names no datastore, and default_datastore: \`${datastore}\` is not in stack.md's datastores:`);
  if (!stack.profiles.has(stackId))
    return refused(`datastore \`${datastore}\` maps to stack id \`${stackId}\`, which stack.md's profiles: does not list`);
  if (!stack.persisted.has(stackId))
    return refused(`datastore \`${datastore}\` maps to stack id \`${stackId}\`, and no stack skill with stack: ${stackId} has a ## Persistence section`);
  return { status: "resolved", datastore, stack: stackId, isDefault: datastore === defaultDatastore };
}
function resolveWithoutDatastores(named, defaultDatastore) {
  const reasons = [];
  if (defaultDatastore !== "")
    reasons.push(`stack.md sets default_datastore: \`${defaultDatastore}\` and declares no datastores:`);
  if (named !== "")
    reasons.push(`datastore: \`${named}\`, and stack.md declares no datastores:`);
  if (reasons.length === 0)
    return { status: "none" };
  return { status: "refused", reasons };
}
function refused(reason) {
  return { status: "refused", reasons: [reason] };
}

// src/contracts/derive-entity-datastore.ts
function deriveEntityDatastore(context) {
  const { unit } = context;
  const resolution = resolveEntityDatastore(context.datastoreStack(), context.document);
  if (resolution.status === "resolved")
    unit.datastore = resolution.datastore;
  if (resolution.status === "refused") {
    const remedy = `/inspire-domain update ${unit.id} for the entity's datastore: field; /inspire-bootstrap for stack.md's datastores:`;
    for (const reason of resolution.reasons)
      context.refuse("DR-D3", reason, unit.path, remedy);
  }
  return resolution;
}

// src/contracts/resolve-entity-embedding.ts
var perRowConstraints = new Set(["unique", "immutable"]);
function resolveEntityEmbedding(context, entity, path) {
  const parent = entity.scalar("embedded_in").replaceAll("::", ".");
  if (parent === "")
    return { status: "none" };
  const parentPath = context.entityPath(parent);
  if (parentPath === undefined || parentPath === path) {
    return { status: "embedded", parent, found: false, placement: { status: "none" }, reasons: [`embedded_in: \`${parent}\` names no other entity document`] };
  }
  const parentDocument = context.read(parentPath);
  const placement = resolveEntityDatastore(context.datastoreStack(), parentDocument);
  const reasons = [];
  if (parentDocument.scalar("embedded_in") !== "")
    reasons.push(`embedded_in: \`${parent}\` names an entity that is itself embedded; embedding is one level deep`);
  const named = entity.scalar("datastore");
  if (named !== "" && placement.status !== "refused") {
    const theirs = placement.status === "resolved" ? placement.datastore : "";
    if (named !== theirs)
      reasons.push(`datastore: \`${named}\`, and the rows live in \`${parent}\`'s row, in datastore \`${theirs || "none"}\``);
  }
  for (const field of fieldNames(entity)) {
    if (field === "id")
      continue;
    for (const word of constraintWords(entity, field)) {
      if (perRowConstraints.has(word))
        reasons.push(`\`${field}\` carries \`${word}\`, which no store enforces on one element of an array; state the rule as an invariant`);
    }
  }
  return { status: "embedded", parent, found: true, placement, reasons };
}
function fieldNames(entity) {
  return entity.tables("Fields").map(({ cells }) => cells[0]?.replaceAll("`", "") ?? "").filter(Boolean);
}
function constraintWords(entity, field) {
  return splitArguments(entity.constraints("Fields", field).list ?? "").filter(Boolean).map((token) => parseHead(token).word);
}

// src/contracts/derive-entity-embedding.ts
function deriveEntityEmbedding(context) {
  const { unit } = context;
  const resolution = resolveEntityEmbedding(context, context.document, unit.path);
  if (resolution.status === "none")
    return resolution;
  unit.embedded_in = resolution.parent;
  if (resolution.placement.status === "resolved")
    unit.datastore = resolution.placement.datastore;
  if (resolution.found)
    context.require("entity", resolution.parent);
  const remedy = `/inspire-domain update ${unit.id} for the entity's embedded_in:, datastore: or field constraints`;
  for (const reason of resolution.reasons)
    context.refuse("DR-D4", reason, unit.path, remedy);
  return resolution;
}

// src/contracts/derive-entries.ts
function deriveEntries(context, doc, section, prefix) {
  return doc.entries(section, section === "Behavior").filter((entry) => entry.key !== "").map(({ key, head, prose, rawHead }) => {
    const oracle = claimOracle(head?.word ?? "");
    const canonical = head === null ? "" : rawHead.includes("(") ? `${head.word}(${head.args.join(",")})` : head.word;
    context.claim(`${prefix}/${key}`, oracle, canonical, prose);
    return { key, head, prose, oracle };
  });
}

// src/contracts/read-touched-fields.ts
function readTouchedFields(context, doc, path) {
  const fields = [];
  let id = "";
  let asInput = "";
  let effect = "";
  const lines = [...doc.section("Entities")];
  for (const [index, line] of lines.entries()) {
    const heading = /^###\s+/.exec(line)?.[0];
    if (heading !== undefined && context.links(line, path)[0]?.start === heading.length) {
      id = linkId(context, path, line).replaceAll("::", ".");
      if (!id)
        context.refuse("DR-R1", `## Entities links \`${line.slice(heading.length).trim()}\`, a file that does not exist, so it names no entity document`, path);
      asInput = "";
      effect = "";
      continue;
    }
    if (line.startsWith("**As input:**")) {
      asInput = line.slice("**As input:**".length).split("\xB7")[0]?.trim() ?? "";
      effect = line.split("**Effect:**")[1]?.trim() ?? "";
    } else if (line.startsWith("**Effect:**"))
      effect = line.slice("**Effect:**".length).trim();
    if (!id || !/^\|\s*`?[A-Za-z_][A-Za-z0-9_]*`?\s*\|/.test(line))
      continue;
    const cells = line.replace(/^\|\s*|\s*\|$/g, "").split(/\s*\|\s*/);
    const field = cells[0]?.replace(/^`|`$/g, "") ?? "";
    const isHeader = /^\|\s*:?-{3,}/.test(lines[index + 1] ?? "");
    if (isHeader || cells.length < 3)
      continue;
    fields.push({
      id,
      field,
      touch: cells[1] ?? "",
      type: cells[2]?.replace(/^`|`$/g, "") ?? "",
      mapping: cells[3]?.replaceAll("`", "") ?? "",
      notes: cells[4] ?? "",
      asInput,
      effect
    });
  }
  return fields;
}

// src/contracts/head-error.ts
var vocabularies = {
  constraint: { nonnull: "-", unique: "-", immutable: "-", default: "1", enum: "1", min: "1", max: "1", len: "2", pattern: "1", references: "1" },
  Invariants: { unique: "+", nonnull: "+", immutable: "+", references: "1" },
  Preconditions: { actor: "1", exists: "1", absent: "1", state: "2" },
  Postconditions: { created: "1", updated: "1", deleted: "1", unchanged: "1", returns: "1" },
  Errors: { unique: "+", nonnull: "+", immutable: "+", enum: "+", min: "+", max: "+", len: "+", pattern: "+", references: "+", actor: "1", exists: "1", absent: "1", state: "2" }
};
function headError(raw, vocabulary) {
  const { word, args } = parseHead(raw);
  const arity = vocabularies[vocabulary]?.[word];
  if (arity === undefined)
    return `unknown head \`${word}\` (not in the closed vocabulary)`;
  if (raw.includes("(") && !raw.endsWith(")"))
    return `head \`${raw}\` has an unclosed argument list`;
  if (arity === "-")
    return raw.includes("(") ? `head \`${word}\` takes no arguments` : undefined;
  if (!raw.includes("("))
    return `head \`${word}\` requires an argument list`;
  const count = args.filter(Boolean).length;
  if (arity === "+" && count === 0)
    return `head \`${word}\` requires at least one argument`;
  if (arity !== "+" && count !== Number(arity))
    return `head \`${word}\` takes ${arity} argument(s), found ${String(count)}`;
  if (word === "pattern" && arity === "1" && !/^\/.*\/$/.test(args[0] ?? ""))
    return `head \`pattern\` expects a /regex/ argument, found \`${args[0] ?? ""}\``;
  return;
}

// src/contracts/validate-domain.ts
var entitySections = ["Purpose", "Rationale", "Invariants", "Fields", "Touched by"];
var actionSections = ["Purpose", "Inputs", "Outputs", "Entities", "Preconditions", "Behavior", "Postconditions", "Errors"];
function validateDomain(context, doc, kind, path) {
  validateSections(context, doc, kind, path);
  validateConstraints(context, doc, kind, path);
  if (kind === "entity") {
    validateEntries(context, doc, "Invariants", "I", ["OS-E3", "OS-E3", "OS-E5", "OS-E6"], path);
    validateEntityReferences(context, doc, path);
    return;
  }
  for (const section of ["Preconditions", "Postconditions"]) {
    if (!doc.hasSection(section) || !doc.section(section).some((line) => line.trim())) {
      context.refuse(section === "Preconditions" ? "OS-A3" : "OS-A4", `action descriptor is missing or has an empty ## ${section} \u2014 an action with none states so explicitly ('None.')`, path);
    }
    validateEntries(context, doc, section, section === "Preconditions" ? "P" : "Q", ["OS-A5", "OS-A5", "OS-A6", "OS-A9"], path);
  }
  const steps = doc.entries("Behavior", true);
  if (steps.length > 0 && !steps[0]?.key)
    context.refuse("OS-A1", "## Behavior step 1 carries no `B{n}` key \u2014 the artifact predates keyed steps", path);
  if (steps.some((step) => step.key) && steps.some((step) => !step.key))
    context.refuse("OS-A2", "## Behavior mixes keyed and unkeyed steps", path);
  const seen = new Set;
  for (const step of steps) {
    if (!step.key)
      continue;
    if (!/^B[0-9]+$/.test(step.key))
      context.refuse("OS-A2", `## Behavior step key \`${step.key}\` is not of the form \`B{n}\``, path);
    else if (seen.has(step.key))
      context.refuse("OS-A9", `## Behavior reuses step key \`${step.key}\``, path);
    seen.add(step.key);
  }
  validateEntries(context, doc, "Errors", "", ["", "", "OS-A8", "OS-A9"], path);
  validateActionReferences(context, doc, path);
}
function validateSections(context, doc, kind, path) {
  const canonical = kind === "entity" ? entitySections : actionSections;
  const required = canonical.filter((name) => name !== "Preconditions" && name !== "Postconditions");
  const missing = required.filter((name) => !doc.hasSection(name));
  const empty = required.filter((name) => doc.hasSection(name) && name !== "Touched by" && !doc.section(name).some((line) => line.trim() && !/^\s*<!--.*-->\s*$/.test(line)));
  if (missing.length)
    context.refuse("DR-D1", `${kind} missing required section(s): ${missing.join(",")}`, path);
  if (empty.length)
    context.refuse("DR-D1", `${kind} has empty section(s): ${empty.join(",")}`, path);
  let previous = -1;
  for (const name of doc.sectionNames()) {
    const index = canonical.indexOf(name);
    if (index < 0)
      continue;
    if (index < previous) {
      context.refuse(kind === "action" ? "OS-A10" : "DR-D2", `${kind} section order: known sections appear out of canonical order`, path);
      break;
    }
    previous = index;
  }
}
function validateConstraints(context, doc, kind, path) {
  const section = kind === "entity" ? "Fields" : "Inputs";
  const code = kind === "entity" ? "OS-E4" : "OS-A7";
  if (kind === "entity") {
    const hasId = doc.tables("Fields").some(({ cells }) => cells[0]?.replaceAll("`", "") === "id");
    if (!hasId)
      context.refuse("OS-E2", "entity document declares no `id` row in ## Fields", path);
    else if (!doc.constraints("Fields", "id").list)
      context.refuse("OS-E1", "entity document's `id` field carries no `Constraints:` line \u2014 the marker of a pre-keying entity", path);
  }
  const fieldRows = new Set(doc.tables("Fields").map(({ cells }) => cells[0]?.replaceAll("`", "")));
  for (const field of doc.subsections(section)) {
    const bareField = field.replaceAll("`", "");
    if (kind === "entity" && !fieldRows.has(bareField))
      context.refuse("OS-E9", `\`### ${bareField}\` names no row of ## Fields \u2014 its constraints bind no field; add the row, or remove the sub-section`, path);
    const { lines, list } = doc.constraints(section, field);
    const declarations = lines.filter((line) => line.startsWith("Constraints:"));
    if (!declarations.length)
      continue;
    if (lines[0] !== declarations[0] || declarations.length > 1)
      context.refuse("OS-E8", `\`${field}\` carries a \`Constraints:\` line that is not the first content line of its sub-section`, path);
    if (list === undefined) {
      context.refuse(code, `\`${field}\` has a Constraints line that is not a single backtick-quoted list`, path);
      continue;
    }
    for (const token of splitArguments(list).filter(Boolean)) {
      if (!/^[a-z][a-z_]*(?:\(.*\))?$/.test(token))
        context.refuse(code, `\`${field}\` Constraints entry \`${token}\` is not a constraint expression`, path);
      else if (kind === "action" && parseHead(token).word === "nonnull")
        context.refuse(code, `\`${field}\` Constraints carries \`nonnull\` \u2014 an input's required-ness is the Required column's`, path);
      else {
        const error = headError(token, "constraint");
        if (error)
          context.refuse(code, `\`${field}\` Constraints \u2014 ${error}`, path);
      }
    }
  }
}
function validateEntries(context, doc, section, prefix, codes, path) {
  const content = doc.section(section).map((line) => line.trim()).filter(Boolean);
  if (content.length === 1 && /^None(?:\.| .+\.)$/.test(content[0] ?? ""))
    return;
  const entries = doc.entries(section);
  if (!entries.length && content.length && codes[0])
    context.refuse(codes[0], `## ${section} carries content that is neither a declared-none body ('None.') nor keyed entries`, path);
  const seen = new Set;
  for (const entry of entries) {
    if (!entry.key || prefix && !new RegExp(`^${prefix}[0-9]+$`).test(entry.key)) {
      if (codes[1]) {
        context.refuse(codes[1], `## ${section} entry carries no valid \`${prefix}{n}\` key`, path);
        continue;
      }
    }
    if (entry.key && seen.has(entry.key))
      context.refuse(codes[3], `## ${section} reuses key \`${entry.key}\``, path);
    seen.add(entry.key);
    if (entry.rawHead) {
      const error = headError(entry.rawHead, section);
      if (error)
        context.refuse(codes[2], `## ${section} entry \`${entry.key}\` \u2014 ${error}`, path);
    }
  }
}
function validateEntityReferences(context, doc, path) {
  const fields = new Set(doc.tables("Fields").map(({ cells }) => cells[0]?.replaceAll("`", "")));
  for (const name of doc.subsections("Fields")) {
    for (const token of splitArguments(doc.constraints("Fields", name).list ?? "")) {
      const head = parseHead(token);
      if (head.word === "references" && head.args[0] && !context.entityPath(head.args[0]))
        context.refuse("OS-E7", `\`${name}\` references(\`${head.args[0]}\`) resolves to no entity document`, path);
    }
  }
  for (const { key, head } of doc.entries("Invariants")) {
    if (head?.word === "references" && head.args[0] && !context.entityPath(head.args[0]))
      context.refuse("OS-E7", `invariant \`${key}\` references(\`${head.args[0]}\`) resolves to no entity document`, path);
    if (head && ["unique", "nonnull", "immutable"].includes(head.word)) {
      for (const arg of head.args.filter(Boolean)) {
        if (!fields.has(arg))
          context.refuse("OS-X2", `invariant \`${key}\` head \`${head.word}\` names \`${arg}\`, which is not a row in ## Fields`, path);
      }
    }
  }
}
function validateActionReferences(context, doc, path) {
  const touched = readTouchedFields(context, doc, path);
  const outputs = doc.tables("Outputs").map(({ cells }) => cells[0]?.replaceAll("`", ""));
  for (const section of ["Preconditions", "Postconditions"]) {
    for (const { key, head } of doc.entries(section)) {
      if (!head)
        continue;
      const arg = head.args[0]?.replaceAll("::", ".") ?? "";
      if (!arg)
        continue;
      if (["exists", "absent", "state", "created", "updated", "deleted"].includes(head.word) && !touched.some((field) => field.id === arg))
        context.refuse("OS-X3", `## ${section} \`${key}\` names entity \`${arg}\`, which the descriptor's ## Entities does not touch`, path);
      if (head.word === "unchanged" && !context.entityPath(arg))
        context.refuse("OS-X3", `## ${section} \`${key}\` unchanged(\`${arg}\`) resolves to no entity document`, path);
      if (head.word === "returns" && outputs.length && !outputs.includes(arg))
        context.refuse("OS-X4", `## ${section} \`${key}\` returns(\`${arg}\`) names no row in ## Outputs`, path);
    }
  }
  const errorFields = doc.entries("Errors").filter((entry) => entry.head?.word === "unique").flatMap((entry) => entry.head?.args ?? []);
  for (const field of touched) {
    if (field.touch !== "written" || field.field === "id" || errorFields.includes(field.field))
      continue;
    const entityPath = context.entityPath(field.id);
    if (entityPath === undefined)
      continue;
    const entity = context.read(entityPath);
    const constraints = splitArguments(entity.constraints("Fields", field.field).list ?? "");
    const fieldUnique = constraints.some((token) => parseHead(token).word === "unique");
    const invariantUnique = entity.entries("Invariants").some((entry) => entry.head?.word === "unique" && entry.head.args.includes(field.field));
    const unique = fieldUnique || invariantUnique;
    if (unique)
      context.refuse("OS-X1", `writes \`${field.field}\` on ${field.id}, which carries \`unique\`, but ## Errors declares no \`unique(${field.field})\` head`, path);
  }
}

// src/contracts/derive-domain.ts
function deriveDomain(context) {
  const { document: doc, unit } = context;
  const requires = doc.metadata.requires;
  if (Array.isArray(requires)) {
    for (const dependency of requires) {
      if (typeof dependency === "string" && dependency)
        context.require("action", linkId(context, unit.path, dependency).replaceAll("::", "."));
    }
  }
  const embedding = unit.kind === "entity" ? deriveEntityEmbedding(context) : undefined;
  const datastore = unit.kind === "entity" && embedding?.status === "none" ? deriveEntityDatastore(context) : undefined;
  validateDomain(context, doc, unit.kind, unit.path);
  if (unit.kind === "entity") {
    const fields = doc.tables("Fields").filter(({ cells }) => cells[0]).map(({ cells }) => {
      const name = cells[0]?.replaceAll("`", "") ?? "";
      return {
        name,
        type: context.type(cells[1] ?? "", `field \`${name}\``),
        notes: cells.slice(2).join("\x1F"),
        constraints: deriveConstraints(context, doc, "Fields", name, `${unit.id}/field`)
      };
    });
    const invariants = deriveEntries(context, doc, "Invariants", `${unit.id}/inv`);
    if (embedding?.status === "embedded") {
      const stack = embedding.placement.status === "resolved" ? embedding.placement.stack : "";
      context.claim(`${unit.id}/embedded`, "store", "embedded", embedding.parent, stack);
    } else if (datastore?.status === "resolved" && !datastore.isDefault)
      context.claim(`${unit.id}/datastore`, "store", "datastore", datastore.datastore, datastore.stack);
    return { purpose: doc.prose("Purpose"), fields, invariants };
  }
  const inputs = doc.tables("Inputs").filter(({ cells }) => cells[0]).map(({ header, cells }) => {
    const name = cells[0]?.replaceAll("`", "") ?? "";
    const hasRequiredColumn = header.length >= 4;
    const required = hasRequiredColumn ? cells[2] ?? "" : "";
    const description = hasRequiredColumn ? cells.slice(3).join("\x1F") : cells[2] ?? "";
    return {
      name,
      type: context.type(cells[1] ?? "", `input \`${name}\``),
      required,
      description,
      constraints: deriveConstraints(context, doc, "Inputs", name, `${unit.id}/input`)
    };
  });
  const outputs = doc.tables("Outputs").filter(({ cells }) => cells[0]).map(({ cells }) => {
    const name = cells[0]?.replaceAll("`", "") ?? "";
    return {
      name,
      type: context.type(cells[1] ?? "", `output \`${name}\``),
      description: cells.slice(2).join("\x1F")
    };
  });
  const touched = readTouchedFields(context, doc, unit.path);
  const groups = [...new Set(touched.map((field) => `${field.id}\x1F${field.asInput}\x1F${field.effect}`))].sort();
  const entities = [];
  for (const group of groups) {
    const [id = "", asInput = "", effect = ""] = group.split("\x1F");
    context.require("entity", id);
    const path = context.entityPath(id);
    if (path === undefined) {
      context.refuse("DR-R1", `## Entities names \`${id}\`, which resolves to no entity document on disk`);
      continue;
    }
    const entity = context.read(path);
    validateDomain(context, entity, "entity", path);
    const fields = touched.filter((field) => field.id === id).map((field) => ({
      field: field.field,
      touch: field.touch,
      type: context.type(field.type, `\`${id}\` field \`${field.field}\``),
      mapping: field.mapping,
      notes: field.notes,
      constraints: deriveConstraints(context, entity, "Fields", field.field)
    }));
    const touchedEntity = { id, as_input: asInput, effect, fields };
    const embedding = resolveEntityEmbedding(context, entity, path);
    const placement = embedding.status === "embedded" ? embedding.placement : resolveEntityDatastore(context.datastoreStack(), entity);
    if (placement.status === "resolved")
      touchedEntity.datastore = placement.datastore;
    if (embedding.status === "embedded")
      touchedEntity.embedded_in = embedding.parent;
    entities.push(touchedEntity);
  }
  const outputText = doc.section("Outputs").join(`
`);
  const outputEntity = !outputs.length && context.links(outputText).length ? linkId(context, unit.path, outputText).replaceAll("::", ".") : null;
  if (outputEntity === "")
    context.refuse("DR-R1", "## Outputs links a file that does not exist, so it names no entity document");
  const preconditions = deriveEntries(context, doc, "Preconditions", `${unit.id}/pre`);
  const behavior = deriveEntries(context, doc, "Behavior", `${unit.id}/step`);
  const postconditions = deriveEntries(context, doc, "Postconditions", `${unit.id}/post`);
  const errors = deriveEntries(context, doc, "Errors", `${unit.id}/error`);
  const exposure = deriveBindings(context, inputs.map(({ name }) => name), preconditions);
  const content = {
    purpose: doc.prose("Purpose"),
    inputs,
    outputs: { entity: outputEntity, fields: outputs },
    entities,
    preconditions,
    behavior,
    postconditions,
    errors
  };
  if (exposure === "private")
    content.private = true;
  return content;
}

// src/contracts/navigation-then.ts
var thenForm = /^set store `([^`]+)` from param `([^`]+)`$/;
function navigationThen(part) {
  const match = thenForm.exec(part);
  if (match === null)
    return null;
  return { key: (match[1] ?? "").trim(), param: (match[2] ?? "").trim() };
}

// src/contracts/outcome-parts.ts
var noOutcome = new Set(["", "-", "\u2014", "\u2013", "n/a", "none"]);
function outcomeParts(cell) {
  const value = normalizeText(cell);
  if (noOutcome.has(value))
    return [];
  return value.split("; ").map(normalizeText).filter((part) => !noOutcome.has(part));
}

// src/contracts/param-references.ts
function paramReferences(text) {
  return Array.from(text.matchAll(/param[ \t]+`([^`]+)`/g), (match) => match[1] ?? "");
}

// src/contracts/store-read.ts
var readForm = /^store `([^`]+)`$/;
function storeRead(cell) {
  const match = readForm.exec(cell.trim());
  if (match === null)
    return null;
  return (match[1] ?? "").trim();
}

// src/contracts/store-write.ts
var writeForm = /^(set|refresh) store `([^`]+)`$/;
function storeWrite(part) {
  const match = writeForm.exec(part);
  if (match === null)
    return null;
  return { form: match[1] === "set" ? "set" : "refresh", key: (match[2] ?? "").trim() };
}

// src/contracts/derive-binding-rows.ts
function deriveBindingRows(context, owner) {
  const doc = context.document;
  const rows = { parameters: [], data: [], dispatches: [], navigation: [], states: [] };
  for (const subsection of doc.subsections("Bindings")) {
    for (const { cells } of doc.tables("Bindings", subsection)) {
      const key = normalizeText(cells[0]?.replaceAll("`", "") ?? "");
      if (!key)
        continue;
      const second = cells[1] ?? "";
      const third = cells[2] ?? "";
      if (subsection === "Parameters") {
        const placement = normalizeText(second.replaceAll("`", ""));
        const required = normalizeText(cells[3]?.replaceAll("`", "") ?? "");
        const notes = cells[4] ?? "";
        const type = context.type(third, `parameter \`${key}\``);
        rows.parameters.push({ key, in: placement, type, required, notes });
        context.claim(`${owner.id}/param/${key}`, "test", placement, type?.name ?? "", required, notes);
      } else if (subsection === "Data") {
        const action = dataSource(context, owner, second);
        rows.data.push({ key, action, notes: third, params: paramReferences(`${second} ${third}`) });
        context.claim(`${owner.id}/data/${key}`, "test", action, third);
      } else if (subsection === "Dispatches") {
        const action = actionReference(context, owner, second);
        const onSuccess = outcome(context, owner, cells[3] ?? "");
        const onError = outcome(context, owner, cells.slice(4).join("\x1F"));
        rows.dispatches.push({ key, action, trigger: third, on_success: onSuccess, on_error: onError });
        context.claim(`${owner.id}/dispatch/${key}`, "test", action, third, onSuccess, onError);
      } else if (subsection === "Navigation") {
        const target = navigationTarget(context, second);
        context.require("screen", target, !owner.shell);
        const params = paramReferences(second);
        const then = navigationThenOutcome(context, owner, cells[3] ?? "");
        rows.navigation.push({ key, target, trigger: third, params, then });
        const payload = [`${target}${passedParameters(params)}`, third];
        if (then !== "none")
          payload.push(then);
        context.claim(`${owner.id}/nav/${key}`, "test", ...payload);
      } else if (subsection === "States") {
        rows.states.push({ key, when: second, presentation: third });
        context.claim(`${owner.id}/state/${key}`, "test", second, third);
      }
    }
  }
  return rows;
}
function dataSource(context, owner, cell) {
  const key = storeRead(cell);
  if (key === null)
    return actionReference(context, owner, cell);
  context.require("store", owner.face);
  return `store:${key}`;
}
function passedParameters(params) {
  if (!params.length)
    return "";
  return `(${params.join(",")})`;
}
function actionReference(context, owner, cell) {
  const id = linkId(context, context.unit.path, cell).replaceAll("::", ".");
  if (id && context.findUnit("action", id) === undefined)
    context.refuse("DR-R2", `binding names action \`${id}\`, which resolves to no action descriptor`);
  if (!id && cell.trim())
    context.refuse("DR-R2", `binding links \`${cell.trim()}\`, a file that does not exist, so it names no action descriptor`);
  context.require("action", id, !owner.shell);
  return id;
}
function navigationTarget(context, cell) {
  if (!context.links(cell).length)
    return "";
  const id = linkId(context, context.unit.path, cell);
  if (!id) {
    context.refuse("DR-R3", `transition target \`${cell.trim()}\` links a file that does not exist, so it names no screen id`);
    return id;
  }
  const resolved = context.resolveScreen(id);
  if (resolved === undefined)
    context.refuse("DR-R3", `transition target \`${id}\` resolves to no screen id in the vault`);
  return resolved ?? id;
}
function outcome(context, owner, cell) {
  const parts = outcomeParts(cell);
  if (!parts.length)
    return "none";
  return parts.map((part) => outcomePart(context, owner, part)).join(";");
}
function outcomePart(context, owner, part) {
  const write = storeWrite(part);
  if (write !== null) {
    context.require("store", owner.face);
    return `store-${write.form}:${write.key}`;
  }
  if (context.links(part).length) {
    const target = navigationTarget(context, part);
    context.require("screen", target, !owner.shell);
    return `nav:${target}${passedParameters(paramReferences(part))}`;
  }
  const match = /^(?:\u2192 )?(state|refresh) (.*)$/.exec(part);
  if (match)
    return `${match[1] ?? ""}:${normalizeText(match[2]?.replaceAll("`", "") ?? "")}`;
  return `unresolved:${part}`;
}
function navigationThenOutcome(context, owner, cell) {
  const parts = outcomeParts(cell);
  if (!parts.length)
    return "none";
  return parts.map((part) => {
    const then = navigationThen(part);
    if (then === null)
      return `unresolved:${part}`;
    context.require("store", owner.face);
    return `store-set:${then.key}<-${then.param}`;
  }).join(";");
}

// src/contracts/layout-key.ts
function layoutKey(cell) {
  return normalizeText(cell.replaceAll("`", "")).replaceAll(" ", "-");
}

// src/contracts/validate-binding-rows.ts
var sections = ["Parameters", "Data", "Dispatches", "Navigation", "States"];
function validateBindingRows(context, owner) {
  const doc = context.document;
  let subsection = "";
  for (const line of doc.section("Bindings")) {
    if (line.startsWith("### "))
      subsection = line.slice(4).trim();
    if (!subsection && /^\s*\|/.test(line))
      context.refuse("DR-S6", "binding rows sit under no subsection: every row belongs to ### Parameters, ### Data, ### Dispatches, ### Navigation or ### States");
  }
  const keys = new Map;
  for (const name of doc.subsections("Bindings")) {
    if (!sections.includes(name))
      context.refuse("DR-S6", `unknown bindings subsection: '### ${name}' (the set is closed: Parameters Data Dispatches Navigation States)`);
    if (owner.shell && name === "Parameters")
      context.refuse("DR-S6", "shell declares parameters: no route opens the shell, so its '## Bindings' has no '### Parameters'");
    const seen = keys.get(name) ?? new Set;
    keys.set(name, seen);
    for (const { cells } of doc.tables("Bindings", name)) {
      const key = cells[0]?.replaceAll("`", "").trim() ?? "";
      if (!key)
        context.refuse("DR-S7", `binding row has no key: a row under '### ${name}' declares nothing to key a claim on`);
      else if (seen.has(key))
        context.refuse("DR-S7", `duplicate binding key: '${key}' is used twice under '### ${name}'`);
      seen.add(key);
    }
  }
  const store = context.storeKeys(owner.face);
  for (const { cells } of doc.tables("Bindings", "Data")) {
    const key = storeRead(cells[1] ?? "");
    if (key !== null)
      requireStoreKey(context, owner, store, key, "reads", undefined);
  }
  for (const { cells } of doc.tables("Bindings", "Dispatches")) {
    const key = cells[0]?.replaceAll("`", "").trim() ?? "";
    validateOutcome(context, owner, store, cells[3] ?? "", keys, key, true);
    validateOutcome(context, owner, store, cells.slice(4).join("\x1F"), keys, key, false);
  }
  for (const { cells } of doc.tables("Bindings", "Navigation")) {
    const target = cells[1] ?? "";
    if (!hasLink(context, target) || linkId(context, context.unit.path, target).includes("/"))
      context.refuse("DR-S9", `navigation target is not a screen id: '${target}' \u2014 targets are linked screen ids, never routes`);
    for (const part of outcomeParts(cells[3] ?? "")) {
      const then = navigationThen(part);
      if (then === null)
        context.refuse("DR-S8", `navigation Then: '${part}' is not 'set store \`{key}\` from param \`{param}\`'`);
      else
        requireStoreKey(context, owner, store, then.key, "sets", "client");
    }
  }
  for (const { cells } of doc.tables("Bindings", "States")) {
    const when = cells[1] ?? "";
    const references = Array.from(when.matchAll(/`([^`]+)`/g), (match) => match[1] ?? "");
    const observesBinding = references.some((key) => keys.get("Data")?.has(key) || keys.get("Dispatches")?.has(key) || keys.get("Parameters")?.has(key));
    if (!/[dD]eviation/.test(when) && !observesBinding) {
      const key = cells[0]?.replaceAll("`", "") ?? "";
      context.refuse("DR-S10", `state not anchored: '${key}' names no declared data key, dispatch key, parameter or deviation in its When`);
    }
  }
  validateParameters(context, keys);
  return keys;
}
function requireStoreKey(context, owner, store, key, use, want) {
  const what = owner.shell ? "shell" : "screen";
  if (store === undefined) {
    context.refuse("DR-K3", `${what} ${use} store key '${key}', and face '${owner.face}' has no store (${owner.face}.store.md)`);
    return;
  }
  const kind = store.get(key);
  if (kind === undefined)
    context.refuse("DR-K3", `${what} ${use} store key '${key}', which the store of face '${owner.face}' does not declare`);
  else if (want !== undefined && kind !== want)
    context.refuse("DR-K3", `${what} ${use} store key '${key}', which is a ${kind} key \u2014 only a ${want} key can be`);
}
function validateParameters(context, keys) {
  const doc = context.document;
  for (const { cells } of doc.tables("Bindings", "Parameters")) {
    const key = cells[0]?.replaceAll("`", "").trim() ?? "";
    if (!key)
      continue;
    const placement = cells[1]?.replaceAll("`", "").trim() ?? "";
    const required = cells[3]?.replaceAll("`", "").trim().toLowerCase() ?? "";
    if (placement !== "path" && placement !== "query")
      context.refuse("DR-S13", `parameter placement: '${key}' is in '${placement}' \u2014 a parameter travels in 'path' or 'query'`);
    if (required !== "yes" && required !== "no")
      context.refuse("DR-S13", `parameter required value: '${key}' says '${required}' \u2014 required is 'yes' or 'no'`);
    if (placement === "path" && required === "no") {
      context.refuse("DR-S13", `parameter optional in path: '${key}' is a path segment, and a path segment cannot be absent \u2014 make it required or move it to the query`);
    }
  }
  for (const { cells } of doc.tables("Bindings", "Data")) {
    const key = cells[0]?.replaceAll("`", "").trim() ?? "";
    for (const reference of paramReferences(cells.slice(1).join(" "))) {
      if (!keys.get("Parameters")?.has(reference)) {
        context.refuse("DR-S14", `undeclared parameter: data row '${key}' relies on param '${reference}', which this screen does not declare under '### Parameters'`);
      }
    }
  }
  for (const { cells } of doc.tables("Bindings", "Navigation")) {
    const where = `navigation '${cells[0]?.replaceAll("`", "").trim() ?? ""}'`;
    validateTargetParameters(context, cells[1] ?? "", paramReferences(`${cells[1] ?? ""} ${cells[3] ?? ""}`), where);
  }
  for (const { cells } of doc.tables("Bindings", "Dispatches")) {
    const where = `dispatch '${cells[0]?.replaceAll("`", "").trim() ?? ""}'`;
    for (const outcome of [cells[3] ?? "", cells.slice(4).join("\x1F")]) {
      for (const part of outcomeParts(outcome)) {
        if (hasLink(context, part))
          validateTargetParameters(context, part, paramReferences(part), where);
      }
    }
  }
}
function validateTargetParameters(context, cell, references, where) {
  if (!hasLink(context, cell))
    return;
  const target = linkId(context, context.unit.path, cell);
  const path = target ? context.findUnit("screen", target) : undefined;
  if (path === undefined)
    return;
  const declared = new Set(context.read(path).tables("Bindings", "Parameters").map(({ cells }) => cells[0]?.replaceAll("`", "").trim() ?? ""));
  for (const reference of references) {
    if (!declared.has(reference)) {
      context.refuse("DR-S14", `undeclared parameter: ${where} passes param '${reference}', which ${target} does not declare under '### Parameters'`);
    }
  }
}
function hasLink(context, cell) {
  return context.links(cell).length > 0;
}
function validateOutcome(context, owner, store, cell, keys, dispatch, success) {
  let moves = 0;
  for (const outcome of outcomeParts(cell)) {
    const write = storeWrite(outcome);
    if (write !== null) {
      if (!success)
        context.refuse("DR-S8", `store write on error: '${outcome}' \u2014 a dispatch writes the store on success only`);
      else
        requireStoreKey(context, owner, store, write.key, write.form === "set" ? "sets" : "refreshes", write.form === "refresh" ? "server" : undefined);
      continue;
    }
    if (hasLink(context, outcome)) {
      moves += 1;
      if (linkId(context, context.unit.path, outcome).includes("/"))
        context.refuse("DR-S8", `navigate outcome is route-shaped: '${linkId(context, context.unit.path, outcome)}' \u2014 an outcome names a screen id, never a route`);
      continue;
    }
    const match = /^(?:\u2192 )?(state|refresh) (.*)$/.exec(outcome);
    if (match) {
      if (match[1] === "state")
        moves += 1;
      const key = match[2]?.replaceAll("`", "").trim() ?? "";
      const section = match[1] === "state" ? "States" : "Data";
      if (!keys.get(section)?.has(key))
        context.refuse("DR-S8", `unresolved outcome: '${key}' is not declared under '### ${section}'`);
    } else {
      context.refuse("DR-S8", `unresolved outcome: '${outcome}' is none of '\u2192 {link to a screen}', 'state \`{key}\`', 'refresh \`{key}\`', 'set store \`{key}\`' or 'refresh store \`{key}\`'`);
    }
  }
  if (moves > 1)
    context.refuse("DR-S8", `two outcomes leave one dispatch: '${dispatch}' navigates or enters a state twice on one side`);
}

// src/contracts/derive-layout.ts
function deriveLayout(context) {
  const { document: doc, unit } = context;
  refuseCatalogState(context);
  for (const link of linkIds(context, unit.path, doc.header("**Pattern:**")))
    context.require("pattern", catalogName(link));
  const geometry = layoutRows(context, "Geometry", "geometry", true).map(([element = "", property = "", value = "", source = "", key = ""]) => {
    context.claim(`${unit.id}/geometry/${key}`, "test", value);
    return { element: normalizeText(element.replaceAll("`", "")), property: normalizeText(property), value: normalizeText(value), source: normalizeText(source) };
  });
  if (!geometry.length)
    context.refuse("DR-C6", "layout entry declares no `## Geometry` table, and its measurements are the whole of what it owns");
  const breakpointRows = layoutRows(context, "Breakpoints", "breakpoint", false);
  const changes = new Map;
  for (const [, , change = "", , key = ""] of breakpointRows)
    changes.set(key, [...changes.get(key) ?? [], change]);
  for (const [key, keyChanges] of changes)
    context.claim(`${unit.id}/breakpoint/${key}`, "test", ...keyChanges);
  const breakpoints = breakpointRows.map(([range = "", region = "", change = "", source = ""]) => ({ range: normalizeText(range), region: normalizeText(region.replaceAll("`", "")), change: normalizeText(change), source: normalizeText(source) }));
  const bindings = shellBindings(context);
  if (context.isShellLayout(unit.id))
    context.claim(`${unit.id}/mount/every-route`, "test", "every route");
  const content = {
    purpose: normalizeText(doc.header("**Purpose:**")),
    frame: doc.bullets("Frame"),
    geometry,
    breakpoints,
    composition: doc.bullets("Composition"),
    variants: doc.bullets("Variants")
  };
  if (bindings !== undefined)
    content.bindings = bindings;
  return content;
}
function shellBindings(context) {
  if (!context.document.hasSection("Bindings"))
    return;
  const faces = shellFaces(context);
  const face = faces[0];
  if (faces.length !== 1 || face === undefined) {
    context.refuse("DR-K4", "shell binds data for several faces: name one face in 'faces:' \u2014 each face's shell binds its own store and bundles");
    return;
  }
  const owner = { id: context.unit.id, face, shell: true };
  validateBindingRows(context, owner);
  const { data, dispatches, navigation, states } = deriveBindingRows(context, owner);
  return { data, dispatches, navigation, states };
}
function shellFaces(context) {
  const declared = context.document.metadata.faces;
  if (Array.isArray(declared))
    return declared.map(String);
  if (typeof declared === "string" && declared.trim())
    return [declared.trim()];
  return [...context.faceIds()];
}
function layoutRows(context, section, what, unique) {
  const seen = new Set;
  const rows = [];
  for (const { cells } of context.document.tables(section)) {
    const first = layoutKey(cells[0] ?? "");
    const second = layoutKey(cells[1] ?? "");
    const key = first && second ? `${first}/${second}` : "";
    if (!key)
      context.refuse("DR-C4", `a ${what} row carries no key, so nothing can cite the claim it makes`);
    else if (unique && seen.has(key))
      context.refuse("DR-C4", `${what} key \`${key}\` is declared twice, so one of the two claims can never be told from the other`);
    else {
      seen.add(key);
      rows.push([cells[0] ?? "", cells[1] ?? "", cells[2] ?? "", cells[3] ?? "", key]);
    }
  }
  return rows;
}

// src/contracts/derive-process.ts
var stepEntry = /^`?(B\d+)`?\s*(?::|\u2014|-)?\s*(.*)$/;
var noEntry = /^none\.?$/i;
var actionId = /^[^.]+\.[^.]+\.[^.]+$/;
var storeKey = /(?:before|after|set|clear) store `[^`]+`/;
var runsValues = new Set(["once per tab", "once per device"]);
function deriveProcess(context) {
  const { document: doc, unit } = context;
  const trigger = doc.prose("Trigger");
  if (!trigger)
    context.refuse("DR-P1", "process has no trigger: `## Trigger` is absent or empty");
  for (const action of linkedIds(context, doc.section("Requires").join(`
`)).filter(isActionId))
    context.require("action", action);
  context.claim(`${unit.id}/trigger`, "test", trigger);
  const face = faceOf(context);
  const runs = runsOf(context, face);
  if (runs)
    context.claim(`${unit.id}/runs`, "test", runs);
  const before = sequence(context, "Before");
  const behavior = [];
  const steps = doc.bullets("Behaviour");
  for (const item of steps) {
    const match = stepEntry.exec(item);
    if (match === null)
      continue;
    const key = match[1] ?? "";
    const prose = readableText(context, match[2] ?? "");
    context.claim(`${unit.id}/step/${key}`, "test", "", prose);
    behavior.push({ key, head: null, prose, oracle: "test" });
  }
  if (face)
    requireFaceUnits(context, face, trigger, steps);
  const after = sequence(context, "After");
  return { purpose: doc.prose("Purpose"), trigger, ...runs ? { runs } : {}, before, behavior, after, affects: linkedIds(context, doc.section("Affects").join(`
`)) };
}
function faceOf(context) {
  const scope = context.unit.id.split(".")[0] ?? "";
  return context.faceIds().has(scope) ? scope : "";
}
function runsOf(context, face) {
  const written = context.document.prose("Runs");
  if (!written)
    return "";
  const runs = normalizeText(written.replaceAll("`", "")).replace(/\.$/, "");
  if (!face)
    context.refuse("DR-P3", "process has `## Runs`, which only a process scoped to a face has");
  else if (!runsValues.has(runs))
    context.refuse("DR-P3", `\`## Runs\` is \`${runs}\` \u2014 \`once per tab\` or \`once per device\``);
  return runs;
}
function requireFaceUnits(context, face, trigger, steps) {
  if (storeKey.test(trigger) || steps.some((step) => storeKey.test(step)))
    context.require("store", face);
  for (const link of context.links(steps.join(`
`))) {
    const screen = context.resolveScreen(link.target);
    if (screen !== undefined)
      context.require("screen", screen);
    else if (context.catalogPath(link.target, ["component"]) !== undefined)
      context.require("component", link.target);
  }
}
function sequence(context, section) {
  const { document: doc, unit } = context;
  const entries = [];
  for (const item of doc.bullets(section)) {
    if (noEntry.test(item.replaceAll("`", "").trim()))
      continue;
    const action = linkedIds(context, item).find(isActionId);
    if (action === undefined) {
      context.refuse("DR-P2", `a \`## ${section}\` entry links no action: \`${item}\``);
      continue;
    }
    if (entries.some((entry) => entry.action === action)) {
      context.refuse("DR-P2", `\`## ${section}\` links \`${action}\` twice, so its two entries can never be told apart`);
      continue;
    }
    const prose = readableText(context, item);
    const earlier = entries.map((entry) => entry.action).join(",");
    context.require("action", action);
    context.claim(`${unit.id}/${section.toLowerCase()}/${action}`, "test", action, earlier, prose);
    entries.push({ action, prose });
  }
  return entries;
}
function linkedIds(context, text) {
  return context.links(text).map((link) => link.target).filter((id) => id !== "");
}
function isActionId(id) {
  return actionId.test(id);
}
function readableText(context, text) {
  return normalizeText(context.reading.plainText(text));
}

// src/contracts/validate-screen.ts
function validateScreen(context) {
  validateIdentity(context);
  const doc = context.document;
  const missing = ["Purpose", "Bindings"].filter((name) => !doc.hasSection(name)).map((name) => `## ${name}`);
  if (!doc.visible.some((line) => line.startsWith("# ")))
    missing.push("H1 title");
  if (!doc.visible.some((line) => line.startsWith("**Features:**")))
    missing.push("**Features:** line");
  if (missing.length)
    context.refuse("DR-S4", `screen file missing required part(s): ${missing.join(",")}`);
  const empty = ["Purpose", "Bindings"].filter((name) => doc.hasSection(name) && !doc.section(name).some((line) => line.trim()));
  if (empty.length)
    context.refuse("DR-S4", `screen file has empty section(s): ${empty.join(",")}`);
  if (doc.hasSection("Instantiation"))
    context.refuse("DR-S5", "screen file carries a retired section: ## Instantiation \u2014 its declarations move to keyed ## Bindings rows");
  const keys = validateBindingRows(context, { id: context.unit.id, face: context.unit.face ?? "", shell: false });
  validatePatternJoin(context, keys);
}
function validateIdentity(context) {
  const { document: doc, unit } = context;
  const missing = ["id", "module", "screen", "lifecycle"].filter((name) => !doc.scalar(name));
  if (missing.length)
    context.refuse("DR-S1", `screen missing frontmatter field(s): ${missing.join(",")}`);
  const lifecycle = doc.scalar("lifecycle");
  if (lifecycle && !["draft", "accepted", "stable", "superseded"].includes(lifecycle))
    context.refuse("DR-S2", `invalid screen lifecycle value: '${lifecycle}'`);
  const id = doc.scalar("id");
  const module = doc.scalar("module");
  const screen = doc.scalar("screen");
  const face = faceOf2(id);
  if (id && !/^[^.]+\.[^.]+$/.test(id))
    context.refuse("DR-S2", `screen id shape: '${id}' is not '{face}.{slug}'`);
  else if (id && !context.faceIds().has(face))
    context.refuse("DR-S2", `screen id '${id}' names face '${face}', which no *.face.md declares`);
  if (lifecycle === "superseded") {
    const replacement = linkId(context, unit.path, doc.scalar("superseded_by"));
    if (!replacement || context.resolveScreen(replacement) === undefined)
      context.refuse("DR-S2", "screen superseded without a resolving superseded_by screen id");
  }
  const title = doc.visible.find((line) => line.startsWith("# ")) ?? "";
  if (/`\/[^`]*`/.test(title))
    context.refuse("DR-S3", "screen carries an authored route in the H1 \u2014 routes derive from module + screen");
  for (const candidate of context.candidates) {
    if (candidate.kind !== "screen" || candidate.path === unit.path)
      continue;
    const other = context.read(candidate.path);
    if (id && other.scalar("id") === id)
      context.refuse("DR-S2", `duplicate screen id: '${id}' is also declared by ${candidate.path}`);
    const sameRoute = module && screen && other.scalar("module") === module && other.scalar("screen") === screen;
    const sameFace = faceOf2(other.scalar("id")) === face;
    if (sameRoute && sameFace) {
      context.refuse("DR-S2", `route collision: '${module}/${screen}' is derived by this screen and by ${candidate.path} in the same face`);
    }
  }
}
function faceOf2(id) {
  return id.split(".")[0] ?? "";
}
function validatePatternJoin(context, keys) {
  const doc = context.document;
  if (!doc.hasSection("Bindings"))
    return;
  const pattern = linkIds(context, context.unit.path, doc.header("**Pattern:**"))[0];
  const path = pattern ? context.catalogPath(pattern) : undefined;
  if (path) {
    for (const { cells } of context.read(path).tables("Regions")) {
      if (cells[1]?.replaceAll("`", "").toLowerCase() !== "required")
        continue;
      const kinds = (cells[2] ?? "").replaceAll("`", "").toLowerCase().split(/[,|\s]+/).filter((kind) => ["data", "dispatch", "nav"].includes(kind));
      const subsectionByKind = { data: "Data", dispatch: "Dispatches", nav: "Navigation" };
      const have = kinds.some((kind) => keys.get(subsectionByKind[kind] ?? "")?.size);
      if (kinds.length && !have)
        context.refuse("DR-S11", `pattern join: required region '${cells[0] ?? ""}' of ${typedName(path)} accepts ${kinds.join(" ")} and this screen declares no such binding`);
    }
  }
  if (context.unit.lifecycle === "stable") {
    for (const component of linkIds(context, context.unit.path, doc.header("**Components:**"))) {
      const path = context.catalogPath(component);
      if (path && context.read(path).header("**State:**") === "to-extract")
        context.refuse("DR-S12", `stable screen declares a to-extract component: ${typedName(path)} is not implemented yet`);
    }
  }
}

// src/contracts/derive-screen.ts
function deriveScreen(context) {
  const { document: doc, unit } = context;
  validateScreen(context);
  const target = linkIds(context, unit.path, doc.header("**Pattern:**"))[0];
  let pattern = null;
  if (target === "")
    context.refuse("DR-R4", `**Pattern:** links \`${doc.header("**Pattern:**")}\`, a file that does not exist, so it names no pattern entry`);
  else if (target) {
    const path = context.catalogPath(target) ?? null;
    if (path === null)
      context.refuse("DR-R4", `**Pattern:** names \`${target}\`, which resolves to no pattern entry`);
    pattern = { id: catalogName(target), path };
    context.require("pattern", pattern.id);
  }
  const layouts = linkIds(context, unit.path, doc.header("**Layout:**")).map((target) => {
    const path = context.catalogPath(target, ["layout"]) ?? null;
    if (path === null)
      context.refuse("DR-R4", `**Layout:** names \`${target || doc.header("**Layout:**")}\`, which resolves to no layout entry`);
    const id = catalogName(target);
    context.require("layout", id);
    return { id, path };
  });
  const shell = context.shellLayoutOf(unit.face ?? "");
  if (context.catalogPath(shell, ["layout"]) !== undefined)
    context.require("layout", shell);
  const components = linkIds(context, unit.path, doc.header("**Components:**")).map((target) => {
    const path = context.catalogPath(target) ?? null;
    if (path === null)
      context.refuse("DR-R4", `**Components:** names \`${target || doc.header("**Components:**")}\`, which resolves to no component entry`);
    const id = catalogName(target);
    context.require("component", id);
    return { id, path, state: path === null ? "" : context.read(path).header("**State:**") };
  });
  const bindings = deriveBindingRows(context, { id: unit.id, face: unit.face ?? "", shell: false });
  return {
    purpose: doc.prose("Purpose"),
    features: doc.header("**Features:**").split(",").map(normalizeText).filter(Boolean),
    pattern,
    layouts,
    components,
    bindings,
    route: deriveRoute(unit.module, unit.screen, bindings.parameters)
  };
}
function deriveRoute(module, screen, parameters) {
  const path = parameters.filter((parameter) => parameter.in === "path").map((parameter) => String(parameter.key));
  const segments = path.map((key) => `/{${key}}`).join("");
  return { module, screen, default: `/${module ?? ""}/${screen ?? ""}${segments}`, path };
}

// src/contracts/closest-name.ts
function closestName(name, candidates) {
  let best;
  let bestDistance = Math.max(2, Math.floor(name.length / 3)) + 1;
  for (const candidate of [...candidates].sort()) {
    const distance = editDistance(name, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}
function editDistance(left, right) {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1;row <= left.length; row++) {
    const current = [row];
    for (let column = 1;column <= right.length; column++) {
      const substitution = (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1);
      current.push(Math.min((previous[column] ?? 0) + 1, (current[column - 1] ?? 0) + 1, substitution));
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

// src/contracts/derive-store.ts
var errorClasses = new Set(["unauthenticated", "forbidden", "not-found", "unavailable", "other"]);
var persistValues = new Set(["none", "session", "local"]);
var empty = new Set(["", "-", "\u2014", "\u2013"]);
var changeTrigger = /^on change of `([^`]+)`$/;
function deriveStore(context) {
  const { document: doc, unit } = context;
  validateFace(context);
  const declared = new Set;
  const server = [];
  const watches = new Map;
  for (const { cells } of doc.tables("Server keys")) {
    const key = declareKey(context, declared, cells[0] ?? "", "Server keys");
    if (key === "")
      continue;
    const action = serverAction(context, key, cells[1] ?? "");
    const load = loadTrigger(context, key, cells[2] ?? "");
    if (load.startsWith("on-change:"))
      watches.set(key, load.slice("on-change:".length));
    const ownCell = normalizeText(cells[3] ?? "");
    const onError = empty.has(ownCell) ? "default" : outcome2(context, ownCell, `server key '${key}' On error`);
    server.push({ key, action, load, on_error: onError });
  }
  const client = [];
  for (const { cells } of doc.tables("Client keys")) {
    const key = declareKey(context, declared, cells[0] ?? "", "Client keys");
    if (key === "")
      continue;
    const type = context.type(cells[1] ?? "", `client key \`${key}\``);
    const initialCell = normalizeText(cells[2] ?? "");
    const initial = empty.has(initialCell) ? null : initialCell;
    const persist = normalizeText((cells[3] ?? "").replaceAll("`", ""));
    if (!persistValues.has(persist))
      context.refuse("DR-K2", `client key '${key}' Persist is '${persist}' \u2014 one of 'none', 'session' or 'local'`);
    client.push({ key, type: type?.name ?? "", initial, persist });
  }
  validateWatches(context, declared, watches);
  const onError = [];
  for (const { cells } of doc.tables("On error")) {
    const errorClass = normalizeText((cells[0] ?? "").replaceAll("`", ""));
    if (!errorClass)
      continue;
    if (!errorClasses.has(errorClass))
      context.refuse("DR-K2", `error class '${errorClass}' is not one of unauthenticated, forbidden, not-found, unavailable, other`);
    if (onError.some((row) => row.class === errorClass))
      context.refuse("DR-K2", `error class '${errorClass}' has two rows under '## On error'`);
    onError.push({ class: errorClass, outcome: outcome2(context, normalizeText(cells[1] ?? ""), `error class '${errorClass}' outcome`) });
  }
  for (const row of server) {
    context.claim(`${unit.id}/store/${row.key}/load`, "test", row.action, row.load);
    if (row.on_error !== "default")
      context.claim(`${unit.id}/store/${row.key}/on-error`, "test", row.on_error);
  }
  for (const row of client) {
    context.claim(`${unit.id}/store/${row.key}/initial`, "test", row.type, row.initial ?? "");
    context.claim(`${unit.id}/store/${row.key}/persist`, "test", row.persist);
  }
  for (const row of onError)
    context.claim(`${unit.id}/store/on-error/${row.class}`, "test", row.outcome);
  return { purpose: doc.prose("Purpose"), server, client, on_error: onError };
}
function validateFace(context) {
  const face = context.unit.id;
  const faces = context.faceIds();
  if (!faces.has(face)) {
    const closest = closestName(face, faces);
    const hint = closest === undefined ? "" : ` \u2014 did you mean '${closest}' (${closest}.store.md)?`;
    context.refuse("DR-K1", `store names face '${face}', which no face declares (no ${face}.face.md) \u2014 the file is {face}.store.md${hint}`);
  }
  const twins = context.candidates.filter((candidate) => candidate.kind === "store" && candidate.path !== context.unit.path && typedName(candidate.path) === face);
  for (const twin of twins)
    context.refuse("DR-K1", `two stores share face '${face}': ${twin.path} is the other`);
}
function declareKey(context, declared, cell, section) {
  const key = normalizeText(cell.replaceAll("`", ""));
  if (!key) {
    context.refuse("DR-K2", `store row has no key: a row under '## ${section}' declares nothing to key a claim on`);
    return "";
  }
  if (declared.has(key))
    context.refuse("DR-K2", `duplicate store key: '${key}' is declared twice across '## Server keys' and '## Client keys'`);
  declared.add(key);
  return key;
}
function serverAction(context, key, cell) {
  const id = context.links(cell).length ? linkId(context, context.unit.path, cell).replaceAll("::", ".") : "";
  if (!id) {
    context.refuse("DR-R2", `server key '${key}' links no action: its 'Action' cell is a link to the action that loads it`);
    return "";
  }
  if (context.findUnit("action", id) === undefined)
    context.refuse("DR-R2", `server key '${key}' names action \`${id}\`, which resolves to no action descriptor`);
  context.require("action", id, false);
  return id;
}
function loadTrigger(context, key, cell) {
  const load = normalizeText(cell);
  if (load === "start-up")
    return "start-up";
  if (load === "first read")
    return "first-read";
  const watched = changeTrigger.exec(load)?.[1]?.trim();
  if (watched)
    return `on-change:${watched}`;
  context.refuse("DR-K2", `server key '${key}' Load is '${load}' \u2014 one of 'start-up', 'first read' or 'on change of \`{key}\`'`);
  return load;
}
function validateWatches(context, declared, watches) {
  for (const [key, watched] of watches) {
    if (watched === key) {
      context.refuse("DR-K2", `server key '${key}' loads on change of itself`);
      continue;
    }
    if (!declared.has(watched)) {
      context.refuse("DR-K2", `server key '${key}' loads on change of '${watched}', which this store does not declare`);
      continue;
    }
    const visited = new Set([key]);
    let next = watched;
    while (next !== undefined && !visited.has(next)) {
      visited.add(next);
      next = watches.get(next);
    }
    if (next === key)
      context.refuse("DR-K2", `server key '${key}' loads on a chain of 'on change of' that comes back to it`);
  }
}
function outcome2(context, cell, where) {
  if (cell === "keep" || cell === "clear")
    return cell;
  if (context.links(cell).length) {
    const id = linkId(context, context.unit.path, cell);
    const resolved = id ? context.resolveScreen(id) : undefined;
    if (resolved === undefined)
      context.refuse("DR-R3", `${where} names \`${id || cell}\`, which resolves to no screen id in the vault`);
    return `nav:${resolved ?? id}`;
  }
  context.refuse("DR-K2", `${where} is '${cell}' \u2014 'keep', 'clear' or '\u2192 [{screen-id}]({path})'`);
  return `unresolved:${cell}`;
}

// src/contracts/derive-content.ts
function deriveContent(context) {
  const kind = context.unit.kind;
  if (kind === "entity" || kind === "action")
    return deriveDomain(context);
  if (kind === "screen")
    return deriveScreen(context);
  if (kind === "layout")
    return deriveLayout(context);
  if (kind === "bundle")
    return deriveBundle(context);
  if (kind === "process")
    return deriveProcess(context);
  if (kind === "store")
    return deriveStore(context);
  return deriveCatalog(context);
}

// src/contracts/read-guard-owners.ts
var ownerMarker = "**Guard owner:**";
function readGuardOwners(profile) {
  const owners = [];
  for (const line of profile.visibleSection("Bindings")) {
    if (!line.startsWith(ownerMarker))
      continue;
    const rest = line.slice(ownerMarker.length).trim();
    const quoted = /`([^`]*)`/.exec(rest)?.[1];
    const owner = (quoted ?? rest).trim().replaceAll("::", ".");
    owners.push(owner);
  }
  return owners;
}

// src/contracts/derive-guard-owner.ts
function deriveGuardOwner(context) {
  const profilePath = context.binding?.profile ?? context.privateBindingProfile;
  if (profilePath === undefined)
    return;
  const owners = readGuardOwners(context.read(profilePath));
  if (owners.length === 0)
    return;
  const { unit } = context;
  if (context.binding === undefined || !isGuardedAction(context.document))
    return owners.length === 1 && owners[0] === unit.id ? unit.id : undefined;
  const owner = owners[0] ?? "";
  if (owners.length > 1) {
    refuseOwner(context, profilePath, `has ${String(owners.length)} \`**Guard owner:**\` lines; one action builds the guard`);
    return;
  }
  const ownerPath = context.findUnit("action", owner);
  if (ownerPath === undefined) {
    refuseOwner(context, profilePath, `names \`${owner}\` on \`**Guard owner:**\`, which is no action of ${context.specRoot}`);
    return;
  }
  if (isGuardedAction(context.read(ownerPath))) {
    refuseOwner(context, profilePath, `names \`${owner}\` on \`**Guard owner:**\`, an action whose guard is not public`);
    return;
  }
  context.require("action", owner);
  return owner;
}
function refuseOwner(context, profilePath, problem) {
  context.refuse("DR-B2", `## Bindings in ${profilePath} ${problem}`, profilePath, `name on one \`**Guard owner:**\` line in ## Bindings one action of ${context.specRoot} that is not a guarded action`);
}

// src/contracts/derive-contract.ts
function deriveContract(repoRoot, kind, target, byFile = false, env = process.env, reading = markdownReading) {
  const context = new DerivationContext(repoRoot, kind, target, byFile, env, reading);
  const content = deriveContent(context);
  const guardOwner = deriveGuardOwner(context);
  const { unit, refused, claims } = context;
  if (refused.length)
    return { schema: "inspire.derived-contract/1", unit, refused: refused.sort((left, right) => compareText(JSON.stringify(left), JSON.stringify(right))) };
  const requires = [...context.requirements.values()].sort((left, right) => compareText(`${left.kind}\x1F${left.id}`, `${right.kind}\x1F${right.id}`));
  const contract = { schema: "inspire.derived-contract/1", unit, ...content, requires, claims };
  if (guardOwner !== undefined)
    contract["guard_owner"] = guardOwner;
  return contract;
}

// src/kb/find-wikilinks.ts
function findWikilinks(text) {
  return scanMarkdown(text).links.filter((link) => link.form === "wiki");
}

// src/remap/parse-conversion-links.ts
function parseConversionLinks(text, from) {
  const wikilinks = findWikilinks(text).map(({ inner, start, end }) => {
    const pipe = inner.indexOf("|");
    const target = (pipe === -1 ? inner : inner.slice(0, pipe)).replace(/\\$/, "");
    const alias = pipe === -1 ? null : inner.slice(pipe + 1);
    const written = writtenParts(target);
    const named = alias !== null && alias !== "";
    const text = named ? alias : convertedText(written);
    const unlinked = named ? alias : `${written.file}${written.anchor}`;
    return { form: "wiki", target, alias, text, written: inner, embed: false, unlinked, path: "", start, end };
  });
  const markdown = parseLinks(text, from).filter((link) => !wikilinks.some((wiki) => link.start < wiki.end && wiki.start < link.end)).map((link) => ({ ...link, start: link.embed ? link.start - 1 : link.start, form: "md", alias: null, unlinked: link.written }));
  return [...wikilinks, ...markdown].sort((left, right) => left.start - right.start);
}
function writtenParts(target) {
  const written = target.trim();
  const hash = written.indexOf("#");
  if (hash === -1)
    return { file: written, anchor: "" };
  return { file: written.slice(0, hash).trim(), anchor: written.slice(hash) };
}
function convertedText({ file, anchor }) {
  if (file === "" && anchor !== "")
    return anchor.slice(1);
  return file.slice(file.lastIndexOf("/") + 1);
}

// src/remap/pre-conversion-reading.ts
var preConversionReading = {
  links: (text, from, linkedId) => parseConversionLinks(text, from).map((link) => readLink(link, linkedId)),
  plainText: (text) => reduceSpecLinks(text).replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2").replace(/\[\[([^\]]*)\]\]/g, "$1")
};
function readLink(link, linkedId) {
  if (link.form === "md") {
    const id = linkedId(link.path);
    return { id, target: id, start: link.start };
  }
  const written = link.alias ?? link.target;
  return { id: written.split("#")[0]?.trim() ?? "", target: targetId(link.target, written), start: link.start };
}
function targetId(target, written) {
  const alias = written.split("|")[0] ?? "";
  const named = (alias.includes("::") ? alias : target).split("#")[0]?.trim() ?? "";
  const segment = named.slice(named.lastIndexOf("/") + 1).replace(/\.md$/, "");
  return typedName(`${segment}.md`).replaceAll("::", ".");
}

// src/run-derive.ts
var kinds = ["entity", "action", "screen", "component", "pattern", "layout", "bundle", "process", "store"];
var usage = `Usage: derive <${kinds.join("|")}> <id> | --file <path> [--reading pre-conversion]`;
function derive(given) {
  const isPreConversion = given.at(-2) === "--reading" && given.at(-1) === "pre-conversion";
  const args = isPreConversion ? given.slice(0, -2) : given;
  const kind = args[0];
  if (kind === undefined || !kinds.includes(kind))
    throw new DerivationError(2, usage);
  const byFile = args[1] === "--file" || args[1]?.startsWith("--file=") === true;
  let target = args[1];
  if (args[1] === "--file")
    target = args[2];
  else if (byFile)
    target = args[1]?.slice("--file=".length);
  if (!target || target.startsWith("-") || args.length !== (args[1] === "--file" ? 3 : 2))
    throw new DerivationError(2, usage);
  const contract = deriveContract(process.cwd(), kind, target, byFile, process.env, isPreConversion ? preConversionReading : markdownReading);
  console.log(JSON.stringify(contract, null, 2));
  if (contract.refused) {
    for (const refusal of contract.refused)
      console.error(`${refusal.target}: ${refusal.message}
  remedy: ${refusal.remedy}`);
    process.exitCode = 4;
  }
}
function runDerive(args) {
  try {
    derive(args);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = error instanceof DerivationError ? error.exitCode : 1;
  }
}

// src/run-links.ts
import { readFileSync as readFileSync7, writeFileSync } from "fs";
import { join } from "path";

// src/kb/link-cache-name.ts
function linkCacheName(file) {
  return file.replaceAll("%", "%25").replaceAll("/", "%2F");
}

// src/kb/link-positions.ts
import { readFileSync as readFileSync4 } from "fs";

// src/kb/byte-link-path.ts
function byteLinkPath(target) {
  const written = Buffer.from(target.replace(/[#?].*$/s, ""), "latin1").toString("utf8");
  return Buffer.from(decodeLinkPath(written), "utf8").toString("latin1");
}

// src/kb/escape-field.ts
function escapeField(value) {
  return value.replaceAll("\\", "\\\\").replaceAll("\t", "\\t");
}

// src/kb/link-positions.ts
function linkPositions(file, name) {
  const source = readFileSync4(file, "latin1");
  const scan = scanMarkdown(source);
  const starts = [0];
  for (let at = source.indexOf(`
`);at !== -1; at = source.indexOf(`
`, at + 1))
    starts.push(at + 1);
  const rows = [`F	${escapeField(name)}
`];
  for (const link of scan.links) {
    const column = link.start - (starts[link.line - 1] ?? 0) + 1;
    const length = link.end - link.start;
    const frontmatter = link.line > 1 && link.line < scan.frontmatterEnd ? 1 : 0;
    if (link.form === "wiki")
      rows.push(`W	${link.line}	${frontmatter}	${column}	${length}
`);
    else if (!link.nested) {
      const bracket = (link.form === "embed" ? 1 : 0) + link.written.length + 2;
      rows.push(`M	${link.line}	${frontmatter}	${column}	${length}	${bracket}	${escapeField(link.target)}	${escapeField(byteLinkPath(link.target))}
`);
    }
  }
  rows.push(`C	${scan.wikilinksInCode}
`);
  return rows.join("");
}

// src/kb/link-record.ts
import { readFileSync as readFileSync5 } from "fs";
function linkRecord(file) {
  const scan = scanMarkdown(readFileSync5(file, "utf8"));
  const links = scan.links.map(({ line, form, target, text }) => ({ line, form, target, text }));
  const code = scan.code.map(({ kind, from, to, text }) => {
    if (kind === "span")
      return { kind, from, to, text };
    return { kind, from, to };
  });
  return `${JSON.stringify({ links, code })}
`;
}

// src/kb/link-rows.ts
import { readFileSync as readFileSync6 } from "fs";

// src/kb/join-link-path.ts
function joinLinkPath(directory, path) {
  const fromRoot = path.startsWith("/");
  const absolute = fromRoot || directory.startsWith("/");
  const written = fromRoot ? path : `${directory}/${path}`;
  const kept = [];
  for (const segment of written.split("/")) {
    if (segment === "" || segment === ".")
      continue;
    const last = kept[kept.length - 1];
    if (segment === ".." && last !== undefined && last !== "..")
      kept.pop();
    else if (segment !== ".." || !absolute)
      kept.push(segment);
  }
  const joined = kept.join("/");
  return absolute ? `/${joined}` : joined;
}

// src/kb/link-rows.ts
var fromRepositoryRoot = "\x1D";
function linkRows(file, wikilinks) {
  const slash = file.lastIndexOf("/");
  const directory = slash === -1 ? "." : file.slice(0, slash);
  const rows = [];
  for (const link of scanMarkdown(readFileSync6(file, "latin1")).links) {
    if (link.form === "wiki" && !wikilinks)
      continue;
    let path = "";
    if (link.form !== "wiki") {
      const written = byteLinkPath(link.target);
      path = joinLinkPath(directory, written);
      if (written.startsWith("/"))
        path = `${fromRepositoryRoot}${path}`;
    }
    const target = link.target.replaceAll("\t", " ");
    const text = link.text.replaceAll("\t", " ");
    rows.push(`${link.line}	${link.form}	${target}	${text === "" ? target : text}	${path}
`);
  }
  return rows.join("");
}

// src/run-links.ts
var usage2 = "Usage: links <file> [wiki] | links --positions [--root DIR] (--list FILE | <file>...) | links --record <file> | links --cache DIR --list FILE";
function runLinks(args) {
  const [first, ...rest] = args;
  if (first === undefined) {
    console.error(usage2);
    process.exitCode = 2;
    return;
  }
  if (first === "--cache") {
    writeCache(rest);
    return;
  }
  let output;
  if (first === "--record")
    output = recordOutput(rest);
  else if (first === "--positions")
    output = positionsOutput(rest);
  else
    output = linkRows(first, rest[0] === "wiki");
  process.stdout.write(Buffer.from(output, first === "--record" ? "utf8" : "latin1"));
}
function recordOutput(args) {
  const file = args[0];
  if (file === undefined)
    throw new Error(usage2);
  return linkRecord(file);
}
function positionsOutput(args) {
  let root = "";
  const names = [];
  for (let index = 0;index < args.length; index++) {
    const arg = args[index] ?? "";
    if (arg === "--root")
      root = args[++index] ?? "";
    else if (arg === "--list")
      names.push(...readFileSync7(args[++index] ?? "", "latin1").split(`
`).filter((line) => line !== ""));
    else
      names.push(arg);
  }
  return names.map((name) => linkPositions(root === "" ? name : join(root, name), name)).join("");
}
function writeCache(args) {
  const [directory, flag, list] = args;
  if (directory === undefined || flag !== "--list" || list === undefined || args.length !== 3)
    throw new Error(usage2);
  for (const name of readFileSync7(list, "latin1").split(`
`).filter((line) => line !== "")) {
    let rows;
    try {
      rows = linkRows(name, true);
    } catch {
      continue;
    }
    writeFileSync(`${directory}/${linkCacheName(name)}`, Buffer.from(rows, "latin1"));
  }
}

// src/run-project.ts
import { readFileSync as readFileSync14 } from "fs";

// src/kb/list-kb-link-problems.ts
import { existsSync, readFileSync as readFileSync8 } from "fs";
import { resolve as resolve6 } from "path";

// src/kb/list-kb-markdown.ts
function listKbMarkdown(repoRoot, roots) {
  const files = new Set(roots.flatMap((root) => listMarkdownFiles(repoRoot, root)));
  return [...files].filter((path) => !path.endsWith(".template.md") && !path.split("/").includes("_migration")).sort((left, right) => Buffer.compare(Buffer.from(left), Buffer.from(right)));
}

// src/kb/list-kb-link-problems.ts
function listKbLinkProblems(repoRoot, kbRoot, specRoot) {
  const problems = new Set;
  for (const path of listKbMarkdown(repoRoot, [kbRoot, specRoot])) {
    const text = readFileSync8(resolve6(repoRoot, path), "utf8");
    if (findWikilinks(text).length > 0)
      problems.add(`${path} holds a wikilink`);
    for (const link of parseLinks(text, path)) {
      if (!existsSync(resolve6(repoRoot, link.path)))
        problems.add(`${path} links to ${link.path}, which does not exist`);
    }
  }
  return problems;
}

// src/planner/resolve-layer-profiles.ts
import { readFileSync as readFileSync9, statSync as statSync2 } from "fs";
import { resolve as resolve7 } from "path";
function resolveLayerProfiles(repoRoot, env) {
  const { kbRoot, specRoot } = readKbRoots(env);
  const reader = createReader(repoRoot);
  const stackPath = `${kbRoot}/00_bootstrap/stack.md`;
  const stack = reader.exists(stackPath) ? reader.read(stackPath) : undefined;
  const skills = new Map(listProjectSkills(repoRoot, reader).map((path) => [path, reader.read(path)]));
  const frontend = [];
  const backend = [];
  const frameworks = new Set;
  for (const path of selectStackSkills(stack, skills)) {
    const skill = reader.read(path);
    const id = skill.scalar("stack");
    const layer = skill.scalar("layer");
    if (layer !== "backend")
      frontend.push(id);
    if (layer !== "frontend")
      backend.push(id);
    if (isFramework(skill))
      frameworks.add(id);
  }
  const specFiles = listMarkdownFiles(repoRoot, specRoot);
  return {
    frontend: [...new Set(frontend)],
    backend: [...new Set(backend)],
    faces: declaredProfiles(specFiles.filter((path) => path.endsWith(".face.md")), reader, skills),
    bundles: declaredProfiles(specFiles.filter((path) => path.endsWith(".bundle.md")), reader, skills),
    databaseStacks: databaseStacks(stack, frameworks)
  };
}
function isFramework(skill) {
  return skill.scalar("layer") === "backend" && normalizeText(skill.section("Bindings").join(`
`)) !== "";
}
function databaseStacks(stack, frameworks) {
  const databases = new Map;
  for (const [datastore, stackId] of readDatastores(stack).stacks) {
    if (!frameworks.has(stackId))
      databases.set(datastore, stackId);
  }
  return databases;
}
function declaredProfiles(paths, reader, skills) {
  const declared = new Map;
  for (const path of paths) {
    const document = reader.read(path);
    const profiles = document.metadata.profiles;
    if (!Array.isArray(profiles) || profiles.length === 0)
      continue;
    const ids = selectProfileSkills(profiles.map(String), skills).map((skill) => reader.read(skill).scalar("stack"));
    declared.set(document.scalar("id") || declaredFallbackId(path), [...new Set(ids)]);
  }
  return declared;
}
function createReader(repoRoot) {
  return {
    exists: (path) => statSync2(resolve7(repoRoot, path), { throwIfNoEntry: false })?.isFile() === true,
    read: (path) => new MarkdownDocument(readFileSync9(resolve7(repoRoot, path), "utf8"))
  };
}
function declaredFallbackId(path) {
  if (path.endsWith(".bundle.md"))
    return bundleNameId(path);
  return typedName(path);
}

// src/project/list-wikilink-files.ts
import { readFileSync as readFileSync10 } from "fs";
import { resolve as resolve8 } from "path";
function listWikilinkFiles(repoRoot, kbRoot, specRoot) {
  return listKbMarkdown(repoRoot, [kbRoot, specRoot]).filter((path) => findWikilinks(readFileSync10(resolve8(repoRoot, path), "utf8")).length > 0);
}

// src/project/read-document.ts
function readDocument(source) {
  const document = new MarkdownDocument(source);
  const sections = document.sectionNames().map((name) => ({ name, text: document.section(name).join(`
`) }));
  return { metadata: document.metadata, sections };
}

// src/project/read-feature-files.ts
import { existsSync as existsSync2, readFileSync as readFileSync11 } from "fs";

// src/project/acceptance-criteria-lines.ts
function acceptanceCriteriaLines(source) {
  const raw = source.split(`
`);
  const end = raw[0] === "---" ? raw.indexOf("---", 1) : 0;
  if (end < 0)
    return [];
  const lines = raw.slice(end > 0 ? end + 1 : 0);
  const visible = visibleLines(lines.map((line) => line.replace(/\r$/, "")));
  const section = [];
  let capture = false;
  for (const [index, line] of lines.entries()) {
    const heading = visible[index] ?? "";
    if (heading.startsWith("## ") && sectionName(heading.slice(3).trim(), "feature") === "Acceptance criteria")
      capture = true;
    else if (capture && heading.startsWith("## "))
      break;
    else if (capture)
      section.push(line);
  }
  return section;
}

// src/project/frontmatter-id.ts
var {YAML: YAML2 } = globalThis.Bun;
function frontmatterId(source) {
  const lines = source.split(`
`);
  if (!/^---[ \t\v\f\r]*$/.test(lines[0] ?? ""))
    return "";
  const end = lines.findIndex((line, index) => index > 0 && line.startsWith("---"));
  let metadata;
  try {
    metadata = YAML2.parse(lines.slice(1, end < 0 ? lines.length : end).join(`
`));
  } catch {
    return "";
  }
  if (metadata === null || typeof metadata !== "object" || Array.isArray(metadata))
    return "";
  const value = metadata["id"];
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}

// src/project/read-feature.ts
var criterionLine = /^-[ \t\v\f\r]+\[[ xX]\]/;
var keyedCriterion = /^-[ \t\v\f\r]+\[[ xX]\][ \t\v\f\r]*(AC-[0-9]+):?([ \t\v\f\r].*)?$/s;
function readFeature(path, source) {
  const document = new MarkdownDocument(source, (text) => text, "feature");
  const id = frontmatterId(source) || typedName(path);
  const criteria = [];
  const untraceable = [];
  const lines = acceptanceCriteriaLines(source).filter((line) => criterionLine.test(line));
  lines.forEach((line, index) => {
    const match = keyedCriterion.exec(line);
    const key = match?.[1];
    if (key === undefined)
      untraceable.push(index + 1);
    else
      criteria.push({ id: `${id}/${key}`, key, text: (match?.[2] ?? "").trim() });
  });
  return {
    id,
    title: readTitle(document, id),
    path,
    priority: nullWhenEmpty(document.header("**Priority:**")),
    state: nullWhenEmpty(document.header("**State:**")),
    criteria,
    untraceable
  };
}
function readTitle(document, id) {
  const title = document.header("# ");
  const prefix = `${id}:`;
  return title.startsWith(prefix) ? title.slice(prefix.length).trim() : title;
}
function nullWhenEmpty(value) {
  return value === "" ? null : value;
}

// src/project/read-feature-files.ts
function readFeatureFiles(files, usage) {
  if (files.length === 0 || files.some((file) => !file.endsWith(".feature.md")))
    throw new DerivationError(2, usage);
  const missing = files.find((file) => !existsSync2(file));
  if (missing !== undefined)
    throw new DerivationError(3, `No feature file found: ${missing}`);
  return files.map((file) => readFeature(file, readFileSync11(file, "utf8")));
}

// src/project/read-project-stack.ts
import { readFileSync as readFileSync12, statSync as statSync3 } from "fs";
import { resolve as resolve9 } from "path";
function readProjectStack(repoRoot, kbRoot) {
  const path = resolve9(repoRoot, kbRoot, "00_bootstrap/stack.md");
  if (statSync3(path, { throwIfNoEntry: false })?.isFile() !== true)
    return { found: false, sourceRoot: null, datastores: {}, defaultDatastore: "" };
  const stack = new MarkdownDocument(readFileSync12(path, "utf8"));
  const { stacks, defaultDatastore } = readDatastores(stack);
  return { found: true, sourceRoot: stack.metadata.source_root ?? null, datastores: Object.fromEntries(stacks), defaultDatastore };
}

// src/project/format-feature-lines.ts
function formatFeatureLines(summaries) {
  return summaries.map((summary) => `${summary.id}  ${summary.title}  [${summary.priority ?? "none"}]  ${summary.state ?? "none"}
`).join("");
}

// src/project/list-features.ts
import { readFileSync as readFileSync13, statSync as statSync4 } from "fs";
import { resolve as resolve10 } from "path";
function listFeatures(repoRoot, specRoot, text = "") {
  if (!statSync4(resolve10(repoRoot, specRoot), { throwIfNoEntry: false })?.isDirectory()) {
    throw new DerivationError(5, `Specification root is not a directory: ${specRoot}`);
  }
  const needle = text.toLowerCase();
  return listKbMarkdown(repoRoot, [specRoot]).filter((path) => path.endsWith(".feature.md")).map((path) => summarize(path, readFileSync13(resolve10(repoRoot, path), "utf8"))).filter((summary) => summary.id.toLowerCase().includes(needle) || summary.title.toLowerCase().includes(needle)).sort(byIdThenPath);
}
function summarize(path, source) {
  const { id, title, priority, state } = readFeature(path, source);
  return { id, title, path, priority, state };
}
function byIdThenPath(left, right) {
  if (left.id !== right.id)
    return left.id < right.id ? -1 : 1;
  if (left.path === right.path)
    return 0;
  return left.path < right.path ? -1 : 1;
}

// src/project/run-features.ts
function runFeatures(repoRoot, args) {
  const lines = args[0] === "--lines";
  const summaries = listFeatures(repoRoot, readKbRoots().specRoot, args.slice(lines ? 1 : 0).join(" "));
  return lines ? formatFeatureLines(summaries) : summaries;
}

// src/project/select-source-skills.ts
function selectSourceSkills(stack, skills) {
  const documents = new Map(Object.entries(skills).map(([path, source]) => [path, new MarkdownDocument(source)]));
  return selectStackSkills(stack === null ? undefined : new MarkdownDocument(stack), documents);
}

// src/project/serialize-layer-profiles.ts
function serializeLayerProfiles(profiles) {
  return {
    frontend: profiles.frontend,
    backend: profiles.backend,
    faces: Object.fromEntries(profiles.faces),
    bundles: Object.fromEntries(profiles.bundles),
    databaseStacks: Object.fromEntries(profiles.databaseStacks)
  };
}

// src/run-project.ts
var usage3 = "Usage: project frontier [--all] | project layer-profiles | project stack | project wikilinks | project link-problems | project documents FILE\u2026 | project feature FILE\u2026 | project features [--lines] [TEXT\u2026] | project stack-skills FILE";
function project(args) {
  const [mode, argument] = args;
  const repoRoot = process.cwd();
  if (mode === "documents") {
    if (args.length < 2)
      throw new DerivationError(2, usage3);
    return args.slice(1).map((file) => readDocument(readFileSync14(file, "utf8")));
  }
  if (mode === "feature")
    return readFeatureFiles(args.slice(1), usage3);
  if (mode === "features")
    return runFeatures(repoRoot, args.slice(1));
  if (mode === "stack-skills") {
    if (argument === undefined || args.length !== 2)
      throw new DerivationError(2, usage3);
    const sources = JSON.parse(readFileSync14(argument, "utf8"));
    return selectSourceSkills(sources.stack, sources.skills);
  }
  const { kbRoot, specRoot } = readKbRoots();
  if (mode === "frontier" && (argument === undefined || argument === "--all"))
    return findFrontier(repoRoot, specRoot, argument === undefined);
  if (args.length !== 1)
    throw new DerivationError(2, usage3);
  if (mode === "layer-profiles")
    return serializeLayerProfiles(resolveLayerProfiles(repoRoot, { ...process.env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }));
  if (mode === "stack")
    return readProjectStack(repoRoot, kbRoot);
  if (mode === "wikilinks")
    return listWikilinkFiles(repoRoot, kbRoot, specRoot);
  if (mode === "link-problems")
    return [...listKbLinkProblems(repoRoot, kbRoot, specRoot)];
  throw new DerivationError(2, usage3);
}
function runProject(args) {
  try {
    const result = project(args);
    if (typeof result === "string")
      process.stdout.write(result);
    else
      console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = error instanceof DerivationError ? error.exitCode : 1;
  }
}

// src/contracts/frontmatter-error.ts
import { readFileSync as readFileSync15 } from "fs";
import { resolve as resolve11 } from "path";
var {YAML: YAML3 } = globalThis.Bun;
function frontmatterError(repoRoot, path) {
  const lines = readFileSync15(resolve11(repoRoot, path), "utf8").split(`
`);
  if (lines[0] !== "---")
    return "";
  const end = lines.indexOf("---", 1);
  if (end === -1)
    return "the frontmatter has no closing ---";
  try {
    YAML3.parse(lines.slice(1, end).join(`
`));
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

// src/contracts/list-refusals.ts
function listRefusals(repoRoot, scope, env = process.env) {
  const { specRoot } = readKbRoots(env);
  const within = scope.replace(/\/+$/, "");
  const refusals = [];
  for (const { kind, path } of findFrontier(repoRoot, specRoot, false)) {
    if (within !== "" && path !== within && !path.startsWith(`${within}/`))
      continue;
    try {
      const contract = deriveContract(repoRoot, kind, path, true, env);
      const { id, lifecycle } = contract.unit;
      const refused = contract.refused ?? [];
      const unreadable = refused.length === 0 ? "" : frontmatterError(repoRoot, path);
      for (const refusal of refused) {
        refusals.push({ path, kind, id, lifecycle, frontmatter_error: unreadable, class: refusal.class, target: refusal.target, message: refusal.message, remedy: refusal.remedy });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      refusals.push({ path, kind, id: "", lifecycle: "", frontmatter_error: "", class: "", target: path, message, remedy: "" });
    }
  }
  return refusals;
}

// src/run-refusals.ts
function runRefusals(args) {
  const lines = listRefusals(process.cwd(), args[0] ?? "").map((refusal) => `${JSON.stringify(refusal)}
`);
  process.stdout.write(lines.join(""));
}

// src/run-remap.ts
import { readFileSync as readFileSync17 } from "fs";
import { resolve as resolve13 } from "path";

// src/remap/derive-bound-actions.ts
function deriveBoundActions(repoRoot, specRoot, env, paths) {
  const actions = [];
  for (const candidate of findFrontier(repoRoot, specRoot, false)) {
    if (candidate.kind !== "action")
      continue;
    if (paths !== undefined && !paths.has(candidate.path))
      continue;
    const context = new DerivationContext(repoRoot, candidate.kind, candidate.path, true, env);
    deriveContent(context);
    if (context.binding === undefined)
      continue;
    const fingerprints = new Map;
    for (const claim of context.claims) {
      if (claim.id.startsWith(`${context.unit.id}/binding/`))
        fingerprints.set(claim.id, claim.fingerprint);
    }
    actions.push({ id: context.unit.id, action: context.binding.action, profile: context.binding.profile, fingerprints });
  }
  return actions;
}

// src/contracts/legacy-binding-claim-parts.ts
function legacyBindingClaimParts(action, text) {
  return [
    { suffix: "binding/route", parts: ["route", action.inputs, text] },
    { suffix: "binding/dispatch", parts: ["dispatch", text] },
    { suffix: "binding/guard", parts: ["guard", action.roles, text] }
  ];
}

// src/remap/read-binding-candidates.ts
function readBindingCandidates(repoRoot, sources, paths, env = process.env) {
  const { kbRoot, specRoot } = readKbRoots(env);
  const actions = deriveBoundActions(repoRoot, specRoot, { ...env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }, paths);
  const versions = new Map;
  for (const source of sources) {
    const doc = new MarkdownDocument(source);
    const text = doc.section("Bindings").join(`
`);
    if (normalizeText(text) === "" || versions.has(text))
      continue;
    versions.set(text, { text, rule: readBindingRule(doc) });
  }
  const claims = [];
  for (const action of actions) {
    for (const [claimId, current] of action.fingerprints) {
      const suffix = claimId.slice(action.id.length + 1);
      claims.push({
        claimId,
        current,
        versions: [...versions.values()].map((version) => ({
          legacy: fingerprintOf(legacyBindingClaimParts(action.action, version.text), suffix),
          rule: fingerprintOf(bindingClaimParts(action.action, version.rule), suffix)
        }))
      });
    }
  }
  return { profile: actions[0]?.profile ?? "", versions: versions.size, claims };
}
function fingerprintOf(claims, suffix) {
  const claim = claims.find((candidate) => candidate.suffix === suffix);
  return claim === undefined ? null : fingerprintPayload(claim.parts);
}

// src/remap/read-remap.ts
import { existsSync as existsSync4 } from "fs";
import { join as join2 } from "path";

// src/remap/conversion-text-reading.ts
function conversionTextReading(resolver) {
  return {
    links: preConversionReading.links,
    plainText: (text) => renderLinks(text, parseConversionLinks(text, ""), (link, written) => {
      const path = resolver.path(link);
      if (path === undefined)
        return link.unlinked;
      if (!isSpecFile(path))
        return written;
      return link.embed ? `!${link.text}` : link.text;
    })
  };
}

// src/remap/derive-claim-payloads.ts
function deriveClaimPayloads(repoRoot, specRoot, env, reading) {
  const payloads = new Map;
  for (const candidate of findFrontier(repoRoot, specRoot, false)) {
    const context = new DerivationContext(repoRoot, candidate.kind, candidate.path, true, env, reading);
    deriveContent(context);
    for (const claim of context.claims)
      payloads.set(claim.id, { fingerprint: claim.fingerprint, parts: context.payloads.get(claim.id) ?? [], path: candidate.path });
  }
  return payloads;
}

// src/remap/derive-screen-claims.ts
function deriveScreenClaims(repoRoot, specRoot, aliases, env, reading) {
  const reverse = reverseAliases(aliases);
  const claims = [];
  const refused = [];
  for (const candidate of findFrontier(repoRoot, specRoot, false)) {
    if (candidate.kind !== "screen")
      continue;
    const contract = deriveContract(repoRoot, "screen", candidate.path, true, env, reading);
    if (contract.refused !== undefined) {
      refused.push(candidate.path);
      continue;
    }
    const id = contract.unit.id;
    const oldId = reverse.get(id);
    const payloads = currentPayloads(id, contract.bindings);
    for (const claim of contract.claims ?? []) {
      const previousId = typeof oldId === "string" ? `${oldId}${claim.id.slice(id.length)}` : claim.id;
      const parts = payloads.get(claim.id);
      const previous = parts === undefined ? claim.fingerprint : previousFingerprint(parts, claim.fingerprint, reverse);
      claims.push({ id: claim.id, previousId, fingerprint: claim.fingerprint, previousFingerprint: previous });
    }
  }
  return { claims, refused };
}
function reverseAliases(aliases) {
  const reverse = new Map;
  for (const [oldId, newId] of aliases)
    reverse.set(newId, reverse.has(newId) ? null : oldId);
  return reverse;
}
function currentPayloads(id, bindings) {
  const payloads = new Map;
  for (const row of bindings?.navigation ?? []) {
    payloads.set(`${id}/nav/${text(row.key)}`, [{ value: text(row.target), names: "screen" }, { value: text(row.trigger), names: "nothing" }]);
  }
  for (const row of bindings?.dispatches ?? []) {
    payloads.set(`${id}/dispatch/${text(row.key)}`, [
      { value: text(row.action), names: "nothing" },
      { value: text(row.trigger), names: "nothing" },
      { value: text(row.on_success), names: "outcome" },
      { value: text(row.on_error), names: "outcome" }
    ]);
  }
  return payloads;
}
function previousFingerprint(payload, current, reverse) {
  if (fingerprintPayload(payload.map((part) => part.value)) !== current)
    return null;
  const previous = [];
  for (const part of payload) {
    const value = previousValue(part, reverse);
    if (value === null)
      return null;
    previous.push(value);
  }
  return fingerprintPayload(previous);
}
function previousValue(part, reverse) {
  if (part.names === "nothing")
    return part.value;
  const prefix = part.names === "outcome" ? "nav:" : "";
  if (!part.value.startsWith(prefix))
    return part.value;
  const screen = part.value.slice(prefix.length);
  if (!reverse.has(screen))
    return part.value;
  const oldScreen = reverse.get(screen);
  return typeof oldScreen === "string" ? `${prefix}${oldScreen}` : null;
}
function text(value) {
  return typeof value === "string" ? value : "";
}

// src/remap/link-resolver.ts
import { existsSync as existsSync3, readFileSync as readFileSync16 } from "fs";
import { basename as basename7, resolve as resolve12 } from "path";
var typedNames = /\.(module|feature|entity|action|bundle|face|screen|process|component|layout|pattern)$/;

class LinkResolver {
  root;
  ids = new Map;
  index = new Map;
  constructor(root, kbRoot, specRoot) {
    this.root = root;
    const files = [...new Set([kbRoot, specRoot, projectSkillsRoot].flatMap((directory) => listMarkdownFiles(root, directory)))].sort(compareText);
    for (const path of files) {
      const declared = new MarkdownDocument(readFileSync16(resolve12(root, path), "utf8")).scalar("id");
      this.ids.set(path, declared === "" ? derivedId(path) : declared);
      if (path.endsWith(".action.md"))
        this.add("A", declared, path);
      if (path.endsWith(".entity.md"))
        this.add("E", declared.replaceAll("::", "."), path);
      if (path.endsWith(".screen.md"))
        this.add("S", declared, path);
      const name = basename7(path, ".md");
      this.add("N", name, path);
      if (name.endsWith(".adr.rationale"))
        this.add("N", `adr-${name.slice(0, -".adr.rationale".length)}.rationale`, path);
      else if (name.endsWith(".adr"))
        this.add("N", `adr-${name.slice(0, -".adr".length)}`, path);
      else if (typedNames.test(name))
        this.add("N", name.replace(typedNames, ""), path);
    }
    for (const [oldId, newId] of readScreenIdMap(root, specRoot))
      this.add("M", oldId, newId);
  }
  id(link) {
    const path = this.path(link);
    if (path === undefined)
      return "";
    return (this.ids.get(path) ?? derivedId(path)).replaceAll("::", ".");
  }
  path(link) {
    return link.form === "md" ? this.markdownTarget(link.path) : this.wikiTarget(link.target);
  }
  markdownTarget(path) {
    return existsSync3(resolve12(this.root, path)) ? path : undefined;
  }
  wikiTarget(written) {
    let target = written.split("#")[0] ?? "";
    if (target.includes("/"))
      target = target.slice(target.lastIndexOf("/") + 1).replace(/\.md$/, "");
    if (target === "")
      return;
    let found;
    if (target.includes("::"))
      found = this.lookup("A", target) ?? this.lookup("E", target.replaceAll("::", "."));
    else if (target.includes("."))
      found = this.lookup("A", target.replaceAll(".", "::")) ?? this.lookup("E", target) ?? this.lookup("N", target);
    if (found !== undefined)
      return found;
    const moved = this.lookup("M", target);
    const screen = this.lookup("S", target) ?? (moved === undefined ? undefined : this.lookup("S", moved));
    return screen ?? this.lookup("N", target);
  }
  add(kind, key, path) {
    const entry = `${kind}\x1F${key}`;
    if (key !== "" && !this.index.has(entry))
      this.index.set(entry, path);
  }
  lookup(kind, key) {
    return this.index.get(`${kind}\x1F${key}`);
  }
}
function derivedId(path) {
  const name = basename7(path, ".md");
  if (name.endsWith(".adr.rationale"))
    return `adr-${name.slice(0, -".adr.rationale".length)}.rationale`;
  if (name.endsWith(".adr"))
    return `adr-${name.slice(0, -".adr".length)}`;
  if (name.endsWith(".template"))
    return name;
  return name.includes(".") ? name.slice(0, name.lastIndexOf(".")) : name;
}

// src/remap/plan-link-restamps.ts
function planLinkRestamps(before, after, resolvers) {
  const restamps = new Map;
  const changed = new Map;
  for (const [id, current] of after) {
    const previous = before.get(id);
    if (previous === undefined || previous.fingerprint === current.fingerprint)
      continue;
    const was = canonical(previous, resolvers.before);
    const now = canonical(current, resolvers.after);
    if (was.length === now.length && was.every((part, index) => part === now[index]))
      restamps.set(id, { from: previous.fingerprint, to: current.fingerprint });
    else
      changed.set(id, previous.fingerprint);
  }
  return { restamps, changed };
}
function canonical(payload, resolver) {
  return payload.parts.map((part) => normalizeText(renderLinks(part, parseConversionLinks(part, payload.path), (link) => rendered(link, resolver.id(link)))));
}
function rendered(link, id) {
  if (id === "")
    return link.unlinked;
  return `${link.embed ? "!" : ""}${link.text}\x00${id}\x00`;
}

// src/remap/serialize-bound-actions.ts
function serializeBoundActions(actions) {
  return actions.map(({ id, profile, fingerprints }) => ({ id, profile, fingerprints: Object.fromEntries(fingerprints) }));
}

// src/remap/read-remap.ts
function readRemap(repoRoot, before, after, env = process.env) {
  const { kbRoot, specRoot } = readKbRoots(env);
  const roots = { ...env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot };
  const aliases = readScreenIdMap(repoRoot, specRoot);
  const reading = { screens: [...aliases], boundActions: serializeBoundActions(deriveBoundActions(repoRoot, specRoot, roots)), screenClaims: null, links: null };
  if (aliases.size > 0) {
    const isBeforeMapped = before !== undefined && existsSync4(join2(before, specRoot, "_migration", "id-map.json"));
    reading.screenClaims = isBeforeMapped ? deriveScreenClaims(before, specRoot, aliases, roots, preConversionReading) : deriveScreenClaims(repoRoot, specRoot, aliases, roots, markdownReading);
  }
  if (before !== undefined) {
    const afterTree = after ?? repoRoot;
    const resolvers = { before: new LinkResolver(before, kbRoot, specRoot), after: new LinkResolver(afterTree, kbRoot, specRoot) };
    const stamped = deriveClaimPayloads(before, specRoot, roots, preConversionReading);
    const converted = deriveClaimPayloads(before, specRoot, roots, conversionTextReading(resolvers.before));
    const previous = new Map;
    for (const [id, payload] of stamped)
      previous.set(id, { ...payload, parts: converted.get(id)?.parts ?? payload.parts });
    const { restamps, changed } = planLinkRestamps(previous, deriveClaimPayloads(afterTree, specRoot, roots, markdownReading), resolvers);
    reading.links = { restamps: Object.fromEntries(restamps), changed: Object.fromEntries(changed) };
  }
  return reading;
}

// src/run-remap.ts
var usage4 = "Usage: remap reading [--before DIR] [--after DIR] | remap bound-actions [--paths FILE] | remap binding-candidates --sources FILE [--paths FILE]";
function option(args, name) {
  const index = args.indexOf(name);
  if (index === -1)
    return;
  const value = args[index + 1];
  if (value === undefined)
    throw new DerivationError(2, usage4);
  return value;
}
function pathSet(file) {
  if (file === undefined)
    return;
  return new Set(readFileSync17(file, "utf8").split(`
`).filter((line) => line !== ""));
}
function remap(args) {
  const [mode, ...rest] = args;
  const repoRoot = process.cwd();
  if (mode === "reading") {
    const before = option(rest, "--before");
    const after = option(rest, "--after");
    return readRemap(repoRoot, before === undefined ? undefined : resolve13(before), after === undefined ? undefined : resolve13(after));
  }
  if (mode === "bound-actions") {
    const { kbRoot, specRoot } = readKbRoots();
    return serializeBoundActions(deriveBoundActions(repoRoot, specRoot, { ...process.env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }, pathSet(option(rest, "--paths"))));
  }
  if (mode === "binding-candidates") {
    const sources = option(rest, "--sources");
    if (sources === undefined)
      throw new DerivationError(2, usage4);
    return readBindingCandidates(repoRoot, JSON.parse(readFileSync17(sources, "utf8")), pathSet(option(rest, "--paths")));
  }
  throw new DerivationError(2, usage4);
}
function runRemap(args) {
  try {
    console.log(JSON.stringify(remap(args)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = error instanceof DerivationError ? error.exitCode : 1;
  }
}

// src/run-scan-kb.ts
import { resolve as resolve18 } from "path";

// src/kb/scan-kb.ts
import { existsSync as existsSync5, readFileSync as readFileSync20 } from "fs";
import { basename as basename9, resolve as resolve17 } from "path";

// src/kb/missing-unit.ts
function missingUnit(requirement) {
  return { kind: requirement.kind, id: requirement.id, path: "", module: null, face: null, population: null, datastore: null, profiles: [], requires: [], claims: 0, referenced_by: [], lifecycle: "missing", missing: true, diagnostics: [] };
}

// src/kb/require-concept-layout.ts
import { statSync as statSync5 } from "fs";
import { resolve as resolve14 } from "path";

// src/errors/planner-error.ts
class PlannerError extends Error {
  exitCode;
  constructor(exitCode, message) {
    super(message);
    this.exitCode = exitCode;
    this.name = "PlannerError";
  }
}

// src/kb/require-concept-layout.ts
var layeredDirectories = ["01_adr", "02_modules", "03_features", "04_domain", "05_screens"];
function requireConceptLayout(repoRoot, kbRoot) {
  const specification = `${kbRoot}/01_spec`;
  const layered = layeredDirectories.map((name) => `${kbRoot}/${name}`).filter((path) => isDirectory(repoRoot, path));
  if (layered.length > 0) {
    throw new PlannerError(5, `the knowledge base is still in the layered layout (${layered.join(", ")}): run /inspire:migrate to move it to ${specification}/.`);
  }
  if (!isDirectory(repoRoot, specification)) {
    throw new PlannerError(5, `the knowledge base has no ${specification}/, where INSPIRE 0.15.0 keeps the specification: run /inspire:migrate.`);
  }
}
function isDirectory(repoRoot, path) {
  return statSync5(resolve14(repoRoot, path), { throwIfNoEntry: false })?.isDirectory() === true;
}

// src/kb/require-markdown-links.ts
import { readFileSync as readFileSync18 } from "fs";
import { resolve as resolve15 } from "path";
var named = 5;
function requireMarkdownLinks(repoRoot, kbRoot, specRoot) {
  const holding = listKbMarkdown(repoRoot, [kbRoot, specRoot]).filter((path) => findWikilinks(readFileSync18(resolve15(repoRoot, path), "utf8")).length > 0);
  if (holding.length === 0)
    return;
  const more = holding.length > named ? ` and ${String(holding.length - named)} more` : "";
  throw new PlannerError(5, `the knowledge base still holds wikilinks, which this INSPIRE Factory does not read (${holding.slice(0, named).join(", ")}${more}): run /inspire:migrate to convert them to relative Markdown links.`);
}

// src/contracts/derive-command.ts
import { fileURLToPath } from "url";
var modulePath = fileURLToPath(import.meta.url);
function deriveEntry() {
  if (modulePath.endsWith("/src/contracts/derive-command.ts"))
    return [fileURLToPath(new URL("../derive.ts", import.meta.url))];
  return [modulePath, "derive"];
}
var deriveCommand = [process.execPath, "--config=/dev/null", "--no-env-file", ...deriveEntry()];

// src/kb/scan-unit.ts
import { readFileSync as readFileSync19 } from "fs";
import { basename as basename8, resolve as resolve16 } from "path";

// src/commands/command-process.ts
import { spawn } from "child_process";

// src/config/model-credential-variables.ts
var modelCredentialVariables = { litellm: "LITELLM_API_KEY", subscription: "ANTHROPIC_OAUTH_TOKEN" };

// src/commands/command-process.ts
var credentialVariables = Object.values(modelCredentialVariables);

class CommandProcess {
  signal;
  child;
  termination;
  stdout = "";
  stderr = "";
  abort = () => {
    this.terminate();
  };
  constructor(signal) {
    this.signal = signal;
  }
  async run(command, cwd, env) {
    this.signal?.throwIfAborted();
    const [executable, ...args] = command;
    if (executable === undefined)
      throw new Error("Empty command");
    const childEnv = Object.fromEntries(Object.entries({ ...process.env, ...env }).filter(([name]) => !credentialVariables.includes(name)));
    const child = spawn(executable, args, { cwd, env: childEnv, detached: true, stdio: "pipe" });
    this.child = child;
    child.stdin.end();
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      this.stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      this.stderr += chunk;
    });
    this.signal?.addEventListener("abort", this.abort, { once: true });
    if (this.signal?.aborted)
      this.terminate();
    try {
      const exitCode = await new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("close", (code) => {
          resolve(code ?? 1);
        });
      });
      this.signal?.throwIfAborted();
      return { exitCode, stdout: this.stdout, stderr: this.stderr };
    } finally {
      this.signal?.removeEventListener("abort", this.abort);
      await this.termination;
    }
  }
  killGroup(kind) {
    if (this.child?.pid === undefined)
      return;
    try {
      process.kill(-this.child.pid, kind);
    } catch (error) {
      if (!(error instanceof Error) || !("code" in error) || error.code !== "ESRCH")
        this.child.kill(kind);
    }
  }
  terminate() {
    if (this.termination !== undefined)
      return;
    this.killGroup("SIGTERM");
    this.termination = new Promise((resolve) => {
      setTimeout(() => {
        this.killGroup("SIGKILL");
        resolve();
      }, 1000);
    });
  }
}

// src/commands/create-command-runner.ts
function createCommandRunner(signal) {
  return (command, cwd, env) => new CommandProcess(signal).run(command, cwd, env);
}

// src/solver/task-queue.ts
class TaskQueue {
  concurrency;
  active = 0;
  waiting = [];
  constructor(concurrency) {
    this.concurrency = concurrency;
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
      throw new Error("Concurrency must be a positive integer");
    }
  }
  async run(task) {
    if (this.active < this.concurrency) {
      this.active += 1;
    } else {
      const slot = Promise.withResolvers();
      this.waiting.push(slot.resolve.bind(null, undefined));
      await slot.promise;
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next)
        next();
      else
        this.active -= 1;
    }
  }
}

// src/solver/create-task-queue.ts
function createTaskQueue(concurrency) {
  const queue = new TaskQueue(concurrency);
  return queue.run.bind(queue);
}

// src/planner/derive-units.ts
var concurrency = 4;
var runRefusalClasses = new Set(["DR-N3", "DR-N4"]);
async function deriveUnits(derive, frontier, repoRoot, env, signal) {
  signal?.throwIfAborted();
  const runCommand = createCommandRunner(signal);
  const queue = createTaskQueue(concurrency);
  const derivations = await Promise.allSettled(frontier.map(async ({ kind, path }) => queue(async () => runCommand([...derive, kind, "--file", path], repoRoot, env))));
  signal?.throwIfAborted();
  const layerProfiles = resolveLayerProfiles(repoRoot, env);
  return frontier.map((unit, index) => {
    const result = derivations[index];
    if (result?.status === "rejected")
      throw result.reason;
    return toDerivedUnit(unit, result?.value, layerProfiles);
  });
}
function toDerivedUnit({ kind, path }, derivation, layerProfiles) {
  const exitCode = derivation?.exitCode;
  if (exitCode !== 0 && exitCode !== 4) {
    throw new PlannerError(6, `derive.ts exited ${String(exitCode)} on ${kind} ${path}`);
  }
  const contract = parseContract(derivation?.stdout ?? "");
  const id = text2(contract?.unit?.id);
  if (contract === null || id === "") {
    throw new PlannerError(6, `derive.ts produced no readable contract for ${kind} ${path}`);
  }
  const module = text2(contract.unit?.module);
  const population = text2(contract.unit?.population);
  const datastore = text2(contract.unit?.datastore);
  const claims = Array.isArray(contract.claims) ? contract.claims : [];
  const face = faceOfUnit(kind, id, path);
  const unit = {
    kind,
    id,
    path,
    module: module === "" ? null : module,
    face,
    population: population === "" ? null : population,
    datastore: datastore === "" ? null : datastore,
    profiles: profilesOf(kind, id, face, datastore, layerProfiles),
    requires: (contract.requires ?? []).map((requirement) => ({
      kind: text2(requirement.kind),
      id: text2(requirement.id),
      ordering: requirement.ordering !== false
    })),
    claims: claims.length
  };
  const embeddedIn = text2(contract.unit?.embedded_in);
  const derived = {
    unit,
    claims: claims.map((claim) => ({ id: text2(claim.id), fingerprint: text2(claim.fingerprint) })),
    ...embeddedIn === "" ? {} : { embeddedIn }
  };
  const runRefusals = (contract.refused ?? []).filter((refusal) => runRefusalClasses.has(text2(refusal.class))).map(toRefusal);
  if (runRefusals.length > 0)
    derived.runRefusals = runRefusals;
  return derived;
}
function toRefusal(refusal) {
  const target = text2(refusal.target);
  return { code: text2(refusal.class), target: target === "" ? null : target, message: text2(refusal.message), remedy: text2(refusal.remedy) };
}
function parseContract(stdout) {
  try {
    return JSON.parse(stdout);
  } catch {
    return null;
  }
}
function profilesOf(kind, id, face, datastore, layerProfiles) {
  if (kind === "entity")
    return entityProfiles(datastore, layerProfiles);
  if (kind === "action")
    return [...layerProfiles.backend];
  if (kind === "bundle")
    return [...layerProfiles.bundles.get(id) ?? layerProfiles.backend];
  if (kind === "process" && face === null)
    return [...layerProfiles.backend];
  return [...layerProfiles.faces.get(face ?? "") ?? layerProfiles.frontend];
}
function entityProfiles(datastore, { backend, databaseStacks }) {
  if (datastore === "")
    return [...backend];
  const own = databaseStacks.get(datastore);
  const others = new Set([...databaseStacks.values()].filter((stack) => stack !== own));
  return backend.filter((stack) => !others.has(stack));
}
function faceOfUnit(kind, id, path) {
  if (kind === "screen")
    return id.split(".")[0] ?? null;
  if (kind === "store")
    return id;
  if (kind === "process")
    return /(?:^|\/)_faces\/([^/]+)\/_processes\//.exec(path)?.[1] ?? null;
  return null;
}
function text2(value) {
  if (typeof value === "string") {
    return value;
  }
  return typeof value === "number" ? String(value) : "";
}

// src/kb/scan-unit.ts
async function scanUnit(project, command, candidate, env) {
  const body = readFileSync19(resolve16(project, candidate.path), "utf8");
  const metadata = body.startsWith(`---
`) ? body.slice(4, body.indexOf(`
---`, 4)) : "";
  const lifecycle = candidate.kind === "component" || candidate.kind === "pattern" || candidate.kind === "layout" ? body.match(/^\*\*State:\*\*\s*(\S+)/m)?.[1] ?? "unknown" : metadata.match(/^lifecycle:\s*["']?([a-z-]+)/m)?.[1] ?? "draft";
  try {
    const derived = await deriveUnits(command, [candidate], project, env);
    const result = derived[0];
    if (result === undefined)
      throw new Error("No derived unit");
    return { ...result.unit, referenced_by: [], lifecycle, missing: false, diagnostics: result.unit.claims === 0 ? ["Contract has no derived claims; inspect the specification before running."] : [] };
  } catch (error) {
    const id = metadata.match(/^id:\s*["']?([^\s"']+)/m)?.[1]?.replaceAll("::", ".") ?? basename8(candidate.path, ".md");
    return { kind: candidate.kind, id, path: candidate.path, module: metadata.match(/^module:\s*(\S+)/m)?.[1] ?? null, face: null, population: null, datastore: null, profiles: [], requires: [], claims: 0, referenced_by: [], lifecycle, missing: false, diagnostics: [error instanceof Error ? error.message : String(error)] };
  }
}

// src/kb/scan-kb.ts
async function scanKb(project, env = process.env, command = deriveCommand) {
  const { kbRoot, specRoot } = readKbRoots(env);
  requireConceptLayout(project, kbRoot);
  requireMarkdownLinks(project, kbRoot, specRoot);
  const frontier = findFrontier(project, specRoot, false);
  const queue = createTaskQueue(4);
  const units = await Promise.all(frontier.map((unit) => queue(() => scanUnit(project, command, unit, env))));
  const byPath = new Map(units.map((unit) => [unit.path, unit]));
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  if (byId.size !== units.length)
    throw new Error("Duplicate unit ids in knowledge base");
  const files = new Set;
  for (const root of new Set([kbRoot, specRoot])) {
    for (const path of new Bun.Glob("**/*.md").scanSync({ cwd: resolve17(project, root) }))
      files.add(`${root}/${path}`);
  }
  for (const path of [...files].sort()) {
    const source = byPath.get(path);
    const body = readFileSync20(resolve17(project, path), "utf8");
    for (const link of parseLinks(body, path)) {
      if (!existsSync5(resolve17(project, link.path))) {
        source?.diagnostics.push(`Broken link: ${link.target} names no file (${link.path}), so it names no unit.`);
        continue;
      }
      const target = byPath.get(link.path);
      if (target === undefined)
        continue;
      if (source !== undefined && target.id !== source.id && !source.requires.some((entry) => entry.id === target.id))
        source.requires.push({ kind: target.kind, id: target.id, ordering: false });
      if (!target.referenced_by.includes(path))
        target.referenced_by.push(path);
    }
  }
  for (const unit of [...units]) {
    for (const requirement of unit.requires) {
      if (byId.has(requirement.id))
        continue;
      const placeholder = missingUnit(requirement);
      byId.set(placeholder.id, placeholder);
      units.push(placeholder);
    }
  }
  units.sort((left, right) => left.id.localeCompare(right.id));
  return { schema: "inspire-factory.kb-inventory/2", project: basename9(resolve17(project)), scope: [...new Set([kbRoot, specRoot])], units };
}

// src/run-scan-kb.ts
async function runScanKb(args) {
  const project = args[0];
  if (project === undefined)
    throw new Error("Usage: scan-kb PROJECT_ROOT");
  console.log(JSON.stringify(await scanKb(resolve18(project)), null, 2));
}

// src/deriver.ts
var [command, ...args] = process.argv.slice(2);
if (command === "derive") {
  runDerive(args);
} else if (command === "scan-kb") {
  await runScanKb(args);
} else if (command === "links") {
  runLinks(args);
} else if (command === "refusals") {
  runRefusals(args);
} else if (command === "remap") {
  runRemap(args);
} else if (command === "project") {
  runProject(args);
} else {
  console.error("Usage: deriver derive <kind> <id> | derive <kind> --file <path> | scan-kb PROJECT_ROOT | links <file> [wiki] | refusals [SCOPE] | remap reading|bound-actions|binding-candidates \u2026 | project frontier|layer-profiles|stack|wikilinks|link-problems|documents|feature|features|stack-skills \u2026");
  process.exitCode = 2;
}
