import { expect, test } from 'bun:test'

import { outcomeParts } from '@/contracts/outcome-parts'

test('splits an outcome on "; " and keeps a semicolon inside a part', () => {
  expect(outcomeParts('refresh store `studies`; → [portal.detail](detail.screen.md) param `id`')).toEqual([
    'refresh store `studies`',
    '→ [portal.detail](detail.screen.md) param `id`',
  ])
  expect(outcomeParts('→ [a;b](../a;b/x.screen.md)')).toEqual(['→ [a;b](../a;b/x.screen.md)'])
  expect(outcomeParts('state `a;b`')).toEqual(['state `a;b`'])
})

test('reads an empty cell, a dash or none as no outcome', () => {
  for (const cell of ['', ' - ', '—', 'n/a', 'none']) expect(outcomeParts(cell)).toEqual([])
  expect(outcomeParts('state `error`;  —')).toEqual(['state `error`'])
})
