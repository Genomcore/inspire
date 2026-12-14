import type { CodeRange } from '@/interfaces/code-range'
import type { MarkdownScan } from '@/interfaces/markdown-scan'
import type { ScannedLink } from '@/interfaces/scanned-link'
import { decodeLinkPath } from '@/kb/decode-link-path'

const wikiPattern = /\[\[[^\][]+\]\]/
const everyWiki = /\[\[[^\][]+\]\]/g
const blankLine = /^[ \t]*\r?$/
const emptyQuote = /^ {0,3}>[ \t>]*\r?$/
const heading = /^ {0,3}#{1,6}([ \t]|\r?$)/
const breakStart = /^ {0,3}[-*_=]/
const breakLine = /^(\*\*\*+|___+|-+|=+)$/
const quote = /^ {0,3}>/
const listItem = /^[ \t]*([-+*]|[0-9]+[.)])([ \t]|\r?$)/
const listInterrupt = /^ {0,3}([-+*]|0*1[.)])[ \t]+[^ \t\r]/
const delimiterRow = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*\r?$/
const external = /^([A-Za-z][A-Za-z0-9+.-]*:\/\/|(mailto|tel|data):)/

interface Line { text: string, number: number, offset: number }
interface MarkdownToken { start: number, length: number, close: number }

export function scanMarkdown(source: string): MarkdownScan {
  const scanner = new MarkdownScanner()
  scanner.scan(source)
  const read = scanner.links.filter((link) => link.form === 'wiki').length
  return { links: scanner.links, code: scanner.code, frontmatterEnd: scanner.frontmatterEnd, wikilinksInCode: scanner.wikilinks - read }
}

class MarkdownScanner {
  readonly links: ScannedLink[] = []
  readonly code: CodeRange[] = []
  frontmatterEnd = 0
  wikilinks = 0
  private paragraph: Line[] = []
  private listOpened = false
  private quoteOpened = false
  private fenceChar = ''
  private fenceLength = 0
  private fenceAt = 0

  scan(source: string): void {
    const texts = source.split('\n')
    if (source.endsWith('\n')) texts.pop()
    let offset = 0
    let frontmatter = false
    for (const [index, text] of texts.entries()) {
      const line = { text, number: index + 1, offset }
      offset += text.length + 1
      this.wikilinks += text.match(everyWiki)?.length ?? 0
      if (index === 0 && isDelimiter(text)) {
        frontmatter = true
      } else if (frontmatter) {
        if (isDelimiter(text)) {
          frontmatter = false
          this.frontmatterEnd = line.number
        }
        else this.scanText([line])
      } else if (this.fence(text)) {
        this.flush()
        if (this.fenceChar !== '') this.fenceAt = line.number
        else this.code.push({ kind: 'fence', from: this.fenceAt, to: line.number, text: '' })
      } else if (this.fenceChar === '') this.addLine(line)
    }
    this.flush()
    if (frontmatter) this.frontmatterEnd = texts.length + 1
    if (this.fenceChar !== '') this.code.push({ kind: 'fence', from: this.fenceAt, to: texts.length, text: '' })
  }

  private fence(text: string): boolean {
    let indent = 0
    while (text[indent] === ' ') indent++
    if (indent > 3) return false
    const rest = text.slice(indent)
    const char = rest[0] ?? ''
    if (char !== '`' && char !== '~') return false
    let run = 0
    while (rest[run] === char) run++
    if (run < 3) return false
    const info = rest.slice(run)
    if (this.fenceChar === '') {
      if (char === '`' && info.includes('`')) return false
      this.fenceChar = char
      this.fenceLength = run
      return true
    }
    if (char === this.fenceChar && run >= this.fenceLength && /^\s*$/.test(info)) {
      this.fenceChar = ''
      this.fenceLength = 0
      return true
    }
    return false
  }

