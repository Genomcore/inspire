import { inspireLock } from './inspire-lock'

const accepted = '---\nlifecycle: accepted\n---\n'

export const sampleProjectFiles = (cycle = false): Record<string, string> => {
  const contracts: Record<string, object> = {
    'inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md': {
      unit: { id: 'auth.user', module: 'auth', population: 'internal' },
      claims: [{}, {}],
      requires: [
        { kind: 'entity', id: 'auth.user', ordering: true },
        { kind: 'action', id: 'auth.user.list', ordering: cycle },
      ],
    },
    'inspire_kb/01_spec/_modules/auth/_domain/user/user.list.action.md': {
      unit: { id: 'auth.user.list', module: 'auth' },
      claims: [{}],
      requires: [{ kind: 'entity', id: 'auth.user', ordering: true }],
    },
    'inspire_kb/01_spec/_faces/users/_screens/list.screen.md': {
      unit: { id: 'users.list', module: 'users' },
      requires: [
        { kind: 'action', id: 'auth.user.list', ordering: true },
        { kind: 'component', id: 'paginator', ordering: true },
        { kind: 'pattern', id: 'list', ordering: true },
        { kind: 'screen', id: 'users.detail', ordering: true },
      ],
    },
    'inspire_kb/01_spec/_faces/users/_screens/detail.screen.md': {
      unit: { id: 'users.detail', module: 'users' },
      requires: [
        { kind: 'entity', id: 'auth.user', ordering: true },
        { kind: 'screen', id: 'users.list', ordering: true },
      ],
    },
    'inspire_kb/01_spec/_design-system/components/paginator.component.md': { unit: { id: 'paginator' }, requires: [] },
  }
  return {
    ...inspireLock(),
    'inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md': accepted,
    'inspire_kb/01_spec/_modules/auth/_domain/user/user.list.action.md': accepted,
    'inspire_kb/01_spec/_modules/auth/_domain/org/org.entity.md': '---\nlifecycle: draft\n---\n',
    'inspire_kb/01_spec/_faces/users/_screens/list.screen.md': '---\nid: users.list\nlifecycle: "accepted"\n---\n',
    'inspire_kb/01_spec/_faces/users/_screens/detail.screen.md': accepted,
    'inspire_kb/01_spec/_design-system/components/paginator.component.md': '# Paginator\n\n**State:** to-extract\n',
    'inspire_kb/01_spec/_design-system/patterns/list.pattern.md': '# List\n\n**State:** implemented\n',
    ...Object.fromEntries(Object.entries(contracts).map(([path, contract]) =>
      [`contracts/${path.replaceAll('/', '_')}`, JSON.stringify(contract)])),
  }
}
