import { afterEach, expect, test } from 'bun:test'

import { fingerprintPayload } from '@/contracts/fingerprint-payload'
import { LinkResolver } from '@/remap/link-resolver'
import { planLinkRestamps } from '@/remap/plan-link-restamps'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const unit = 'kb/01_spec/_modules/auth/_domain/pool/pool.edit.action.md'
const payload = (...parts: string[]) => ({ fingerprint: fingerprintPayload(parts), parts, path: unit })
const files = {
  'kb/01_spec/_adr/pools.adr.md': '# ADR\n',
  'kb/01_spec/_modules/auth/_domain/pool/pool.get.action.md': '---\nid: auth::pool::get\n---\n',
  'kb/01_spec/_modules/auth/_domain/pool/pool.list.action.md': '---\nid: auth::pool::list\n---\n',
  'kb/01_spec/_modules/auth/_domain/project/project.entity.md': '---\nid: auth::project\n---\n',
  'kb/01_spec/_modules/workspace/_domain/workspace/workspace.entity.md': '---\nid: workspace::workspace\n---\n',
}

const resolvers = async () => {
  const before = await plannerProjects.create(files)
  const after = await plannerProjects.create(files)
  return { before: new LinkResolver(before, 'kb', 'kb/01_spec'), after: new LinkResolver(after, 'kb', 'kb/01_spec') }
}

test('a claim is link-only when its text matches with every link reduced to its label and each link names the same id', async () => {
  const before = new Map([
    ['a/step/B1', payload('', 'Read the pool per [[../../01_adr/adr-pools]].')],
    ['a/step/B2', payload('', 'Call [[auth.pool.get|auth::pool::get]] first.')],
    ['a/step/B3', payload('', 'Check [[auth.pool.get|auth::pool::get]].')],
    ['a/pre/owner', payload('exists', 'The caller owns the [[auth.project|project]].')],
    ['a/step/B4', payload('', 'Unchanged.')],
  ])
  const after = new Map([
    ['a/step/B1', payload('', 'Read the pool per [adr-pools](../../../../_adr/pools.adr.md).')],
    ['a/step/B2', payload('', 'Call [auth::pool::get](pool.get.action.md) first.')],
    ['a/step/B3', payload('', 'Check [auth::pool::list](pool.list.action.md).')],
    ['a/pre/owner', payload('exists', 'The caller owns the [project](../../../workspace/_domain/workspace/workspace.entity.md).')],
    ['a/step/B4', payload('', 'Unchanged.')],
  ])
  const { restamps, changed } = planLinkRestamps(before, after, await resolvers())
  expect([...restamps.keys()].sort()).toEqual(['a/step/B1', 'a/step/B2'])
  expect(restamps.get('a/step/B2')).toEqual({ from: before.get('a/step/B2')?.fingerprint ?? '', to: after.get('a/step/B2')?.fingerprint ?? '' })
  expect([...changed.keys()].sort()).toEqual(['a/pre/owner', 'a/step/B3'])
})

test('a Markdown link to nothing compares as the text the conversion writes in its place, and an embed keeps its mark', async () => {
  const before = new Map([
    ['a/pre/note', payload('exists', 'Per [the \\| old note](../../_notes/gone.md) and ![the pool](pool.get.action.md).')],
    ['a/pre/other', payload('exists', 'Per [the old note](../../_notes/gone.md).')],
  ])
  const after = new Map([
    ['a/pre/note', payload('exists', 'Per the \\| old note and ![the pool](pool.get.action.md).')],
    ['a/pre/other', payload('exists', 'Per the new note.')],
  ])
  const { restamps, changed } = planLinkRestamps(before, after, await resolvers())
  expect([...restamps.keys()]).toEqual(['a/pre/note'])
  expect([...changed.keys()]).toEqual(['a/pre/other'])
})
