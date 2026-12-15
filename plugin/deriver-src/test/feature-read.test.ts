import { afterEach, expect, test } from 'bun:test'
import { resolve } from 'node:path'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const entry = resolve(import.meta.dir, '../src/deriver.ts')

const run = (root: string, ...args: string[]): { exitCode: number, output: unknown, error: string } => {
  const result = Bun.spawnSync([process.execPath, entry, 'project', 'feature', ...args], { cwd: root, env: { PATH: process.env.PATH } })
  const text = result.stdout.toString()
  return { exitCode: result.exitCode, output: text === '' ? undefined : JSON.parse(text), error: result.stderr.toString() }
}

const signIn = [
  '---',
  'faces: [portal]',
  '---',
  '',
  '# ACC-01: Sign in',
  '',
  '> Source: [accounts](../accounts.module.md)',
  '',
  'A member signs in with a password.',
  '',
  '**State:** 🔵 In progress',
  '**Priority:** Core',
  '',
  '## UC1: Actor',
  'Member',
  '',
  '## UC7: Acceptance criteria',
  '<!-- ids are stable: never renumber -->',
  '- [ ] AC-1: A member with a valid password is signed in.',
  '  It lands on the home screen.',
  '- [x] AC-2: A wrong password shows an error, see [errors](../errors.feature.md).',
  '- [ ] AC-4: Five failures lock the account.',
  '',
].join('\n')

test('T6/AC-1 one call on a feature file gives its id, title, priority, state and criteria keyed AC-n, in file order', async () => {
  const path = 'inspire_kb/01_spec/_modules/accounts/_features/ACC-01.feature.md'
  const root = await plannerProjects.create({ [path]: signIn })
  const result = run(root, path)
  expect(result.exitCode).toBe(0)
  expect(result.output).toEqual([{
    id: 'ACC-01',
    title: 'Sign in',
    path,
    priority: 'Core',
    state: '🔵 In progress',
    criteria: [
      { id: 'ACC-01/AC-1', key: 'AC-1', text: 'A member with a valid password is signed in.' },
      { id: 'ACC-01/AC-2', key: 'AC-2', text: 'A wrong password shows an error, see [errors](../errors.feature.md).' },
      { id: 'ACC-01/AC-4', key: 'AC-4', text: 'Five failures lock the account.' },
    ],
    untraceable: [],
  }])
})

test('T6/AC-1 two files in one call give two readings, in argument order', async () => {
  const later = '# ACC-02: Sign out\n\n**State:** 🟡 Planned\n**Priority:** Important\n\n## UC7: Acceptance criteria\n- [ ] AC-1: The session ends.\n'
  const root = await plannerProjects.create({ 'a/ACC-01.feature.md': signIn, 'b/ACC-02.feature.md': later })
  const readings = run(root, 'b/ACC-02.feature.md', 'a/ACC-01.feature.md').output as { id: string, path: string, priority: string, state: string }[]
  expect(readings.map((reading) => [reading.id, reading.path, reading.priority, reading.state])).toEqual([
    ['ACC-02', 'b/ACC-02.feature.md', 'Important', '🟡 Planned'],
    ['ACC-01', 'a/ACC-01.feature.md', 'Core', '🔵 In progress'],
  ])
})

test('T6/AC-1 a feature with no priority, no state and no criteria gives null and an empty list', async () => {
  const root = await plannerProjects.create({ 'ACC-03.feature.md': '# ACC-03: Profile\n\n**Priority:**\n\n## UC1: Actor\nMember\n' })
  expect(run(root, 'ACC-03.feature.md').output).toEqual([{ id: 'ACC-03', title: 'Profile', path: 'ACC-03.feature.md', priority: null, state: null, criteria: [], untraceable: [] }])
})

test('T6/AC-1 a frontmatter id names the feature and its criteria, and a title without the id prefix stays whole', async () => {
  const root = await plannerProjects.create({ 'sign-in.feature.md': '---\nid: ACC-09\n---\n# Sign in with a key\n\n## UC7: Acceptance criteria\n- [ ] AC-1: A key signs in.\n' })
  const [reading] = run(root, 'sign-in.feature.md').output as { id: string, title: string, criteria: { id: string }[] }[]
  expect(reading?.id).toBe('ACC-09')
  expect(reading?.title).toBe('Sign in with a key')
  expect(reading?.criteria.map((criterion) => criterion.id)).toEqual(['ACC-09/AC-1'])
})

test('T6/AC-1 no file is a usage error, a missing file exits 3 naming it, and a file that is no feature is a usage error', async () => {
  const root = await plannerProjects.create({ 'ACC-01.feature.md': signIn, 'notes.md': '# Notes\n' })
  expect(run(root).exitCode).toBe(2)
  const missing = run(root, 'ACC-01.feature.md', 'gone.feature.md')
  expect(missing.exitCode).toBe(3)
  expect(missing.output).toBeUndefined()
  expect(missing.error).toContain('gone.feature.md')
  expect(run(root, 'notes.md').exitCode).toBe(2)
})

const criteriaOf = (root: string, path: string): { ids: string[], untraceable: number[] } => {
  const [reading] = run(root, path).output as { criteria: { id: string }[], untraceable: number[] }[]
  return { ids: reading?.criteria.map((criterion) => criterion.id) ?? [], untraceable: reading?.untraceable ?? [] }
}

