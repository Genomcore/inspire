import { afterEach, expect, test } from 'bun:test'
import { deriveContract } from '@/contracts/derive-contract'
import { plannerProjects } from './create-planner-project'
import { inspireLock } from './inspire-lock'

afterEach(plannerProjects.removeAll)

const environment = { PATH: process.env.PATH, SDD_KB_ROOT: 'inspire_kb', SDD_SPEC_ROOT: 'inspire_kb/01_spec' }
const designSystem = 'inspire_kb/01_spec/_design-system'

const component = (name: string): string => [
  `# Component: ${name}`,
  '',
  `**Purpose:** the ${name}`,
  '**State:** to-extract',
  '',
  '## API / Slots',
  '',
  '| Prop | Carries |',
  '|---|---|',
  `| \`${name}Value\` | the value of the ${name} |`,
  '',
].join('\n')

const layout = (name: string, components?: string[]): string => [
  `# Layout: ${name}`,
  '',
  `**Purpose:** the ${name} frame`,
  '**State:** to-extract',
  '**Pattern:** —',
  ...components === undefined ? [] : [`**Components:** ${components.map((id) => `[${id}](../components/${id}.component.md)`).join(', ')}`],
  '',
  '## Geometry',
  '',
  '| Element | Property | Value | Source |',
  '|---|---|---|---|',
  '| `sidebar` | width | 240px | design |',
  '',
].join('\n')

const derive = async (name: string, components: string[] | undefined, catalog: string[]) => {
  const files: Record<string, string> = { ...inspireLock(), [`${designSystem}/layouts/${name}.layout.md`]: layout(name, components) }
  for (const id of catalog) files[`${designSystem}/components/${id}.component.md`] = component(id)
  return deriveContract(await plannerProjects.create(files), 'layout', name, false, environment)
}

test('a shell layout requires each component of its Components line, in order', async () => {
  const contract = await derive('shell', ['avatar', 'confirm-dialog'], ['avatar', 'confirm-dialog'])
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toEqual([
    { kind: 'component', id: 'avatar', ordering: true },
    { kind: 'component', id: 'confirm-dialog', ordering: true },
  ])
})

test('a layout without the line derives as before, and the line moves no claim', async () => {
  const bare = await derive('shell', undefined, ['avatar', 'confirm-dialog'])
  const linked = await derive('shell', ['avatar', 'confirm-dialog'], ['avatar', 'confirm-dialog'])
  expect(bare.requires).toEqual([])
  expect(linked.claims).toEqual(bare.claims ?? [])
  expect(linked.geometry).toEqual(bare.geometry)
})

test('a link to no component entry is neither refused nor an edge, as on a pattern', async () => {
  const contract = await derive('collection', ['gone'], [])
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toEqual([])
})
