import { afterEach, expect, test } from 'bun:test'
import { deriveContract } from '@/contracts/derive-contract'
import type { UnitKind } from '@/types/unit-kind'
import { plannerProjects } from './create-planner-project'
import { fixtureCaseFiles } from './fixture-case-files'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const skillPath = '.claude/skills/inspire-code-nestjs/SKILL.md'
const createPath = 'spec/kb/01_spec/_modules/auth/_domain/user/user.create.action.md'
const actions = ['auth.user.create', 'auth.user.get']

const tabledBindings = [
  '## Bindings',
  'Routes come from the action id.',
  '',
  '### Routes',
  '| verb | method + path |',
  '|---|---|',
  '| `create` | `POST /{module}/{entities}` |',
  '| `* with id` | `POST /{module}/{entities}/{id}/{verb}` |',
  '| `*` | `POST /{module}/{entities}/{verb}` |',
  '',
  '### Plurals',
  '| entity | segment |',
  '|---|---|',
  '| `*` | `{entity}s` |',
  '| `user` | `users` |',
  '| `person` | `people` |',
  '',
  '### Guard',
  '| precondition | guard |',
  '|---|---|',
  '| `actor({role})` | `@Roles(\'{role}\')` |',
  '| `public` | none |',
  '',
].join('\n')

const bindingFingerprints = async (edit: (files: Record<string, string>) => void): Promise<Map<string, string>> => {
  const files = fixtureCaseFiles('binding-public-action')
  edit(files)
  const root = await plannerProjects.create(files)
  const fingerprints = new Map<string, string>()
  for (const id of actions) {
    for (const claim of deriveContract(root, 'action', id, false, environment).claims ?? []) {
      if (claim.id.includes('/binding/')) fingerprints.set(claim.id, claim.fingerprint)
    }
  }
  return fingerprints
}

const editSkill = (change: (skill: string) => string) => (files: Record<string, string>): void => {
  files[skillPath] = change(files[skillPath] ?? '')
}

