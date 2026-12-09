import { afterEach, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { deriveContract } from '@/contracts/derive-contract'
import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'kb', SDD_SPEC_ROOT: 'kb/01_spec' }
const spec = 'kb/01_spec'
const storePath = `${spec}/_faces/portal/portal.store.md`
const shellPath = `${spec}/_design-system/layouts/shell.layout.md`
const studiesPath = `${spec}/_faces/portal/_screens/studies.screen.md`
const detailPath = `${spec}/_faces/portal/_screens/study-detail.screen.md`
const fingerprint = (...parts: string[]): string => `sha256:${createHash('sha256').update(parts.join('\u001e')).digest('hex')}`

const action = (id: string): string => `---\nid: ${id}\nlifecycle: accepted\n---\n`
const domain = {
  [`${spec}/_modules/auth/_domain/user/user.me.action.md`]: action('auth::user::me'),
  [`${spec}/_modules/studies/_domain/study/study.list.action.md`]: action('studies::study::list'),
  [`${spec}/_modules/studies/_domain/study/study.get.action.md`]: action('studies::study::get'),
  [`${spec}/_modules/studies/_domain/study/study.create.action.md`]: action('studies::study::create'),
}
const face = (frontmatter = ''): string => `---\nid: portal\nshell: /portal\nbundles: [api]\n${frontmatter}---\n\n# Face: portal\n`

const serverKeys = `| Key | Action | Load | On error | Notes |
|---|---|---|---|---|
| \`me\` | [auth::user::me](../../_modules/auth/_domain/user/user.me.action.md) | start-up | → [portal.studies](_screens/studies.screen.md) | the signed-in user |
| \`studies\` | [studies::study::list](../../_modules/studies/_domain/study/study.list.action.md) | first read | — | |
| \`study\` | [studies::study::get](../../_modules/studies/_domain/study/study.get.action.md) | on change of \`currentStudyId\` | clear | |`

const clientKeys = `| Key | Type | Initial | Persist | Notes |
|---|---|---|---|---|
| \`currentStudyId\` | uuid | — | local | the study being worked on |`

const errorRows = `| Class | Outcome |
|---|---|
| \`unauthenticated\` | → [portal.studies](_screens/studies.screen.md) |
| \`other\` | keep |`

const store = (server = serverKeys, client = clientKeys, errors = errorRows): string =>
  `---\nlifecycle: accepted\n---\n\n# Store: portal\n\n## STO1: Purpose\n\nWhat the portal keeps between screens.\n\n## STO2: Server keys\n\n${server}\n\n## STO3: Client keys\n\n${client}\n\n## STO4: On error\n\n${errors}\n`

const studiesBindings = {
  data: `| Key | Action | Notes |
|---|---|---|
| \`rows\` | [studies::study::list](../../../_modules/studies/_domain/study/study.list.action.md) | the table |
| \`current\` | store \`studies\` | the cached list |`,
  dispatches: `| Key | Action | Trigger | On success | On error |
|---|---|---|---|---|
| \`create\` | [studies::study::create](../../../_modules/studies/_domain/study/study.create.action.md) | primary action | refresh store \`studies\`; → [portal.study-detail](study-detail.screen.md) param \`id\` | state \`error\` |`,
  navigation: `| Key | Target | Trigger | Then |
|---|---|---|---|
| \`row\` | [portal.study-detail](study-detail.screen.md) param \`id\` | clicking a row | set store \`currentStudyId\` from param \`id\` |`,
  states: `| Key | When | Presentation |
|---|---|---|
| \`error\` | \`create\` rejects | the failure message |`,
}

const studies = (bindings: Partial<typeof studiesBindings> = {}): string => {
  const merged = { ...studiesBindings, ...bindings }
  return `---\nid: portal.studies\nmodule: studies\nscreen: list\nlifecycle: accepted\n---\n\n# list\n\n**Features:** FEAT-01\n\n## Purpose\n\nA researcher works on studies.\n\n## Bindings\n\n### Data\n\n${merged.data}\n\n### Dispatches\n\n${merged.dispatches}\n\n### Navigation\n\n${merged.navigation}\n\n### States\n\n${merged.states}\n`
}

