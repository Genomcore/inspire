import { afterEach, expect, test } from 'bun:test'

import { resolveLayerProfiles } from '@/planner/resolve-layer-profiles'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const skill = (frontmatter: string): string => `---\n${frontmatter}\n---\n\n## Layering\n`

test('gives each layer the declared stack skills of its layer, of no layer and the languages they name', async () => {
  const root = await plannerProjects.create({
    'inspire_kb/00_bootstrap/stack.md': '---\nprofiles: [react, nestjs, prisma, postgres]\n---\n',
    '.claude/skills/inspire-code-react/SKILL.md': skill('stack: react\nlayer: frontend\nlanguage: typescript'),
    '.claude/skills/inspire-code-angular/SKILL.md': skill('stack: angular\nlayer: frontend\nlanguage: typescript'),
    '.claude/skills/inspire-code-nestjs/SKILL.md': skill('stack: nestjs\nlayer: backend\nlanguage: typescript'),
    '.claude/skills/inspire-code-typescript/SKILL.md': skill('stack: typescript\nlayer: language'),
    '.claude/skills/prisma-usage/SKILL.md': skill('stack: prisma'),
    '.claude/skills/inspire-feature/SKILL.md': skill('name: inspire-feature'),
  })

  expect(resolveLayerProfiles(root, {})).toEqual({
    frontend: ['react', 'typescript', 'prisma'],
    backend: ['nestjs', 'typescript', 'prisma'],
    faces: new Map(),
    bundles: new Map(),
    databaseStacks: new Map(),
  })
})

test('gives no stack without a stack.md', async () => {
  const root = await plannerProjects.create({
    'inspire_kb/00_bootstrap/README.md': '# KB\n',
    '.claude/skills/inspire-code-react/SKILL.md': skill('stack: react\nlayer: frontend'),
  })

  expect(resolveLayerProfiles(root, {})).toEqual({ frontend: [], backend: [], faces: new Map(), bundles: new Map(), databaseStacks: new Map() })
})

test('lets a face and a bundle declare their own profiles, with the languages their skills name', async () => {
  const root = await plannerProjects.create({
    'inspire_kb/00_bootstrap/stack.md': '---\nprofiles: [react, nestjs]\n---\n',
    '.claude/skills/inspire-code-react/SKILL.md': skill('stack: react\nlayer: frontend\nlanguage: typescript'),
    '.claude/skills/inspire-code-angular/SKILL.md': skill('stack: angular\nlayer: frontend\nlanguage: typescript'),
    '.claude/skills/inspire-code-nestjs/SKILL.md': skill('stack: nestjs\nlayer: backend\nlanguage: typescript'),
    '.claude/skills/inspire-code-express/SKILL.md': skill('stack: express\nlayer: backend'),
    '.claude/skills/inspire-code-typescript/SKILL.md': skill('stack: typescript\nlayer: language'),
    'inspire_kb/01_spec/_faces/backoffice/backoffice.face.md': '---\nid: backoffice\nprofiles: [angular]\n---\n',
    'inspire_kb/01_spec/_faces/portal/portal.face.md': '---\nid: portal\n---\n',
    'inspire_kb/01_spec/_bundles/legacy.bundle.md': '---\nid: legacy\nprofiles: [express]\n---\n',
  })

  expect(resolveLayerProfiles(root, {})).toEqual({
    frontend: ['react', 'typescript'],
    backend: ['nestjs', 'typescript'],
    faces: new Map([['backoffice', ['angular', 'typescript']]]),
    bundles: new Map([['legacy', ['express']]]),
    databaseStacks: new Map(),
  })
})
