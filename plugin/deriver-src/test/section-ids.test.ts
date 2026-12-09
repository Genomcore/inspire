import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { sectionIds } from '@/contracts/section-ids'

test("the Factory's section ids equal INSPIRE's SDD_SECTION_IDS", () => {
  const source = readFileSync(resolve(import.meta.dir, 'fixtures/section-ids/sdd-section-ids.tsv'), 'utf8')
  const rows = source.split('\n').filter((line) => line !== '').map((line) => {
    const [format = '', id = '', name = '', parent = ''] = line.split('\t')
    return { format, id, name, parent }
  })
  expect(sectionIds).toEqual(rows)
})
