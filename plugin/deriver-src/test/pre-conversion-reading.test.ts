import { expect, test } from 'bun:test'

import { parseConversionLinks } from '@/remap/parse-conversion-links'
import { preConversionReading } from '@/remap/pre-conversion-reading'

const from = 'kb/01_spec/_modules/auth/_domain/user/user.create.action.md'

test('reads both forms before a conversion, and gives a wikilink the text the conversion writes for it', () => {
  expect(parseConversionLinks('see [[auth.user|auth::user]], [the audit](../../../../_adr/audit.adr.md) and [[../../patterns/list#Regions]]', from).map(({ form, target, alias, text }) => ({ form, target, alias, text }))).toEqual([
    { form: 'wiki', target: 'auth.user', alias: 'auth::user', text: 'auth::user' },
    { form: 'md', target: '../../../../_adr/audit.adr.md', alias: null, text: 'the audit' },
    { form: 'wiki', target: '../../patterns/list#Regions', alias: null, text: 'list' },
  ])
  const texts = (source: string): string[] => parseConversionLinks(source, from).map((link) => link.text)
  expect(texts('[[auth.user.get\\|auth::user::get]] [[b#ctx]] [[#Errors ]] [[x| ]] [[ y | prose ]] ![[../x/y.adr]] [[x|]]')).toEqual(['auth::user::get', 'b', 'Errors', ' ', ' prose ', 'y.adr', 'x'])
  const unlinked = (source: string): string[] => parseConversionLinks(source, from).map((link) => link.unlinked)
  expect(unlinked('[[ gone #s ]] [[gone| the gone one ]] [[../x/gone]]')).toEqual(['gone#s', ' the gone one ', '../x/gone'])
  expect(parseConversionLinks('`[[example]]`', from)).toEqual([])
})

test('a wikilink names what the Factory named before the conversion: a cell its text, a bundle or process entry its target', () => {
  const linkedId = (path: string): string => path.endsWith('user.entity.md') ? 'auth.user' : ''
  const read = (text: string) => preConversionReading.links(text, from, linkedId).map(({ id, target }) => ({ id, target }))
  expect(read('[[auth.user.get\\|auth::user::get]] [[x#y|users.detail ]] [user](user.entity.md)')).toEqual([
    { id: 'auth::user::get', target: 'auth.user.get' },
    { id: 'users.detail', target: 'x' },
    { id: 'auth.user', target: 'auth.user' },
  ])
  expect(read('[[cases.case.close|close a case]] [[../_modules/cases/cases.module]] [[auth|Auth module]]')).toEqual([
    { id: 'close a case', target: 'cases.case.close' },
    { id: '../_modules/cases/cases.module', target: 'cases' },
    { id: 'Auth module', target: 'auth' },
  ])
})

test('plain text before a conversion reduces a wikilink as the Factory did then, code spans included, and a Markdown link to a specification file to its text', () => {
  expect(preConversionReading.plainText('Emit `[[audit.event.create|audit::event::create]]` per [[adr-x]], [[a|b]] and [the pool](../pool/pool.get.action.md).'))
    .toBe('Emit `audit::event::create` per adr-x, b and the pool.')
})
