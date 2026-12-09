import { afterEach, expect, test } from 'bun:test'

import { deriveContract } from '@/contracts/derive-contract'
import { readKbRoots } from '@/kb/read-kb-roots'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const entity = '---\nid: auth.user\nlifecycle: draft\n---\n'

test('the roots default to inspire_kb and inspire_kb/01_spec', () => {
  expect(readKbRoots({})).toEqual({ kbRoot: 'inspire_kb', specRoot: 'inspire_kb/01_spec' })
})

test('SDD_KB_ROOT moves both roots, and SDD_SPEC_ROOT moves the specification alone', () => {
  expect(readKbRoots({ SDD_KB_ROOT: 'docs/kb/' })).toEqual({ kbRoot: 'docs/kb', specRoot: 'docs/kb/01_spec' })
  expect(readKbRoots({ SDD_SPEC_ROOT: './spec' })).toEqual({ kbRoot: 'inspire_kb', specRoot: 'spec' })
})

test('a project that overrides the roots derives from them', async () => {
  const root = await plannerProjects.create({ 'docs/kb/01_spec/_modules/auth/_domain/user/user.entity.md': entity })
  const contract = deriveContract(root, 'entity', 'auth.user', false, { SDD_KB_ROOT: 'docs/kb' })
  expect(contract.unit?.path).toBe('docs/kb/01_spec/_modules/auth/_domain/user/user.entity.md')
})

test('the factory section of .inspire/emanate.yml names no root', async () => {
  const root = await plannerProjects.create({
    '.inspire/emanate.yml': 'factory:\n  kb_root: docs/kb\n  spec_root: docs/kb/01_spec\n',
    'docs/kb/01_spec/_modules/auth/_domain/user/user.entity.md': entity,
    'inspire_kb/01_spec/.gitkeep': '',
  })
  expect(() => deriveContract(root, 'entity', 'auth.user', false, {})).toThrow('No entity artifact found for auth.user')
})