const withTabledBindings = (skill: string): string => skill.replace(/## Bindings[\s\S]*?(?=## Persistence)/, tabledBindings)

const moved = (before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>): string[] =>
  [...before].filter(([id, fingerprint]) => after.get(id) !== fingerprint).map(([id]) => id).sort()

test('rewording the prose of ## Bindings and its links moves no binding fingerprint', async () => {
  const before = await bindingFingerprints(() => undefined)
  const after = await bindingFingerprints(editSkill((skill) => skill
    .replace('An action\'s binding is **derived from its id**.', 'Every action\'s binding follows from its id, see [stack-skills.md](../_references/stack-skills.md).')
    .replace('No `actor(…)` precondition → a public route.', 'An action with no `actor(…)` precondition gets a public route.')))
  expect(before.size).toBe(6)
  expect(moved(before, after)).toEqual([])
})

test('editing one verb row moves only the binding claims of the actions with that verb', async () => {
  const before = await bindingFingerprints(() => undefined)
  const after = await bindingFingerprints(editSkill((skill) => skill.replace('`GET /{module}/{entities}/{id}`', '`GET /{module}/{entities}/{id}/detail`')))
  expect(moved(before, after)).toEqual(['auth.user.get/binding/dispatch', 'auth.user.get/binding/guard', 'auth.user.get/binding/route'])
})

test('changing an action\'s actor role moves only its guard claim', async () => {
  const before = await bindingFingerprints(() => undefined)
  const after = await bindingFingerprints((files) => {
    files[createPath] = (files[createPath] ?? '').replace('actor(admin)', 'actor(owner)')
  })
  expect(moved(before, after)).toEqual(['auth.user.create/binding/guard'])
})

test('with ### Routes, ### Plurals and ### Guard each claim hashes only the rows its action selects', async () => {
  const tabled = editSkill(withTabledBindings)
  const before = await bindingFingerprints(tabled)
  const otherEntity = await bindingFingerprints(editSkill((skill) => withTabledBindings(skill).replace('`people`', '`persons`')))
  const anyVerbWithId = await bindingFingerprints(editSkill((skill) => withTabledBindings(skill).replace('`POST /{module}/{entities}/{id}/{verb}`', '`PUT /{module}/{entities}/{id}/{verb}`')))
  const actorGuard = await bindingFingerprints(editSkill((skill) => withTabledBindings(skill).replace('`@Roles(\'{role}\')`', '`@RequireRole(\'{role}\')`')))
  const ownPlural = await bindingFingerprints(editSkill((skill) => withTabledBindings(skill).replace('| `user` | `users` |', '| `user` | `members` |')))
  expect(moved(before, otherEntity)).toEqual([])
  expect(moved(before, anyVerbWithId)).toEqual(['auth.user.get/binding/dispatch', 'auth.user.get/binding/guard', 'auth.user.get/binding/route'])
  expect(moved(before, actorGuard)).toEqual(['auth.user.create/binding/guard'])
  expect(moved(before, ownPlural)).toEqual([...before.keys()].sort())
})

const getPath = 'spec/kb/01_spec/_modules/auth/_domain/user/user.get.action.md'
const resolvePath = 'spec/kb/01_spec/_modules/auth/_domain/user/user.resolve.action.md'

const withOwnerLine = (line: string) => (skill: string): string => skill.replace('## Persistence', `${line}\n\n## Persistence`)

const withOwner = (line: string) => (files: Record<string, string>): void => {
  files[resolvePath] = (files[getPath] ?? '').replace('id: auth::user::get', 'id: auth::user::resolve').replace('action: get', 'action: resolve')
  files[skillPath] = withOwnerLine(line)(files[skillPath] ?? '')
}

const deriveUnits = async (edit: (files: Record<string, string>) => void, targets: readonly [UnitKind, string][]) => {
  const files = fixtureCaseFiles('binding-public-action')
  edit(files)
  const root = await plannerProjects.create(files)
  return new Map(targets.map(([kind, id]) => [id, deriveContract(root, kind, id, false, environment)]))
}

const actionTargets: [UnitKind, string][] = actions.map((id) => ['action', id])

const requiresResolve = (contract: { requires?: { id: string }[] | undefined } | undefined): boolean =>
  contract?.requires?.some((requirement) => requirement.id === 'auth.user.resolve') === true

test('**Guard owner:** gives every guarded action one ordering edge to the owner, and a public action none', async () => {
  const contracts = await deriveUnits(withOwner('**Guard owner:** `auth::user::resolve` resolves the caller and their roles'), actionTargets)
  const create = contracts.get('auth.user.create')
  const get = contracts.get('auth.user.get')
  expect(create?.refused ?? []).toEqual([])
  expect(create?.requires).toContainEqual({ kind: 'action', id: 'auth.user.resolve', ordering: true })
  expect(create?.['guard_owner']).toBe('auth.user.resolve')
  expect(requiresResolve(get)).toBe(false)
  expect(get?.['guard_owner']).toBeUndefined()
})

test('the owner action learns it builds the guard, and a unit of another kind never does', async () => {
  const actionOwner = await deriveUnits(withOwner('**Guard owner:** auth::user::resolve'), [['action', 'auth.user.resolve']])
  const entityOwner = await deriveUnits(withOwner('**Guard owner:** `auth.org`'), [['entity', 'auth.org']])
  expect(actionOwner.get('auth.user.resolve')?.['guard_owner']).toBe('auth.user.resolve')
  expect(actionOwner.get('auth.user.resolve')?.['private']).toBe(true)
  expect(entityOwner.get('auth.org')?.['guard_owner']).toBeUndefined()
})

test('**Guard owner:** moves no binding fingerprint, with or without ### Routes, ### Plurals and ### Guard', async () => {
  const owner = (skill: string): string => withOwnerLine('**Guard owner:** `auth.user.get`')(skill)
  const untabled = await bindingFingerprints(() => undefined)
  const untabledWithOwner = await bindingFingerprints(editSkill(owner))
  const tabled = await bindingFingerprints(editSkill(withTabledBindings))
  const tabledWithOwner = await bindingFingerprints(editSkill((skill) => owner(withTabledBindings(skill))))
  expect(moved(untabled, untabledWithOwner)).toEqual([])
  expect(moved(tabled, tabledWithOwner)).toEqual([])
})

test('a project with no **Guard owner:** line, or one only in a fenced example or outside ## Bindings, gets no edge and no owner', async () => {
  const fenced = withOwner('```markdown\n**Guard owner:** `auth.user.resolve`\n```')
  const fencedAfterTilde = withOwner('```markdown\n~~~\n**Guard owner:** `auth.user.resolve`\n```')
  const outside = (files: Record<string, string>): void => {
    withOwner('')(files)
    files[skillPath] = `${files[skillPath] ?? ''}\n## Notes\n\n**Guard owner:** \`auth.user.resolve\`\n`
  }
  for (const edit of [withOwner(''), fenced, fencedAfterTilde, outside]) {
    const contracts = await deriveUnits(edit, actionTargets)
    for (const contract of contracts.values()) {
      expect(contract.refused ?? []).toEqual([])
      expect(requiresResolve(contract)).toBe(false)
      expect(contract['guard_owner']).toBeUndefined()
    }
  }
})

test('an unknown owner, an owner that is not an action, a guarded owner or two **Guard owner:** lines refuse every guarded action with DR-B2', async () => {
  const lines = [
    '**Guard owner:** `auth.missing`',
    '**Guard owner:** `auth.org`',
    '**Guard owner:** `auth.user.create`',
    '**Guard owner:** `auth.user.resolve`\n\n**Guard owner:** `auth.user.get`',
    '**Guard owner:**',
    '**Guard owner:** ``',
  ]
  for (const line of lines) {
    const contracts = await deriveUnits(withOwner(line), actionTargets)
    expect(contracts.get('auth.user.create')?.refused?.map((refusal) => refusal.class)).toEqual(['DR-B2'])
    expect(contracts.get('auth.user.get')?.refused ?? []).toEqual([])
  }
})

const orgPath = 'spec/kb/01_spec/_modules/auth/_domain/org/org.entity.md'
const membershipPath = 'spec/kb/01_spec/_modules/auth/_domain/membership/membership.entity.md'

const withMembershipOwner = (files: Record<string, string>): void => {
  withOwner('**Guard owner:** `auth.user.resolve`')(files)
  files[membershipPath] = (files[orgPath] ?? '').replace('id: auth.org', 'id: auth.membership').replace('entity: org', 'entity: membership')
  files[resolvePath] = (files[resolvePath] ?? '').replace('## Preconditions', [
    '### [auth::membership](../membership/membership.entity.md)',
    '**As input:** key · **Effect:** read',
    '',
    '| Field | Touch | Type | Mapping | Notes |',
    '|-------|-------|------|---------|-------|',
    '| `id`  | read  | uuid | —       |       |',
    '',
    '## Preconditions',
  ].join('\n'))
}

const withOwnerCycle = (files: Record<string, string>): void => {
  withOwner('**Guard owner:** `auth.user.resolve`')(files)
  files[resolvePath] = (files[resolvePath] ?? '').replace('requires: []', 'requires:\n  - "[auth::user::get](user.get.action.md)"')
  files[getPath] = (files[getPath] ?? '').replace('requires: []', 'requires:\n  - "[auth::user::create](user.create.action.md)"')
}
