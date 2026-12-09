import { afterEach, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { deriveContract } from '@/contracts/derive-contract'
import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const bundlePath = 'spec/kb/01_spec/_bundles/platform.api.bundle.md'
const action = (id: string): string => `---\nid: ${id}\nlifecycle: accepted\n---\n`
const domain = {
  'spec/kb/01_spec/_modules/auth/auth.module.md': '# auth\n',
  'spec/kb/01_spec/_modules/cases/cases.module.md': '# cases\n',
  'spec/kb/01_spec/_modules/auth/_domain/user/user.create.action.md': action('auth::user::create'),
  'spec/kb/01_spec/_modules/auth/_domain/user/user.get.action.md': action('auth::user::get'),
  'spec/kb/01_spec/_modules/authz/_domain/role/role.grant.action.md': action('authz::role::grant'),
  'spec/kb/01_spec/_modules/cases/_domain/case/case.close.action.md': action('cases::case::close'),
  'spec/kb/01_spec/_modules/cases/_domain/case/case.open.action.md': action('cases::case::open'),
}
const auth = '[auth](../_modules/auth/auth.module.md)'
const cases = '[cases](../_modules/cases/cases.module.md)'
const close = '[close a case](../_modules/cases/_domain/case/case.close.action.md)'
const get = '[auth::user::get](../_modules/auth/_domain/user/user.get.action.md)'
const grant = '[authz::role::grant](../_modules/authz/_domain/role/role.grant.action.md)'
const bundle = (frontmatter: string, actions: string): string => `---\nid: platform\n${frontmatter}lifecycle: accepted\n---\n\n# Bundle: platform\n\n## Actions\n\n${actions}`
const fingerprint = (...parts: string[]): string => `sha256:${createHash('sha256').update(parts.join('\u001e')).digest('hex')}`

test('a grouping bundle derives one mount claim over its sorted members and its package', async () => {
  const root = await plannerProjects.create({
    ...domain,
    [bundlePath]: bundle('package: apps/api\nprofiles: [nestjs]\n', `- ${auth} (whole module)\n- ${close}\n- ${get}\n`),
  })
  const contract = deriveContract(root, 'bundle', 'platform', false, environment)
  const members = ['auth.user.create', 'auth.user.get', 'cases.case.close']
  expect(contract).toEqual({
    schema: 'inspire.derived-contract/1',
    unit: { kind: 'bundle', id: 'platform', path: bundlePath, lifecycle: 'accepted', package: 'apps/api' },
    purpose: '',
    members,
    requires: members.map((id) => ({ kind: 'action', id, ordering: true })),
    claims: [{ id: 'platform/mount/every-action', oracle: 'test', fingerprint: fingerprint(members.join(','), 'apps/api') }],
  })
})

test('a member comes from a linked file, never from a link in a code span or a wikilink', async () => {
  const root = await plannerProjects.create({
    ...domain,
    [bundlePath]: bundle('package: apps/api\n', `- ${close}, never \`[cases::case::open](../_modules/cases/_domain/case/case.open.action.md)\`\n- [[auth]] (whole module)\n`),
  })
  expect(deriveContract(root, 'bundle', 'platform', false, environment).refused?.map((entry) => entry.class)).toEqual(['DR-N2'])
  const linked = await plannerProjects.create({ ...domain, [bundlePath]: bundle('package: apps/api\n', `- ${close}, never \`[cases::case::open](../_modules/cases/_domain/case/case.open.action.md)\`\n`) })
  expect(deriveContract(linked, 'bundle', 'platform', false, environment).members).toEqual(['cases.case.close'])
})

test('a Markdown link to a file that does not exist resolves to no member', async () => {
  const root = await plannerProjects.create({ ...domain, [bundlePath]: bundle('package: apps/api\n', '- [auth::user::create](../_modules/auth/_domain/user/user.delete.action.md)\n') })
  const contract = deriveContract(root, 'bundle', 'platform', false, environment)
  expect([...new Set(contract.refused?.map((entry) => entry.class))]).toEqual(['DR-N2'])
})

test('adding a member moves the mount claim and nothing else', async () => {
  const before = await plannerProjects.create({ ...domain, [bundlePath]: bundle('package: apps/api\n', `- ${cases} (whole module)\n`) })
  const after = await plannerProjects.create({ ...domain, [bundlePath]: bundle('package: apps/api\n', `- ${cases} (whole module)\n- ${grant}\n`) })
  const first = deriveContract(before, 'bundle', 'platform', false, environment)
  const second = deriveContract(after, 'bundle', 'platform', false, environment)
  expect(first.claims?.map((claim) => claim.id)).toEqual(['platform/mount/every-action'])
  expect(second.claims?.map((claim) => claim.id)).toEqual(['platform/mount/every-action'])
  expect(second.claims?.[0]?.fingerprint).not.toBe(first.claims?.[0]?.fingerprint)
  expect(second.members).toEqual(['authz.role.grant', 'cases.case.close', 'cases.case.open'])
})

test.each([
  ['', `- ${auth} (whole module)\n`, 'DR-N1'],
  ['package: apps/api\n', '- [ghosts](../_modules/ghosts/ghosts.module.md) (whole module)\n', 'DR-N2'],
  ['package: apps/api\n', '- the whole auth module\n', 'DR-N2'],
  ['package: apps/api\n', 'None yet.\n', 'DR-N2'],
])('refuses a bundle with %p and actions %p as %s', async (frontmatter, actions, refusal) => {
  const root = await plannerProjects.create({ ...domain, [bundlePath]: bundle(frontmatter, actions) })
  const contract = deriveContract(root, 'bundle', 'platform', false, environment)
  expect(contract.claims).toBeUndefined()
  expect([...new Set(contract.refused?.map((entry) => entry.class))]).toEqual([refusal])
})

test.each([
  ['api.bundle.md', 'names the type `api` and no id'],
  ['platform.bundle.md', 'declares no type'],
  ['platform.grpc.bundle.md', 'has the type `grpc`'],
  ['orders.api.bundle.md', 'declares the id `platform`, and its file name gives `orders`'],
])('refuses the bundle file %s as DR-N3', async (name, message) => {
  const path = `spec/kb/01_spec/_bundles/${name}`
  const root = await plannerProjects.create({ ...domain, [path]: bundle('package: apps/api\n', `- ${auth} (whole module)\n`) })
  const refused = deriveContract(root, 'bundle', path, true, environment).refused ?? []
  expect(refused.map((entry) => entry.class)).toEqual(['DR-N3'])
  expect(refused[0]?.message).toContain(message)
})

test('a typed bundle with no id: is still read as the id its file name gives', async () => {
  const path = 'spec/kb/01_spec/_bundles/platform.api.bundle.md'
  const root = await plannerProjects.create({ ...domain, [path]: `---\npackage: apps/api\nlifecycle: accepted\n---\n\n## Actions\n\n- ${auth} (whole module)\n` })
  const contract = deriveContract(root, 'bundle', path, true, environment)
  expect(contract.unit.id).toBe('platform')
  expect(contract.refused?.map((entry) => entry.class)).toEqual(['DR-N3'])
})

const cliPath = 'spec/kb/01_spec/_bundles/superuser.cli.bundle.md'
const cliBundle = (actions: string): string => `---\nid: superuser\npackage: apps/api\nlifecycle: accepted\n---\n\n# Bundle: superuser\n\n## Actions\n\n${actions}`
const invite = '[auth::user::invite](../_modules/auth/_domain/user/user.invite.action.md)'
const reset = '[auth::user::reset](../_modules/auth/_domain/user/user.reset.action.md)'
const cliAction = (id: string, precondition: string): string => `---\nid: ${id}\nlifecycle: accepted\n---\n\n## Inputs\n\n| Name | Type | Required | Description |\n|---|---|---|---|\n| \`email\` | email | yes | Who. |\n| \`locale\` | text | no | The language. |\n\n## Outputs\n\n| Name | Type | Description |\n|---|---|---|\n| \`link\` | url | The link. |\n\n## Preconditions\n\n- \`P1\` — ${precondition} — It holds.\n`
const cliDomain = {
  'spec/kb/01_spec/_modules/auth/auth.module.md': '# auth\n',
  'spec/kb/01_spec/_modules/auth/_domain/user/user.invite.action.md': cliAction('auth::user::invite', 'exists(auth.user)'),
  'spec/kb/01_spec/_modules/auth/_domain/user/user.reset.action.md': cliAction('auth::user::reset', 'exists(auth.user)'),
}

test('a cli bundle derives its mount claim and one command claim per entry, in file order', async () => {
  const root = await plannerProjects.create({ ...cliDomain, [cliPath]: cliBundle(`- ${reset} — \`superuser reset\`\n- ${invite} — superuser invite\n`) })
  const contract = deriveContract(root, 'bundle', 'superuser', false, environment)
  expect(contract.refused).toBeUndefined()
  expect(contract.commands).toEqual([
    { action: 'auth.user.reset', command: 'superuser reset' },
    { action: 'auth.user.invite', command: 'superuser invite' },
  ])
  expect(contract.claims).toEqual([
    { id: 'superuser/mount/every-action', oracle: 'test', fingerprint: fingerprint('auth.user.invite,auth.user.reset', 'apps/api') },
    { id: 'superuser/command/auth.user.reset', oracle: 'test', fingerprint: fingerprint('command', 'superuser reset', 'email,locale', '', 'link') },
    { id: 'superuser/command/auth.user.invite', oracle: 'test', fingerprint: fingerprint('command', 'superuser invite', 'email,locale', '', 'link') },
  ])
})

test('renaming one command moves only its claim', async () => {
  const before = await plannerProjects.create({ ...cliDomain, [cliPath]: cliBundle(`- ${invite} — superuser invite\n- ${reset} — superuser reset\n`) })
  const after = await plannerProjects.create({ ...cliDomain, [cliPath]: cliBundle(`- ${invite} — superuser invite\n- ${reset} — superuser reset-password\n`) })
  const first = deriveContract(before, 'bundle', 'superuser', false, environment).claims ?? []
  const second = deriveContract(after, 'bundle', 'superuser', false, environment).claims ?? []
  const changed = second.filter((claim, index) => claim.fingerprint !== first[index]?.fingerprint).map((claim) => claim.id)
  expect(changed).toEqual(['superuser/command/auth.user.reset'])
})

test('an api bundle derives no command claim', async () => {
  const root = await plannerProjects.create({ ...cliDomain, [bundlePath]: bundle('package: apps/api\n', `- ${invite} — superuser invite\n`) })
  const contract = deriveContract(root, 'bundle', 'platform', false, environment)
  expect(contract.claims?.map((claim) => claim.id)).toEqual(['platform/mount/every-action'])
  expect(contract.commands).toBeUndefined()
})

test.each([
  [`- ${invite} — superuser invite\n- ${reset}\n`, 'DR-N5', 'names no command'],
  ['- [auth](../_modules/auth/auth.module.md) (whole module)\n', 'DR-N6', 'lists a whole module'],
  [`- ${invite} — superuser user\n- ${reset} — superuser  user\n`, 'DR-N7', 'uses the command `superuser user` twice'],
])('refuses the cli bundle entries %p as %s', async (actions, refusal, message) => {
  const root = await plannerProjects.create({ ...cliDomain, [cliPath]: cliBundle(actions) })
  const contract = deriveContract(root, 'bundle', 'superuser', false, environment)
  expect(contract.claims).toBeUndefined()
  expect(contract.refused?.map((entry) => entry.class)).toEqual([refusal])
  expect(contract.refused?.[0]?.message).toContain('superuser')
  expect(contract.refused?.[0]?.message).toContain(message)
})

test('refuses a cli bundle that lists an action with an actor(...) precondition as DR-N8', async () => {
  const root = await plannerProjects.create({
    ...cliDomain,
    'spec/kb/01_spec/_modules/auth/_domain/user/user.reset.action.md': cliAction('auth::user::reset', 'actor(admin)'),
    [cliPath]: cliBundle(`- ${invite} — superuser invite\n- ${reset} — superuser reset\n`),
  })
  const refused = deriveContract(root, 'bundle', 'superuser', false, environment).refused ?? []
  expect(refused.map((entry) => entry.class)).toEqual(['DR-N8'])
  expect(refused[0]?.message).toContain('auth.user.reset')
})
