import { afterEach, expect, test } from 'bun:test'
import { deriveContract } from '@/contracts/derive-contract'
import type { Unit } from '@/interfaces/unit'
import { plannerProjects } from './create-planner-project'
import { inspireLock } from './inspire-lock'

afterEach(plannerProjects.removeAll)

const environment = { PATH: process.env.PATH, SDD_KB_ROOT: 'inspire_kb', SDD_SPEC_ROOT: 'inspire_kb/01_spec' }
const dir = 'inspire_kb/01_spec/_design-system/components'
const link = (name: string): string => `[${name}](${name}.component.md)`

const component = (name: string, headers: { components?: string[], deferred?: string[], state?: string } = {}): string => [
  `# Component: ${name}`,
  '',
  `**Purpose:** the ${name}`,
  `**State:** ${headers.state ?? 'to-extract'}`,
  ...headers.components === undefined ? [] : [`**Components:** ${headers.components.map(link).join(', ')}`],
  ...headers.deferred === undefined ? [] : [`**Deferred components:** ${headers.deferred.map(link).join(', ')}`],
  '',
  '## API / Slots',
  '',
  '| Prop | Carries |',
  '|---|---|',
  `| \`${name}Value\` | the value of the ${name} |`,
  '',
].join('\n')

const project = (entries: Record<string, ReturnType<typeof component>>, extra: Record<string, string> = {}) => plannerProjects.create({
  ...inspireLock(),
  ...Object.fromEntries(Object.entries(entries).map(([name, body]) => [`${dir}/${name}.component.md`, body])),
  ...extra,
})

const derive = async (entries: Record<string, string>, name: string) => deriveContract(await project(entries), 'component', name, false, environment)

test('requires each component of the Components line in order and each of the Deferred line without ordering', async () => {
  const contract = await derive({
    button: component('button'),
    'text-field': component('text-field'),
    'item-form': component('item-form', { components: ['text-field'], deferred: ['button'] }),
  }, 'item-form')
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toEqual([
    { kind: 'component', id: 'button', ordering: false },
    { kind: 'component', id: 'text-field', ordering: true },
  ])
})

test('a component on both lines is an ordering requirement', async () => {
  const contract = await derive({ button: component('button'), form: component('form', { components: ['button'], deferred: ['button'] }) }, 'form')
  expect(contract.requires).toEqual([{ kind: 'component', id: 'button', ordering: true }])
})

test('a component that lists itself gets no edge to itself', async () => {
  const contract = await derive({ form: component('form', { components: ['form'], deferred: ['form'] }) }, 'form')
  expect(contract.requires).toEqual([])
})

test('a component with neither line derives as before, and the lines move no claim', async () => {
  const bare = await derive({ button: component('button'), form: component('form') }, 'form')
  const linked = await derive({ button: component('button'), form: component('form', { components: ['button'], deferred: ['button'] }) }, 'form')
  expect(bare.requires).toEqual([])
  expect(bare.claims?.length).toBe(1)
  expect(linked.claims).toEqual(bare.claims ?? [])
  expect(linked.props).toEqual(bare.props)
  expect(linked.refused).toBeUndefined()
})

test('a link to no component entry is neither refused nor an edge, as on a pattern', async () => {
  const contract = await derive({ form: component('form', { components: ['gone'], deferred: ['gone'] }) }, 'form')
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toEqual([])
})

const requiring = (requires: Unit['requires']): Unit => ({
  kind: 'component', id: 'comment-thread', path: 'x', module: null, face: null, population: null, datastore: null, profiles: [], claims: 0, requires,
})
