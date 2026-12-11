import { expect, test } from 'bun:test'

import { parseLinks } from '@/kb/parse-links'
import { reduceSpecLinks } from '@/kb/reduce-spec-links'

const from = 'kb/01_spec/_modules/auth/_domain/user/user.create.action.md'
const texts = (text: string): string[] => parseLinks(text, from).map((link) => link.text)
const targets = (text: string): string[] => parseLinks(text, from).map((link) => link.target)

test('reads a Markdown link: text for the reader, path joined to the linking file directory', () => {
  expect(parseLinks('per [the audit decision](../../../../_adr/audit.adr.md#D2) and [auth::user](user.entity.md "the user")', from).map(({ target, text, path }) => ({ target, text, path }))).toEqual([
    { target: '../../../../_adr/audit.adr.md#D2', text: 'the audit decision', path: 'kb/01_spec/_adr/audit.adr.md' },
    { target: 'user.entity.md', text: 'auth::user', path: 'kb/01_spec/_modules/auth/_domain/user/user.entity.md' },
  ])
  expect(parseLinks('requires: ["[runtime::run::create](../run/run.create.action.md)"]', from)[0]?.path).toBe('kb/01_spec/_modules/auth/_domain/run/run.create.action.md')
})

test('reads no wikilink', () => {
  expect(parseLinks('see [[auth.user|auth::user]] and [[../../patterns/list#Regions]]', from)).toEqual([])
})

test('reads the CommonMark link forms a person writes by hand', () => {
  expect(texts('[a [b] c](x.md)')).toEqual(['a [b] c'])
  expect(targets('[a](<x.md>) [b](<dir with space/y.md>) [c](foo(1).md)')).toEqual(['x.md', 'dir with space/y.md', 'foo(1).md'])
  expect(targets("[a](x.md 'T') [b](y.md (T))")).toEqual(['x.md', 'y.md'])
  expect(parseLinks('[![alt](x.png)](y.md)', from).map(({ text, target }) => ({ text, target }))).toEqual([{ text: '![alt](x.png)', target: 'y.md' }])
  expect(targets('[site](https://example.com) [mail](mailto:a@b.c) [below](#errors) ![diagram](flow.png)')).toEqual([])
})

test('reads an embed of a Markdown file as a link, and no other image', () => {
  expect(parseLinks('![the flow](../flow.adr.md#D1) ![diagram](flow.png)', from).map(({ text, target, start }) => ({ text, target, start }))).toEqual([{ text: 'the flow', target: '../flow.adr.md#D1', start: 1 }])
  expect(reduceSpecLinks('see ![the flow](../flow.adr.md)')).toBe('see !the flow')
})

test('skips every link in a code span or fenced block, whatever the line endings and indentation', () => {
  const text = [
    '`[user](user.entity.md)` and ``[auth](auth.module.md)`` stay examples, and so does `a span',
    'across a line [x](x.md)`',
    '```markdown',
    '[user](user.entity.md) [auth](auth.module.md)',
    '```',
    '~~~',
    '[auth](auth.module.md)',
    '~~~',
    '- an item',
    '      ```',
    '      [nested](nested.md)',
    '      ```',
    '````',
    '```',
    '[still-code](still-code.md)',
    '````',
    '[kept](kept.md) \\`[escaped](escaped.md)\\`',
  ].join('\n')
  expect(texts(text)).toEqual(['kept', 'escaped'])
  expect(texts('```\r\n[crlf](crlf.md)\r\n```\r\n[after](after.md)\r\n')).toEqual(['after'])
})

test('reduces a Markdown link to a specification file to its text, and leaves every other link as written', () => {
  expect(reduceSpecLinks('Emit per [the pool](../pool/pool.get.action.md) and [the rationale](../_adr/audit.adr.rationale.md).'))
    .toBe('Emit per the pool and the rationale.')
  expect(reduceSpecLinks('See [guide](../README.md), [ticket](../../99_tracker/TASK-1.md), [x](../t/x.template.md), `[the pool](../pool/pool.get.action.md)`, [site](https://example.com) and [[auth.user]].'))
    .toBe('See [guide](../README.md), [ticket](../../99_tracker/TASK-1.md), [x](../t/x.template.md), `[the pool](../pool/pool.get.action.md)`, [site](https://example.com) and [[auth.user]].')
})