const detail = `---\nid: portal.study-detail\nmodule: studies\nscreen: detail\nlifecycle: accepted\n---\n\n# detail\n\n**Features:** FEAT-01\n\n## Purpose\n\nA researcher reads a study.\n\n## Bindings\n\n### Parameters\n\n| Key | In | Type | Required | Notes |\n|---|---|---|---|---|\n| \`id\` | path | uuid | yes | the study |\n\n### Data\n\n| Key | Action | Notes |\n|---|---|---|\n| \`study\` | store \`study\` | the study |\n`

const shell = (frontmatter = 'faces: [portal]\n', bindings = '| Key | Action | Notes |\n|---|---|---|\n| `user` | store `me` | the name in the sidebar footer |'): string =>
  `---\n${frontmatter}---\n\n# Layout: shell\n\n**Purpose:** the portal chrome\n**State:** to-extract\n**Pattern:** —\n\n## LAY2: Geometry\n\n| Element | Property | Value | Source |\n|---|---|---|---|\n| \`sidebar\` | width | 240px | generated |\n\n## LAY8: Bindings\n\n### LAY9: Data\n\n${bindings}\n`

const baseFiles = (): Record<string, string> => ({
  ...domain,
  [`${spec}/_faces/portal/portal.face.md`]: face(),
  [storePath]: store(),
  [studiesPath]: studies(),
  [detailPath]: detail,
})

const project = (files: Record<string, string> = {}): Promise<string> => plannerProjects.create({ ...baseFiles(), [shellPath]: shell(), ...files })

test('a store claims each server key, then each client key, then each error class', async () => {
  const contract = deriveContract(await project(), 'store', 'portal', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.unit).toEqual({ kind: 'store', id: 'portal', path: storePath, lifecycle: 'accepted', face: 'portal' })
  expect(contract.claims).toEqual([
    { id: 'portal/store/me/load', oracle: 'test', fingerprint: fingerprint('auth.user.me', 'start-up') },
    { id: 'portal/store/me/on-error', oracle: 'test', fingerprint: fingerprint('nav:portal.studies') },
    { id: 'portal/store/studies/load', oracle: 'test', fingerprint: fingerprint('studies.study.list', 'first-read') },
    { id: 'portal/store/study/load', oracle: 'test', fingerprint: fingerprint('studies.study.get', 'on-change:currentStudyId') },
    { id: 'portal/store/study/on-error', oracle: 'test', fingerprint: fingerprint('clear') },
    { id: 'portal/store/currentStudyId/initial', oracle: 'test', fingerprint: fingerprint('uuid', '') },
    { id: 'portal/store/currentStudyId/persist', oracle: 'test', fingerprint: fingerprint('local') },
    { id: 'portal/store/on-error/unauthenticated', oracle: 'test', fingerprint: fingerprint('nav:portal.studies') },
    { id: 'portal/store/on-error/other', oracle: 'test', fingerprint: fingerprint('keep') },
  ])
  expect(contract.server).toEqual([
    { key: 'me', action: 'auth.user.me', load: 'start-up', on_error: 'nav:portal.studies' },
    { key: 'studies', action: 'studies.study.list', load: 'first-read', on_error: 'default' },
    { key: 'study', action: 'studies.study.get', load: 'on-change:currentStudyId', on_error: 'clear' },
  ])
  expect(contract.client).toEqual([{ key: 'currentStudyId', type: 'uuid', initial: null, persist: 'local' }])
  expect(contract.on_error).toEqual([{ class: 'unauthenticated', outcome: 'nav:portal.studies' }, { class: 'other', outcome: 'keep' }])
  expect(contract.requires).toEqual(['auth.user.me', 'studies.study.get', 'studies.study.list'].map((id) => ({ kind: 'action', id, ordering: false })))
})

