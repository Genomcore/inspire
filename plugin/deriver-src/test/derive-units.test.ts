import { afterEach, expect, test } from 'bun:test'
import { readFile, realpath } from 'node:fs/promises'
import { join } from 'node:path'

import { PlannerError } from '@/errors/planner-error'
import { deriveUnits } from '@/planner/derive-units'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const recordingDerive = [
  '#!/bin/bash',
  'key="$(printf %s "$3" | tr / _)"',
  'printf \'%s|%s|%s\\n\' "$*" "$PWD" "$SDD_KB_ROOT" >> calls.log',
  'cat "contracts/$key"',
  'exit "$(cat "codes/$key" 2>/dev/null || echo 0)"',
  '',
].join('\n')

const project = async (contracts: Record<string, string>, codes: Record<string, number> = {}) => {
  const files = {
    ...Object.fromEntries(Object.entries(contracts).map(([path, contract]) => [`contracts/${path.replaceAll('/', '_')}`, contract])),
    ...Object.fromEntries(Object.entries(codes).map(([path, code]) => [`codes/${path.replaceAll('/', '_')}`, String(code)])),
  }
  return plannerProjects.create(files, { 'derive.sh': recordingDerive })
}

test('builds each unit from its derived contract, in frontier order, a screen under the face its id names', async () => {
  const root = await project({
    'kb/01_spec/_modules/auth/_domain/user/user.entity.md': JSON.stringify({
      unit: { id: 'auth.user', module: 'auth', population: 'external' },
      claims: [{ id: 'auth.user/field/email/unique', fingerprint: 'sha256:aa' }, { id: 'auth.user/pre/P1', fingerprint: 'sha256:bb' }, {}],
      requires: [{ kind: 'action', id: 'auth.user.list' }, { kind: 'entity', id: 'auth.org', ordering: false }],
    }),
    'kb/01_spec/_faces/admin/_screens/user-detail.screen.md': JSON.stringify({ unit: { id: 'admin.user-detail', module: 'users' } }),
    'kb/01_spec/_design-system/components/paginator.component.md': JSON.stringify({ unit: { id: 'paginator' }, refused: [{ class: 'DR-C3' }] }),
  }, { 'kb/01_spec/_design-system/components/paginator.component.md': 4 })
  const derived = await deriveUnits([join(root, 'derive.sh')], [
    { kind: 'entity', path: 'kb/01_spec/_modules/auth/_domain/user/user.entity.md' },
    { kind: 'screen', path: 'kb/01_spec/_faces/admin/_screens/user-detail.screen.md' },
    { kind: 'component', path: 'kb/01_spec/_design-system/components/paginator.component.md' },
  ], root, { PATH: process.env.PATH, SDD_KB_ROOT: 'kb' })
  expect(derived.map(({ unit }) => unit)).toEqual([
    {
      kind: 'entity', id: 'auth.user', path: 'kb/01_spec/_modules/auth/_domain/user/user.entity.md', module: 'auth', face: null,
      population: 'external', datastore: null, profiles: [], claims: 3,
      requires: [{ kind: 'action', id: 'auth.user.list', ordering: true }, { kind: 'entity', id: 'auth.org', ordering: false }],
    },
    {
      kind: 'screen', id: 'admin.user-detail', path: 'kb/01_spec/_faces/admin/_screens/user-detail.screen.md', module: 'users', face: 'admin',
      population: null, datastore: null, profiles: [], claims: 0, requires: [],
    },
    {
      kind: 'component', id: 'paginator', path: 'kb/01_spec/_design-system/components/paginator.component.md', module: null, face: null,
      population: null, datastore: null, profiles: [], claims: 0, requires: [],
    },
  ])
  expect(derived.map(({ claims }) => claims)).toEqual([
    [
      { id: 'auth.user/field/email/unique', fingerprint: 'sha256:aa' },
      { id: 'auth.user/pre/P1', fingerprint: 'sha256:bb' },
      { id: '', fingerprint: '' },
    ],
    [],
    [],
  ])
  const calls = (await readFile(join(root, 'calls.log'), 'utf8')).trim().split('\n').sort()
  const cwd = await realpath(root)
  expect(calls).toEqual([
    `component --file kb/01_spec/_design-system/components/paginator.component.md|${cwd}|kb`,
    `entity --file kb/01_spec/_modules/auth/_domain/user/user.entity.md|${cwd}|kb`,
    `screen --file kb/01_spec/_faces/admin/_screens/user-detail.screen.md|${cwd}|kb`,
  ])
})

test('reports the first unit in frontier order whose derivation failed', async () => {
  const root = await project({ 'kb/a.md': '{}', 'kb/b.md': '{}' }, { 'kb/a.md': 3, 'kb/b.md': 5 })
  const error = await deriveUnits([join(root, 'derive.sh')], [
    { kind: 'entity', path: 'kb/a.md' },
    { kind: 'entity', path: 'kb/b.md' },
  ], root, { PATH: process.env.PATH }).catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(PlannerError)
  expect(error).toMatchObject({ exitCode: 6, message: 'derive.ts exited 3 on entity kb/a.md' })
})

