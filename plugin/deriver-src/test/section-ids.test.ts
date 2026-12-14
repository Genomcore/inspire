import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { sectionIds } from '@/contracts/section-ids'

const table = resolve(import.meta.dir, '../../base/bin/section-ids.tsv')

test('the section ids are the rows of plugin/base/bin/section-ids.tsv', () => {
  const lines = readFileSync(table, 'utf8').split('\n').filter((line) => line !== '')
  expect(sectionIds.length).toBe(lines.length)
  expect(sectionIds.map(({ format, id, name, parent }) => [format, id, name, parent].join('\t'))).toEqual(lines)
})

test('a row carries its format, id, name and parent', () => {
  expect(sectionIds).toContainEqual({ format: 'entity', id: 'ENT4', name: 'Fields', parent: '' })
  expect(sectionIds).toContainEqual({ format: 'screen', id: 'SCR4', name: 'Data', parent: 'Bindings' })
})