test('a store whose file names no face, or with a malformed row, is refused', async () => {
  const orphan = deriveContract(await project({ [`${spec}/_faces/admin/admin.store.md`]: store() }), 'store', 'admin', false, environment)
  expect(orphan.refused?.map((refusal) => refusal.class)).toContain('DR-K1')
  expect(orphan.refused?.map((refusal) => refusal.message).join('\n')).not.toContain('did you mean')
  const typo = deriveContract(await project({ [`${spec}/_faces/portl/portl.store.md`]: store() }), 'store', 'portl', false, environment)
  expect(typo.refused?.map((refusal) => refusal.message)).toContain("DR-K1: store names face 'portl', which no face declares (no portl.face.md) — the file is {face}.store.md — did you mean 'portal' (portal.store.md)?")
  const looping = store(
    `| Key | Action | Load | On error | Notes |\n|---|---|---|---|---|\n| \`a\` | [studies::study::get](../../_modules/studies/_domain/study/study.get.action.md) | on change of \`b\` | — | |\n| \`b\` | [studies::study::list](../../_modules/studies/_domain/study/study.list.action.md) | on change of \`a\` | — | |`,
    '| Key | Type | Initial | Persist | Notes |\n|---|---|---|---|---|\n| `c` | uuid | — | forever | |',
    '| Class | Outcome |\n|---|---|\n| `teapot` | keep |',
  )
  const refused = deriveContract(await project({ [storePath]: looping }), 'store', 'portal', false, environment).refused ?? []
  const messages = refused.map((refusal) => refusal.message)
  expect(messages).toContain("DR-K2: server key 'a' loads on a chain of 'on change of' that comes back to it")
  expect(messages).toContain("DR-K2: client key 'c' Persist is 'forever' — one of 'none', 'session' or 'local'")
  expect(messages).toContain("DR-K2: error class 'teapot' is not one of unauthenticated, forbidden, not-found, unavailable, other")
})

test('a screen reads and writes its face store through its own binding claims', async () => {
  const contract = deriveContract(await project(), 'screen', 'portal.studies', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.claims).toEqual([
    { id: 'portal.studies/data/rows', oracle: 'test', fingerprint: fingerprint('studies.study.list', 'the table') },
    { id: 'portal.studies/data/current', oracle: 'test', fingerprint: fingerprint('store:studies', 'the cached list') },
    { id: 'portal.studies/dispatch/create', oracle: 'test', fingerprint: fingerprint('studies.study.create', 'primary action', 'store-refresh:studies;nav:portal.study-detail(id)', 'state:error') },
    { id: 'portal.studies/nav/row', oracle: 'test', fingerprint: fingerprint('portal.study-detail(id)', 'clicking a row', 'store-set:currentStudyId<-id') },
    { id: 'portal.studies/state/error', oracle: 'test', fingerprint: fingerprint('`create` rejects', 'the failure message') },
  ])
  expect(contract.requires).toContainEqual({ kind: 'store', id: 'portal', ordering: true })
  expect(contract.requires).toContainEqual({ kind: 'layout', id: 'shell', ordering: true })
  expect(contract.requires).toContainEqual({ kind: 'action', id: 'studies.study.list', ordering: true })
  expect(contract.requires).toContainEqual({ kind: 'action', id: 'studies.study.create', ordering: true })
})

test('a navigation row without Then keeps the fingerprint it had before the store', async () => {
  const navigation = '| Key | Target | Trigger |\n|---|---|---|\n| `row` | [portal.study-detail](study-detail.screen.md) param `id` | clicking a row |'
  const contract = deriveContract(await project({ [studiesPath]: studies({ navigation }) }), 'screen', 'portal.studies', false, environment)
  expect(contract.claims).toContainEqual({ id: 'portal.studies/nav/row', oracle: 'test', fingerprint: fingerprint('portal.study-detail(id)', 'clicking a row') })
})

test('a store read or write that names no key of the right kind is refused', async () => {
  const data = '| Key | Action | Notes |\n|---|---|---|\n| `ghost` | store `nowhere` | |'
  const dispatches = '| Key | Action | Trigger | On success | On error |\n|---|---|---|---|---|\n| `create` | [studies::study::create](../../../_modules/studies/_domain/study/study.create.action.md) | primary action | refresh store `currentStudyId` | set store `me` |'
  const navigation = '| Key | Target | Trigger | Then |\n|---|---|---|---|\n| `row` | [portal.study-detail](study-detail.screen.md) param `id` | clicking a row | set store `study` from param `id` |'
  const states = '| Key | When | Presentation |\n|---|---|---|\n| `error` | `create` rejects | the failure message |'
  const refused = deriveContract(await project({ [studiesPath]: studies({ data, dispatches, navigation, states }) }), 'screen', 'portal.studies', false, environment).refused ?? []
  expect(refused.map((refusal) => refusal.message).sort()).toEqual([
    "DR-K3: screen reads store key 'nowhere', which the store of face 'portal' does not declare",
    "DR-K3: screen refreshes store key 'currentStudyId', which is a client key — only a server key can be",
    "DR-K3: screen sets store key 'study', which is a server key — only a client key can be",
    "DR-S8: store write on error: 'set store `me`' — a dispatch writes the store on success only",
  ])
})