test('T6/AC-2 a gap stays a gap and an unkeyed line takes no id, listed by the number criteria-have-tests gives it', async () => {
  const body = '# ACC-20: Gaps\n\n## UC7: Acceptance criteria\n- [ ] AC-1: First.\n- [ ] No id.\n- [x] AC-3 No colon.\n- [ ] AC-4:text\n-   [X]   AC-7:   Spaced.\n  - [ ] AC-8: Indented.\n'
  const root = await plannerProjects.create({ 'ACC-20.feature.md': body })
  expect(criteriaOf(root, 'ACC-20.feature.md')).toEqual({ ids: ['ACC-20/AC-1', 'ACC-20/AC-3', 'ACC-20/AC-7'], untraceable: [2, 4] })
})

test('T6/AC-2 a translated UC7 heading, the bare id and the legacy Acceptance criteria heading all read, and a frontmatter id qualifies the ids', async () => {
  const root = await plannerProjects.create({
    'ACC-21.feature.md': '# ACC-21: Traducida\n\n## UC7: Criterios de aceptación\n- [ ] AC-1: Una.\n',
    'ACC-22.feature.md': '# ACC-22: Legacy\n\n## Acceptance criteria\n- [ ] AC-2: Bare.\n',
    'ACC-23.feature.md': '# ACC-23: Id only\n\n## UC7\n- [ ] AC-5: Id.\n',
    'renamed.feature.md': '---\nid: ACC-24\n---\n# Renamed\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Named by the frontmatter.\n',
  })
  expect(criteriaOf(root, 'ACC-21.feature.md').ids).toEqual(['ACC-21/AC-1'])
  expect(criteriaOf(root, 'ACC-22.feature.md').ids).toEqual(['ACC-22/AC-2'])
  expect(criteriaOf(root, 'ACC-23.feature.md').ids).toEqual(['ACC-23/AC-5'])
  expect(criteriaOf(root, 'renamed.feature.md').ids).toEqual(['ACC-24/AC-1'])
})

test('T6/AC-2 a criterion line in a multi-line comment or a fenced block counts, and a heading in a comment ends the section, as the rule reads them', async () => {
  const commented = '# ACC-25: Comments\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Visible.\n<!--\n- [ ] AC-2: Commented out.\n-->\n<!-- - [ ] AC-3: One line. -->\n```\n## Fenced\n- [ ] AC-4: Fenced.\n```\n- [ ] AC-5: After.\n'
  const ended = '# ACC-26: A heading in a comment\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Before.\n<!--\n## Notes\n-->\n- [ ] AC-2: After.\n'
  const root = await plannerProjects.create({ 'ACC-25.feature.md': commented, 'ACC-26.feature.md': ended })
  expect(criteriaOf(root, 'ACC-25.feature.md').ids).toEqual(['ACC-25/AC-1', 'ACC-25/AC-2', 'ACC-25/AC-4', 'ACC-25/AC-5'])
  expect(criteriaOf(root, 'ACC-26.feature.md').ids).toEqual(['ACC-26/AC-1'])
})

test('T6/AC-2 a file with Windows line ends reads the same ids, through a fenced block', async () => {
  const body = '# ACC-27: CRLF\r\n\r\n## UC7: Acceptance criteria\r\n- [ ] AC-1: Carriage return.\r\n- [x] AC-2\r\n```markdown\r\n## Fenced\r\n```\r\n- [ ] AC-3: After the fence.\r\n'
  const root = await plannerProjects.create({ 'ACC-27.feature.md': body })
  const [reading] = run(root, 'ACC-27.feature.md').output as { criteria: { id: string, text: string }[] }[]
  expect(reading?.criteria).toEqual([
    { id: 'ACC-27/AC-1', key: 'AC-1', text: 'Carriage return.' },
    { id: 'ACC-27/AC-2', key: 'AC-2', text: '' },
    { id: 'ACC-27/AC-3', key: 'AC-3', text: 'After the fence.' },
  ] as never)
})

test('T6/AC-2 a frontmatter id with Windows line ends or spaced delimiters names the feature, as criteria-have-tests reads it', async () => {
  const root = await plannerProjects.create({
    'crlf-fm.feature.md': '---\r\nid: ZZZ-01\r\n---\r\n# ZZZ-01: Windows frontmatter\r\n\r\n## UC7: Acceptance criteria\r\n- [ ] AC-1: Named by a CRLF frontmatter.\r\n',
    'spaced.feature.md': '---  \nid: ZZZ-03\n--- \n# ZZZ-03: Spaced delimiters\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Spaced.\n',
  })
  const [crlf, spaced] = run(root, 'crlf-fm.feature.md', 'spaced.feature.md').output as { id: string, title: string, criteria: { id: string }[] }[]
  expect([crlf?.id, crlf?.title, crlf?.criteria.map((criterion) => criterion.id)]).toEqual(['ZZZ-01', 'Windows frontmatter', ['ZZZ-01/AC-1']] as never)
  expect([spaced?.id, spaced?.criteria.map((criterion) => criterion.id)]).toEqual(['ZZZ-03', ['ZZZ-03/AC-1']] as never)
})