test.each(['not json', '[]', '{"unit":{}}', '{"unit":{"id":""}}'])('rejects an unreadable contract: %s', async (contract) => {
  const root = await project({ 'kb/a.md': contract })
  const error = await deriveUnits([join(root, 'derive.sh')], [{ kind: 'action', path: 'kb/a.md' }], root, { PATH: process.env.PATH })
    .catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(PlannerError)
  expect(error).toMatchObject({ exitCode: 6, message: 'derive.ts produced no readable contract for action kb/a.md' })
})

test('gives a screen and a face\'s process their face\'s profiles, a bundle its own, any other process the backend\'s, and every other unit its layer\'s', async () => {
  const skill = (frontmatter: string): string => `---\n${frontmatter}\n---\n`
  const root = await plannerProjects.create({
    'inspire_kb/00_bootstrap/stack.md': '---\nprofiles: [react, nestjs]\n---\n',
    '.claude/skills/inspire-code-react/SKILL.md': skill('stack: react\nlayer: frontend'),
    '.claude/skills/inspire-code-angular/SKILL.md': skill('stack: angular\nlayer: frontend'),
    '.claude/skills/inspire-code-nestjs/SKILL.md': skill('stack: nestjs\nlayer: backend'),
    '.claude/skills/inspire-code-express/SKILL.md': skill('stack: express\nlayer: backend'),
    'inspire_kb/01_spec/_faces/backoffice/backoffice.face.md': '---\nid: backoffice\nprofiles: [angular]\n---\n',
    'inspire_kb/01_spec/_bundles/legacy.bundle.md': '---\nid: legacy\nprofiles: [express]\n---\n',
    ...Object.fromEntries(([
      ['inspire_kb/01_spec/_faces/backoffice/_screens/list.screen.md', { unit: { id: 'backoffice.list' } }],
      ['inspire_kb/01_spec/_faces/portal/_screens/list.screen.md', { unit: { id: 'portal.list' } }],
      ['inspire_kb/01_spec/_bundles/legacy.bundle.md', { unit: { id: 'legacy' } }],
      ['inspire_kb/01_spec/_bundles/api.bundle.md', { unit: { id: 'api' } }],
      ['inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md', { unit: { id: 'auth.user' } }],
      ['inspire_kb/01_spec/_processes/warm-up.process.md', { unit: { id: 'global.warm-up' } }],
      ['inspire_kb/01_spec/_faces/backoffice/_processes/idle.process.md', { unit: { id: 'backoffice.idle' } }],
      ['inspire_kb/01_spec/_faces/portal/_processes/renew.process.md', { unit: { id: 'portal.renew' } }],
      ['inspire_kb/01_spec/_modules/backoffice/_processes/purge.process.md', { unit: { id: 'backoffice.purge' } }],
    ] satisfies Array<[string, unknown]>).map(([path, contract]) => [`contracts/${path.replaceAll('/', '_')}`, JSON.stringify(contract)])),
  }, { 'derive.sh': recordingDerive })
  const derived = await deriveUnits([join(root, 'derive.sh')], [
    { kind: 'screen', path: 'inspire_kb/01_spec/_faces/backoffice/_screens/list.screen.md' },
    { kind: 'screen', path: 'inspire_kb/01_spec/_faces/portal/_screens/list.screen.md' },
    { kind: 'bundle', path: 'inspire_kb/01_spec/_bundles/legacy.bundle.md' },
    { kind: 'bundle', path: 'inspire_kb/01_spec/_bundles/api.bundle.md' },
    { kind: 'entity', path: 'inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md' },
    { kind: 'process', path: 'inspire_kb/01_spec/_processes/warm-up.process.md' },
    { kind: 'process', path: 'inspire_kb/01_spec/_faces/backoffice/_processes/idle.process.md' },
    { kind: 'process', path: 'inspire_kb/01_spec/_faces/portal/_processes/renew.process.md' },
    { kind: 'process', path: 'inspire_kb/01_spec/_modules/backoffice/_processes/purge.process.md' },
  ], root, { PATH: process.env.PATH })
  expect(derived.map(({ unit }) => [unit.id, unit.face, unit.profiles])).toEqual([
    ['backoffice.list', 'backoffice', ['angular']],
    ['portal.list', 'portal', ['react']],
    ['legacy', null, ['express']],
    ['api', null, ['nestjs']],
    ['auth.user', null, ['nestjs']],
    ['global.warm-up', null, ['nestjs']],
    ['backoffice.idle', 'backoffice', ['angular']],
    ['portal.renew', 'portal', ['react']],
    ['backoffice.purge', null, ['nestjs']],
  ])
})