test('a dispatch outcome that leaves twice on one side is refused', async () => {
  const dispatches = '| Key | Action | Trigger | On success | On error |\n|---|---|---|---|---|\n| `create` | [studies::study::create](../../../_modules/studies/_domain/study/study.create.action.md) | primary action | state `error`; → [portal.study-detail](study-detail.screen.md) param `id` | — |'
  const refused = deriveContract(await project({ [studiesPath]: studies({ dispatches }) }), 'screen', 'portal.studies', false, environment).refused ?? []
  expect(refused.map((refusal) => refusal.message)).toEqual(["DR-S8: two outcomes leave one dispatch: 'create' navigates or enters a state twice on one side"])
})

test('the shell binds data under its layout id and requires the store', async () => {
  const contract = deriveContract(await project(), 'layout', 'shell', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.claims).toEqual([
    { id: 'shell/geometry/sidebar/width', oracle: 'test', fingerprint: fingerprint('240px') },
    { id: 'shell/data/user', oracle: 'test', fingerprint: fingerprint('store:me', 'the name in the sidebar footer') },
    { id: 'shell/mount/every-route', oracle: 'test', fingerprint: fingerprint('every route') },
  ])
  expect(contract.bindings).toEqual({ data: [{ key: 'user', action: 'store:me', notes: 'the name in the sidebar footer', params: [] }], dispatches: [], navigation: [], states: [] })
  expect(contract.requires).toContainEqual({ kind: 'store', id: 'portal', ordering: true })
})

test('the shell knows the actions it binds without waiting for them to be built', async () => {
  const bindings = `| Key | Action | Notes |
|---|---|---|
| \`user\` | store \`me\` | the name in the sidebar footer |
| \`studies\` | [studies::study::list](../../_modules/studies/_domain/study/study.list.action.md) | the sidebar count |

### LAY10: Dispatches

| Key | Action | Trigger | On success | On error |
|---|---|---|---|---|
| \`logout\` | [auth::user::me](../../_modules/auth/_domain/user/user.me.action.md) | clicking Log out | → [portal.studies](../../_faces/portal/_screens/studies.screen.md) | — |`
  const contract = deriveContract(await project({ [shellPath]: shell('faces: [portal]\n', bindings) }), 'layout', 'shell', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toContainEqual({ kind: 'store', id: 'portal', ordering: true })
  expect(contract.requires).toContainEqual({ kind: 'action', id: 'studies.study.list', ordering: false })
  expect(contract.requires).toContainEqual({ kind: 'action', id: 'auth.user.me', ordering: false })
  expect(contract.requires).toContainEqual({ kind: 'screen', id: 'portal.studies', ordering: false })
})

test('a shell that binds data for several faces is refused', async () => {
  const admin = `---\nid: admin\nshell: /admin\n---\n\n# Face: admin\n`
  const contract = deriveContract(await project({ [`${spec}/_faces/admin/admin.face.md`]: admin, [shellPath]: shell('lifecycle: draft\n') }), 'layout', 'shell', false, environment)
  expect(contract.refused?.map((refusal) => refusal.class)).toEqual(['DR-K4'])
})

test('a face names its own shell layout, which mounts and frames its screens', async () => {
  const root = await plannerProjects.create({
    ...baseFiles(),
    [`${spec}/_faces/portal/portal.face.md`]: face('shell_layout: portal-shell\n'),
    [`${spec}/_design-system/layouts/portal-shell.layout.md`]: shell(),
  })
  const layout = deriveContract(root, 'layout', 'portal-shell', false, environment)
  expect(layout.claims?.map((claim) => claim.id)).toContain('portal-shell/mount/every-route')
  const screen = deriveContract(root, 'screen', 'portal.studies', false, environment)
  expect(screen.requires).toContainEqual({ kind: 'layout', id: 'portal-shell', ordering: true })
})
