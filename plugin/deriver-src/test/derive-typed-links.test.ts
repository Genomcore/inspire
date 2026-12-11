import { afterEach, expect, test } from 'bun:test'

import { deriveContract } from '@/contracts/derive-contract'

import { plannerProjects } from './create-planner-project'
import { fixtureCaseFiles } from './fixture-case-files'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const screenPath = 'spec/kb/01_spec/_faces/users/_screens/list.screen.md'
const user = 'spec/kb/01_spec/_modules/auth/_domain/user/'
const entity: Record<string, string> = { [`${user}user.entity.md`]: '---\nid: auth::user\nlifecycle: accepted\n---\n\n# Entity: user\n' }

test('names a catalog entry without its typed extension, however the screen spells the path to it', async () => {
  const files = fixtureCaseFiles('screen-layout-edges')
  const screen = (files[screenPath] ?? '')
    .replace('**Pattern:** [list](../../../_design-system/patterns/list.pattern.md)', '**Pattern:** [a roster](../../../_design-system/./patterns/list.pattern.md#Regions)')
    .replace('**Components:** [data-table](../../../_design-system/components/data-table.component.md)', '**Components:** [the table](../../users/../../_design-system/components/data-table.component.md)')
  const root = await plannerProjects.create({ ...files, [screenPath]: screen })
  const contract = deriveContract(root, 'screen', 'users.list', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.pattern).toEqual({ id: 'list', path: 'spec/kb/01_spec/_design-system/patterns/list.pattern.md' })
  expect(contract.components).toEqual([{ id: 'data-table', path: 'spec/kb/01_spec/_design-system/components/data-table.component.md', state: 'implemented' }])
  expect(contract.requires).toContainEqual({ kind: 'layout', id: 'shell', ordering: true })
})

test('reads a wikilink as text, never as a link', async () => {
  const files = fixtureCaseFiles('screen-layout-edges')
  const screen = (files[screenPath] ?? '').replace('[users.detail](detail.screen.md) | clicking a row', '[[users.detail]] | clicking a row')
  const contract = deriveContract(await plannerProjects.create({ ...files, [screenPath]: screen }), 'screen', 'users.list', false, environment)
  expect(contract.refused?.map((refusal) => refusal.class)).toContain('DR-S9')
})

test('refuses a broken Markdown link as an unknown reference and derives no id from its path', async () => {
  const files = { ...fixtureCaseFiles('screen-layout-edges'), ...entity }
  const action = `${user}user.get.action.md`
  const screen = (files[screenPath] ?? '')
    .replace('**Components:** [data-table](../../../_design-system/components/data-table.component.md)', '**Components:** [data-table](../../../_design-system/components/gone.component.md)')
    .replace('[auth::user::get](../../../_modules/auth/_domain/user/user.get.action.md)', '[auth::user::get](../../../_modules/auth/_domain/user/user.gone.action.md)')
    .replace('| [users.detail](detail.screen.md) |', '| [the account](gone.screen.md) |')
  const root = await plannerProjects.create({ ...files, [screenPath]: screen, [action]: (files[action] ?? '').replaceAll('### [auth::user](user.entity.md)', '### [auth::user](gone.entity.md)') })
  const contract = deriveContract(root, 'screen', 'users.list', false, environment)
  expect([...new Set(contract.refused?.map((refusal) => refusal.class))].sort()).toEqual(['DR-R2', 'DR-R3', 'DR-R4'])
  expect(contract.refused?.map((refusal) => refusal.message).join('\n')).not.toContain('gone`')
  const domain = deriveContract(root, 'action', 'auth.user.get', false, environment)
  expect(domain.refused?.map((refusal) => refusal.class)).toContain('DR-R1')
})

test('a broken Markdown link in Outputs is refused, and one in frontmatter requires or a layout pattern names nothing', async () => {
  const files = { ...fixtureCaseFiles('screen-layout-edges'), ...entity }
  const layout = 'spec/kb/01_spec/_design-system/layouts/collection.layout.md'
  const root = await plannerProjects.create({
    ...files,
    [`${user}user.get.action.md`]: (files[`${user}user.get.action.md`] ?? '').replace('An array of [auth::user](user.entity.md) entities.', 'An array of [auth::user](gone.entity.md) entities.'),
    [`${user}user.create.action.md`]: (files[`${user}user.create.action.md`] ?? '').replace('"[auth::password::hash](../password/password.hash.action.md)"', '"[auth::password::hash](../password/password.gone.action.md)"'),
    [layout]: (files[layout] ?? '').replace('**Pattern:** [list](../patterns/list.pattern.md)', '**Pattern:** [list](../patterns/gone.pattern.md)'),
  })
  const get = deriveContract(root, 'action', 'auth.user.get', false, environment)
  expect(get.refused?.map((refusal) => refusal.message)).toContain('DR-R1: ## Outputs links a file that does not exist, so it names no entity document')
  const create = deriveContract(root, 'action', 'auth.user.create', false, environment)
  expect(JSON.stringify(create)).not.toContain('password.gone')
  expect((create.requires ?? []).filter((requirement) => requirement.kind === 'action')).toEqual([])
  const collection = deriveContract(root, 'layout', 'collection', false, environment)
  expect(JSON.stringify(collection)).not.toContain('gone')
  expect((collection.requires ?? []).filter((requirement) => requirement.kind === 'pattern')).toEqual([])
})

test('a claim quoting a Markdown link to a specification file keeps its fingerprint when the file moves', async () => {
  const files = fixtureCaseFiles('screen-layout-edges')
  const note = (path: string) => (files[screenPath] ?? '').replace('| the primary table feed |', `| the primary table feed, per [the feeds decision](${path}) |`)
  const here = await plannerProjects.create({ ...files, 'spec/kb/01_spec/_adr/feeds.adr.md': '# ADR\n', [screenPath]: note('../../../_adr/feeds.adr.md') })
  const moved = await plannerProjects.create({ ...files, 'spec/kb/01_spec/_adr/data/feeds.adr.md': '# ADR\n', [screenPath]: note('../../../_adr/data/feeds.adr.md') })
  const fingerprint = (root: string): string => deriveContract(root, 'screen', 'users.list', false, environment).claims?.find((entry) => entry.id === 'users.list/data/main')?.fingerprint ?? ''
  expect(fingerprint(here)).toStartWith('sha256:')
  expect(fingerprint(moved)).toBe(fingerprint(here))
})

test('finds a bound action and the shell wherever their files sit', async () => {
  const files = fixtureCaseFiles('screen-layout-edges')
  const relocate = (text: string): string => text.replaceAll('/_modules/auth/_domain/user/', '/elsewhere/').replaceAll('/_design-system/layouts/', '/frames/')
  const moved = Object.fromEntries(Object.entries(files).map(([path, body]) => [relocate(path), relocate(body)]))
  const root = await plannerProjects.create(moved)
  const contract = deriveContract(root, 'screen', 'users.list', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.layouts).toEqual([
    { id: 'shell', path: 'spec/kb/01_spec/frames/shell.layout.md' },
    { id: 'collection', path: 'spec/kb/01_spec/frames/collection.layout.md' },
  ])
})
