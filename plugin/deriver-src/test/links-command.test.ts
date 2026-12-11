import { expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { joinLinkPath } from '@/kb/join-link-path'
import { linkPositions } from '@/kb/link-positions'
import { linkRecord } from '@/kb/link-record'
import { linkRows } from '@/kb/link-rows'
import { scanMarkdown } from '@/kb/scan-markdown'

function fileWith(content: string | Uint8Array): string {
  const file = join(mkdtempSync(join(tmpdir(), 'links-')), 'a.md')
  writeFileSync(file, content)
  return file
}

test('joins a link path to the directory of its file and normalizes it', () => {
  expect(joinLinkPath('kb/m', 'x.md')).toBe('kb/m/x.md')
  expect(joinLinkPath('kb/m', '../n/./x.md')).toBe('kb/n/x.md')
  expect(joinLinkPath('kb', '../../x.md')).toBe('../x.md')
  expect(joinLinkPath('.', 'x.md')).toBe('x.md')
  expect(joinLinkPath('/abs/kb', '../../../x.md')).toBe('/x.md')
  expect(joinLinkPath('kb/m', '/source/app.ts')).toBe('/source/app.ts')
})

test('lists the links of a file as rows, with wikilinks only on request', () => {
  const file = fileWith('see [x](b.md), [[w|t]] and `[[code]]`\n![e](/r/e.md)\n')
  const directory = file.slice(0, file.lastIndexOf('/'))
  expect(linkRows(file, false)).toBe(`1\tmd\tb.md\tx\t${directory}/b.md\n2\tembed\t/r/e.md\te\t\u001d/r/e.md\n`)
  expect(linkRows(file, true).split('\n')[1]).toBe('1\twiki\tw\tt\t')
})

test('keeps the bytes of a file that is not UTF-8 and decodes a percent-escape to its bytes', () => {
  const file = fileWith(Buffer.from('[a\xf1o](a%C3%B1o.md)\n', 'latin1'))
  const row = Buffer.from(linkRows(file, false), 'latin1')
  expect(row.includes(Buffer.from('a\xf1o\t', 'latin1'))).toBe(true)
  expect(row.includes(Buffer.from('/a\xc3\xb1o.md\n', 'latin1'))).toBe(true)
})

test('gives the place of each link in bytes, and leaves out a link inside the text of another', () => {
  const file = fileWith('---\nk: "[[fm]]"\n---\nñ [x](b.md) [[w]] `[[c]]` [o ![n](n.md)](<o p.md> "t")\n')
  expect(linkPositions(file, 'a.md').split('\n')).toEqual([
    'F\ta.md',
    'W\t2\t1\t5\t6',
    'M\t4\t0\t4\t9\t3\tb.md\tb.md',
    'W\t4\t0\t14\t5',
    'M\t4\t0\t28\t28\t14\to p.md\to p.md',
    'C\t1',
    '',
  ])
})

test('marks every line as frontmatter when the frontmatter never closes', () => {
  const scan = scanMarkdown('---\na: [[x]]\nb: 1')
  expect(scan.frontmatterEnd).toBe(4)
  expect(scanMarkdown('# t\n[[x]]\n').frontmatterEnd).toBe(0)
})

test('writes the record of a corpus case', () => {
  const file = fileWith('a `b` [x](y.md)\n```\n[[w]]\n```\n')
  expect(JSON.parse(linkRecord(file))).toEqual({
    links: [{ line: 1, form: 'md', target: 'y.md', text: 'x' }],
    code: [{ kind: 'span', from: 1, to: 1, text: '`b`' }, { kind: 'fence', from: 2, to: 4 }],
  })
})
