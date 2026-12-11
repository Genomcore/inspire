import { afterEach, expect, test } from 'bun:test'
import { findFrontier } from '@/planner/find-frontier'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const accepted = '---\nlifecycle: accepted\n---\n'

test('collects every accepted unit by its typed extension, wherever it sits, sorted by path', async () => {
  const root = await plannerProjects.create({
    'spec/_modules/auth/_domain/user/user.entity.md': accepted,
    'spec/_modules/auth/_domain/user/user.list.action.md': "---\nid: auth::user::list\nlifecycle: 'accepted'  # emanate\n---\n",
    'spec/_modules/auth/_domain/user/user.get.action.md': '---\nlifecycle: draft\n---\n',
    'spec/_modules/auth/_domain/user/user.md': accepted,
    'spec/_modules/auth/auth.module.md': accepted,
    'spec/_modules/auth/_features/login.feature.md': accepted,
    'spec/_modules/auth/_domain/org/org.entity.md': '# No frontmatter\n\nlifecycle: accepted\n',
    'spec/_modules/auth/_domain/org/org.entity.txt': accepted,
    'spec/_faces/portal/_screens/user-list.screen.md': accepted,
    'spec/_faces/portal/_screens/draft.screen.md': '---\nlifecycle: draft\n---\n',
    'spec/_faces/portal/_index.md': accepted,
    'spec/_faces/portal/portal.face.md': accepted,
    'spec/_faces/portal/README.md': accepted,
    'spec/elsewhere/deep/nested/user-detail.screen.md': accepted,
    'spec/_design-system/design-system.md': accepted,
    'spec/_design-system/components/paginator.component.md': '# Paginator\n\n**State:** to-extract\n',
    'spec/_design-system/components/button.component.md': '# Button\n\n**State:** implemented\n',
    'spec/_design-system/components/component.template.md': '**State:** to-extract\n',
    'spec/_design-system/patterns/list.pattern.md': '**State:**   to-extract  \n',
    'spec/_design-system/patterns/nested/table.pattern.md': '**State:** to-extract\n',
    'spec/_design-system/patterns/old.md': '**State:** to-extract\n',
    'kb/notes/outside.screen.md': accepted,
  })
  expect(findFrontier(root, 'spec')).toEqual([
    { kind: 'component', path: 'spec/_design-system/components/paginator.component.md' },
    { kind: 'pattern', path: 'spec/_design-system/patterns/list.pattern.md' },
    { kind: 'pattern', path: 'spec/_design-system/patterns/nested/table.pattern.md' },
    { kind: 'screen', path: 'spec/_faces/portal/_screens/user-list.screen.md' },
    { kind: 'entity', path: 'spec/_modules/auth/_domain/user/user.entity.md' },
    { kind: 'action', path: 'spec/_modules/auth/_domain/user/user.list.action.md' },
    { kind: 'screen', path: 'spec/elsewhere/deep/nested/user-detail.screen.md' },
  ])
})

test('never takes a template for a unit', async () => {
  const root = await plannerProjects.create({
    'spec/entity.template.md': accepted,
    'spec/screen.template.md': accepted,
    'spec/_design-system/layouts/layout.template.md': '**State:** to-extract\n',
  })
  expect(findFrontier(root, 'spec', false)).toEqual([])
})

test('reads a layout entry as a layout unit, never as a screen', async () => {
  const root = await plannerProjects.create({
    'kb/01_spec/_faces/portal/_screens/list.screen.md': accepted,
    'kb/01_spec/_design-system/layouts/shell.layout.md': `${accepted}# Layout: shell\n\n**State:** to-extract\n`,
    'kb/01_spec/_design-system/layouts/collection.layout.md': '# Layout: collection\n\n**State:** implemented\n',
  })
  expect(findFrontier(root, 'kb/01_spec', false)).toEqual([
    { kind: 'layout', path: 'kb/01_spec/_design-system/layouts/collection.layout.md' },
    { kind: 'layout', path: 'kb/01_spec/_design-system/layouts/shell.layout.md' },
    { kind: 'screen', path: 'kb/01_spec/_faces/portal/_screens/list.screen.md' },
  ])
  expect(findFrontier(root, 'kb/01_spec')).toEqual([
    { kind: 'layout', path: 'kb/01_spec/_design-system/layouts/shell.layout.md' },
    { kind: 'screen', path: 'kb/01_spec/_faces/portal/_screens/list.screen.md' },
  ])
})
