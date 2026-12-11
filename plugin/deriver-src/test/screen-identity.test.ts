import { afterEach, expect, test } from 'bun:test'

import { deriveContract } from '@/contracts/derive-contract'
import { preConversionReading } from '@/remap/pre-conversion-reading'

import { plannerProjects } from './create-planner-project'
import { fixtureCaseFiles } from './fixture-case-files'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const screens = 'spec/kb/01_spec/_faces/users/_screens'
const idMap = 'spec/kb/01_spec/_migration/id-map.json'

const project = async (edit: (files: Record<string, string>) => Record<string, string>) => {
  const files = fixtureCaseFiles('screen-layout-edges')
  return plannerProjects.create(edit({ ...files }))
}

const renameDetail = (files: Record<string, string>, written: string): Record<string, string> => {
  const { [`${screens}/detail.screen.md`]: detail = '', [`${screens}/list.screen.md`]: list = '', ...rest } = files
  return {
    ...rest,
    [`${screens}/user-detail.screen.md`]: detail.replace('id: users.detail', 'id: users.user-detail'),
    [`${screens}/list.screen.md`]: list.replaceAll('[users.detail](detail.screen.md)', `[[${written}]]`),
  }
}

test('takes the face from the first segment of the id, never from the path', async () => {
  const root = await project((files) => {
    return Object.fromEntries(Object.entries(files).map(([path, body]) => [path.replace('/_faces/users/_screens/', '/_faces/other/_screens/'), body]))
  })
  const contract = deriveContract(root, 'screen', 'users.list', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.unit).toMatchObject({ id: 'users.list', face: 'users', module: 'users', screen: 'list', path: 'spec/kb/01_spec/_faces/other/_screens/list.screen.md' })
})

test('refuses a screen id that is not {face}.{slug}', async () => {
  const root = await project((files) => ({ ...files, [`${screens}/list.screen.md`]: (files[`${screens}/list.screen.md`] ?? '').replace('id: users.list', 'id: users.users.list') }))
  const contract = deriveContract(root, 'screen', 'users.users.list', false, environment)
  expect(contract.refused?.map((refusal) => refusal.message)).toContain("DR-S2: screen id shape: 'users.users.list' is not '{face}.{slug}'")
})

test('refuses two screens of one face that derive the same route, and allows it across faces', async () => {
  const twin = async (face: string) => project((files) => ({
    ...files,
    [`spec/kb/01_spec/_faces/${face}/${face}.face.md`]: `---\nid: ${face}\nlifecycle: accepted\n---\n`,
    [`spec/kb/01_spec/_faces/${face}/_screens/roster.screen.md`]: (files[`${screens}/list.screen.md`] ?? '').replace('id: users.list', `id: ${face}.roster`),
  }))
  const sameFace = deriveContract(await twin('users'), 'screen', 'users.list', false, environment)
  expect(sameFace.refused?.map((refusal) => refusal.class)).toEqual(['DR-S2'])
  const otherFace = deriveContract(await twin('admin'), 'screen', 'users.list', false, environment)
  expect(otherFace.refused).toBeUndefined()
})

test('before a conversion, resolves an old screen id through the id map, and names the new id in the claims', async () => {
  const viaMap = await project((files) => ({ ...renameDetail(files, 'users.detail'), [idMap]: JSON.stringify({ screens: { 'users.detail': 'users.user-detail' } }) }))
  const direct = await project((files) => renameDetail(files, 'users.user-detail'))
  const mapped = deriveContract(viaMap, 'screen', 'users.list', false, environment, preConversionReading)
  const written = deriveContract(direct, 'screen', 'users.list', false, environment, preConversionReading)
  expect(mapped.refused).toBeUndefined()
  expect(mapped.claims).toEqual(written.claims ?? [])
  expect(mapped.requires).toContainEqual({ kind: 'screen', id: 'users.user-detail', ordering: true })
  expect(mapped.requires).not.toContainEqual({ kind: 'screen', id: 'users.detail', ordering: true })
  expect(mapped.bindings).toMatchObject({
    dispatches: [{ key: 'create', on_success: 'nav:users.user-detail' }],
    navigation: [{ key: 'row', target: 'users.user-detail' }],
  })
})

test('before a conversion, still refuses a transition whose old id the id map does not know', async () => {
  const root = await project((files) => ({ ...renameDetail(files, 'users.detail'), [idMap]: JSON.stringify({ screens: { 'users.other': 'users.user-detail' } }) }))
  const contract = deriveContract(root, 'screen', 'users.list', false, environment, preConversionReading)
  expect([...new Set(contract.refused?.map((refusal) => refusal.class))]).toEqual(['DR-R3'])
})
