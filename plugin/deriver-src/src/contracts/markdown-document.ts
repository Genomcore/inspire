import { YAML } from 'bun'

import { normalizeText } from '@/contracts/normalize-text'
import { parseHead } from '@/contracts/parse-head'
import { sectionName } from '@/contracts/section-name'
import type { ContractEntry } from '@/interfaces/contract-entry'
import { reduceSpecLinks } from '@/kb/reduce-spec-links'

export class MarkdownDocument {
  readonly metadata: Record<string, unknown>
  readonly lines: string[]
  readonly visible: string[]

  constructor(readonly source: string, private readonly plainText: (text: string) => string = reduceSpecLinks, readonly format?: string | undefined) {
    const raw = source.split('\n')
    const end = raw[0] === '---' ? raw.indexOf('---', 1) : 0
    let metadata: unknown = null
    if (end > 0) {
      try {
        metadata = YAML.parse(raw.slice(1, end).join('\n'))
      } catch {
        metadata = null
      }
    }
    this.metadata = metadata !== null && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata as Record<string, unknown> : {}
    this.lines = stripComments(end < 0 ? [] : raw.slice(end > 0 ? end + 1 : 0))
    this.visible = visibleLines(this.lines)
  }

  scalar(key: string): string {
    const value = this.metadata[key]
    return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : ''
  }

  section(name: string, subsection?: string): string[] {
    const lines: string[] = []
    let parent = false
    let capture = subsection === undefined
    const visible = visibleLines(this.lines)
    for (let index = 0; index < this.lines.length; index++) {
      const line = visible[index] ?? ''
      if (this.headingName(line) === name) {
        parent = true
        continue
      }
      if (parent && line.startsWith('## ')) break
      if (!parent) continue
      if (subsection !== undefined && line.startsWith('### ')) {
        if (capture) break
        capture = this.headingName(line, name) === subsection
        continue
      }
      if (capture) lines.push(this.lines[index] ?? '')
    }
    return lines
  }

  visibleSection(name: string): string[] {
    return visibleLines(this.section(name))
  }

  hasSection(name: string): boolean {
    return this.sectionNames().includes(name)
  }

  sectionNames(): string[] {
    return this.visible.filter((line) => line.startsWith('## ')).map((line) => this.headingName(line))
  }

  subsections(name: string): string[] {
    return visibleLines(this.section(name)).filter((line) => line.startsWith('### ')).map((line) => this.headingName(line, name))
  }

  private headingName(line: string, parent?: string): string {
    const prefix = parent === undefined ? '## ' : '### '
    if (!line.startsWith(prefix)) return ''
    return sectionName(line.slice(prefix.length).trim(), this.format, parent)
  }

  header(marker: string): string {
    return this.visible.find((line) => line.startsWith(marker))?.slice(marker.length).trim() ?? ''
  }

  tables(section: string, subsection?: string): { header: string[], cells: string[] }[] {
    const rows: { header: string[], cells: string[] }[] = []
    let previous = ''
    let header: string[] | undefined
    for (const line of this.section(section, subsection)) {
      if (!/^\s*\|/.test(line)) {
        previous = ''
        header = undefined
        continue
      }
      if (/^[ \t|:-]+$/.test(line)) {
        if (previous) header = tableCells(previous)
        previous = ''
      } else if (header !== undefined) rows.push({ header, cells: tableCells(line) })
      else previous = line
    }
    return rows
  }

  entries(section: string, step = false): ContractEntry[] {
    const entries: ContractEntry[] = []
    for (const line of this.section(section)) {
      if (!(step ? /^\d+\.\s/ : /^- /).test(line)) continue
      let rest = line.replace(step ? /^\d+\.\s*/ : /^- /, '').trim()
      const key = /^`([^`]*)`/.exec(rest)?.[1] ?? ''
      if (rest.startsWith('`') && /^`[^`]*`/.test(rest)) rest = rest.slice(key.length + 2).trim()
      rest = rest.replace(/^—\s*/, '')
      const first = rest.split('—')[0]?.trim() ?? ''
      const rawHead = /^[a-z][a-z_]*(?:$|\()/.test(first) ? first : ''
      if (rawHead) rest = rest.slice(rawHead.length).trim().replace(/^—\s*/, '')
      entries.push({ key, head: rawHead ? parseHead(rawHead) : null, rawHead, prose: normalizeText(rest) })
    }
    return entries
  }

  constraints(section: string, field: string): { lines: string[], list: string | undefined } {
    const lines = this.section(section, field).filter((line) => line.trim() !== '')
    const raw = lines.find((line) => line.startsWith('Constraints:'))
    const list = raw?.match(/^Constraints:\s*`(.+)`\s*$/)?.[1]
    return { lines, list }
  }

  prose(section: string): string {
    return normalizeText(this.plainText(visibleLines(this.section(section)).filter((line) => !/^\s*\|/.test(line) && !/^\s*---+\s*$/.test(line)).join('\n')))
  }

  bullets(section: string): string[] {
    const items: string[] = []
    let item = ''
    for (const line of [...this.section(section), '']) {
      const marker = /^[ \t]*(?:\d+\.|[-*])[ \t]+/.exec(line)
      if (marker) {
        if (item) items.push(normalizeText(item))
        item = line.slice(marker[0].length)
      } else if (/^[ \t]+\S/.test(line) && item) item += ` ${line}`
      else {
        if (item) items.push(normalizeText(item))
        item = ''
      }
    }
    return items
  }
}

function tableCells(line: string): string[] {
  return line.trim().replace(/\\\|/g, '\u0001').replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.replaceAll('\u0001', '|').trim())
}

function visibleLines(lines: string[]): string[] {
  let marker = ''
  let length = 0
  return lines.map((line) => {
    const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      const run = fence[1] ?? ''
      const rest = fence[2] ?? ''
      if (!marker && !(run[0] === '`' && rest.includes('`'))) {
        marker = run[0] ?? ''
        length = run.length
        return ''
      }
      if (marker === run[0] && run.length >= length && rest.trim() === '') {
        marker = ''
        return ''
      }
    }
    return marker ? '' : line
  })
}

function stripComments(lines: string[]): string[] {
  const visible = visibleLines(lines)
  let comment = false
  return lines.map((line, index) => {
    if (!comment && visible[index] === '' && line !== '') return line
    let rest = line
    let result = ''
    while (rest !== '') {
      const delimiter = comment ? '-->' : '<!--'
      const start = rest.indexOf(delimiter)
      if (start === -1) return result + (comment ? '' : rest)
      if (!comment) result += rest.slice(0, start)
      rest = rest.slice(start + delimiter.length)
      comment = !comment
    }
    return result
  })
}