  private addLine(line: Line): void {
    const text = line.text
    if (blankLine.test(text) || emptyQuote.test(text)) {
      this.flush()
      return
    }
    if (heading.test(text) || (breakStart.test(text) && breakLine.test(text.replace(/[ \t\r]/g, '')))) {
      this.flush()
      this.scanText([line])
      return
    }
    if (quote.test(text)) {
      if (!this.quoteOpened) this.flush()
      this.quoteOpened = true
    } else if (listItem.test(text) && (this.paragraph.length === 0 || this.listOpened || listInterrupt.test(text))) {
      this.flush()
      this.listOpened = true
    }
    this.paragraph.push(line)
  }

  private flush(): void {
    const lines = this.paragraph
    let delimiter = -1
    for (let index = 1; index < lines.length && delimiter === -1; index++) {
      const row = lines[index]?.text ?? ''
      if (row.includes('|') && (lines[index - 1]?.text ?? '').includes('|') && delimiterRow.test(row)) delimiter = index
    }
    if (delimiter === -1) this.scanText(lines)
    else {
      this.scanText(lines.slice(0, delimiter - 1))
      for (const row of lines.slice(delimiter - 1)) this.scanText([row])
    }
    this.paragraph = []
    this.listOpened = false
    this.quoteOpened = false
  }

  private scanText(lines: readonly Line[]): void {
    const first = lines[0]
    if (first === undefined) return
    const text = lines.map((line) => line.text).join('\n')
    const { masked, spans } = unspan(text)
    for (const span of spans) {
      const from = first.number + newlines(text.slice(0, span.at))
      this.code.push({ kind: 'span', from, to: from + newlines(span.text), text: span.text })
    }
    const maskedLines = masked.split('\n')
    for (const [index, line] of lines.entries()) this.scanLine(line.text, maskedLines[index] ?? '', line.number, line.offset, false)
  }

  private scanLine(raw: string, masked: string, number: number, offset: number, nested: boolean): void {
    let text = raw
    let visible = masked
    let at = offset
    for (;;) {
      const wiki = wikiPattern.exec(visible)
      const markdown = nextMarkdown(visible)
      if (wiki === null && markdown === null) return
      let consumed: number
      if (wiki !== null && (markdown === null || wiki.index <= markdown.start)) {
        const inner = text.slice(wiki.index + 2, wiki.index + wiki[0].length - 2)
        this.links.push(wikiLink(inner, number, at + wiki.index, at + wiki.index + wiki[0].length, nested))
        consumed = wiki.index + wiki[0].length
      } else if (markdown !== null) {
        const { start, length, close } = markdown
        const link = markdownLink(visible.slice(start, start + length), close, text.slice(start, start + length), number, at + start, nested)
        if (link !== null) this.links.push(link)
        this.scanLine(text.slice(start, start + close), visible.slice(start, start + close), number, at + start, true)
        consumed = start + length
      } else return
      text = text.slice(consumed)
      visible = visible.slice(consumed)
      at += consumed
    }
  }
}

function isDelimiter(text: string): boolean {
  return text === '---' || text === '---\r'
}

function newlines(text: string): number {
  return text.split('\n').length - 1
}

function escaped(text: string, index: number, from: number): boolean {
  let backslashes = 0
  while (index - backslashes - 1 >= from && text[index - backslashes - 1] === '\\') backslashes++
  return backslashes % 2 === 1
}

function unspan(text: string): { masked: string, spans: { at: number, text: string }[] } {
  const spans: { at: number, text: string }[] = []
  let masked = ''
  let cursor = 0
  for (;;) {
    const open = text.indexOf('`', cursor)
    if (open === -1) break
    if (escaped(text, open, cursor)) {
      masked += text.slice(cursor, open + 1)
      cursor = open + 1
      continue
    }
    let run = 0
    while (text[open + run] === '`') run++
    const fence = '`'.repeat(run)
    let search = open + run
    let close = -1
    for (;;) {
      const found = text.indexOf(fence, search)
      if (found === -1) break
      let length = 0
      while (text[found + length] === '`') length++
      if (length === run) {
        close = found
        break
      }
      search = found + length
    }
    if (close === -1) {
      masked += text.slice(cursor, open + run)
      cursor = open + run
      continue
    }
    const span = text.slice(open, close + run)
    spans.push({ at: open, text: span })
    masked += text.slice(cursor, open) + span.replace(/[^\n]/g, ' ')
    cursor = close + run
  }
  return { masked: masked + text.slice(cursor), spans }
}

