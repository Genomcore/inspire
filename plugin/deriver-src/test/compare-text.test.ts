import { expect, test } from 'bun:test'

import { compareText } from '@/planner/compare-text'

test('compares by code unit, as LC_ALL=C sort does', () => {
  expect(compareText('a', 'a')).toBe(0)
  expect(compareText('a', 'b')).toBe(-1)
  expect(compareText('b', 'a')).toBe(1)
  expect(['b', 'a.b', 'B', 'a-b', 'a'].sort(compareText)).toEqual(['B', 'a', 'a-b', 'a.b', 'b'])
})