function nextMarkdown(text: string): MarkdownToken | null {
  let from = 0
  for (;;) {
    const open = text.indexOf('[', from)
    if (open === -1) return null
    from = open + 1
    if (escaped(text, open, 0)) continue
    const close = closingBracket(text, open)
    if (close === -1 || text[close + 1] !== '(') continue
    const end = closingParenthesis(text, close + 2)
    if (end === -1 || !validTail(text.slice(close + 2, end))) continue
    const image = open > 0 && text[open - 1] === '!' && !escaped(text, open - 1, 0)
    if (!image && holdsLink(text.slice(open + 1, close))) continue
    const start = image ? open - 1 : open
    return { start, length: end - start + 1, close: close - start + 1 }
  }
}

function closingBracket(text: string, open: number): number {
  let depth = 0
  for (let index = open; index < text.length; index++) {
    const char = text[index]
    if (char === '\\') index++
    else if (char === '[') depth++
    else if (char === ']' && --depth === 0) return index
  }
  return -1
}

function closingParenthesis(text: string, start: number): number {
  if (text[start] === '<') {
    const angle = text.indexOf('>', start)
    return angle === -1 ? -1 : text.indexOf(')', angle + 1)
  }
  let depth = 0
  for (let index = start; index < text.length; index++) {
    const char = text[index]
    if (char === '\\') index++
    else if (char === '(') depth++
    else if (char === ')' && depth-- === 0) return index
  }
  return -1
}

function holdsLink(text: string): boolean {
  let rest = text
  for (let token = nextMarkdown(rest); token !== null; token = nextMarkdown(rest)) {
    if (rest[token.start] !== '!') return true
    rest = rest.slice(token.start + token.length)
  }
  return false
}

function validTail(written: string): boolean {
  let rest = written.replace(/^[ \t]+|[ \t]+$/g, '')
  if (rest.startsWith('<')) {
    rest = rest.slice(rest.indexOf('>') + 1)
    if (rest === '') return true
    if (!/^[ \t]/.test(rest)) return false
  } else {
    const space = /[ \t]/.exec(rest)
    if (space === null) return true
    rest = rest.slice(space.index)
  }
  rest = rest.replace(/^[ \t]+/, '')
  return /^"[^"]*"$/.test(rest) || /^'[^']*'$/.test(rest) || /^\([^()]*\)$/.test(rest)
}

function markdownLink(token: string, close: number, raw: string, line: number, start: number, nested: boolean): ScannedLink | null {
  const embed = token.startsWith('!')
  const body = embed ? token.slice(1) : token
  const bracket = embed ? close - 1 : close
  let target = body.slice(bracket + 1, body.length - 1).replace(/^ +| +$/g, '')
  if (target.startsWith('<')) target = target.slice(1).replace(/>.*$/s, '')
  else target = target.replace(/[ \t].*$/s, '')
  if (target === '' || target.startsWith('#') || external.test(target)) return null
  const path = decodeLinkPath(target.replace(/[#?].*$/s, ''))
  if (embed && !path.endsWith('.md')) return null
  const written = (embed ? raw.slice(1) : raw).slice(1, bracket - 1)
  const text = written.replaceAll('\\|', '|')
  return { form: embed ? 'embed' : 'md', target, text: text === '' ? target : text, written, path, inner: '', nested, line, start, end: start + token.length }
}

function wikiLink(inner: string, line: number, start: number, end: number, nested: boolean): ScannedLink {
  const pipe = inner.indexOf('|')
  let target = inner
  let text = inner
  if (pipe !== -1) {
    target = inner.slice(0, pipe).replace(/\\$/, '')
    text = inner.slice(pipe + 1)
  }
  if (target === '') target = inner
  return { form: 'wiki', target, text: text === '' ? target : text, written: inner, path: '', inner, nested, line, start, end }
}
