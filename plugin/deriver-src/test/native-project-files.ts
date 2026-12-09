import { inspireLock } from './inspire-lock'

export function nativeProjectFiles(cycle = false): Record<string, string> {
  return {
    ...inspireLock(),
    'inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md': entity('user', 'org'),
    'inspire_kb/01_spec/_modules/auth/_domain/org/org.entity.md': entity('org', cycle ? 'user' : undefined),
    'inspire_kb/01_spec/_design-system/components/button.component.md': '# Button\n\n**State:** to-extract\n**Purpose:** Submit a form.\n\n## API / Slots\n\n| Prop | Carries |\n|---|---|\n| label | The button label. |\n',
  }
}

function entity(name: string, reference?: string): string {
  const lines = ['---', `id: auth.${name}`, 'module: auth', `entity: ${name}`, 'lifecycle: accepted', '---', '', `# ${name}`, '', '## Purpose', '', `Store a ${name}.`, '', '## Rationale', '', 'Own its fields.', '', '## Invariants', '', 'None beyond Fields constraints.', '', '## Fields', '', '| Field | Type | Notes |', '|---|---|---|', '| id | uuid | Identifier. |']
  if (reference) lines.push(`| ${reference}_id | uuid | Related record. |`)
  lines.push('', '### id', '', 'Constraints: `nonnull, unique, immutable`')
  if (reference) lines.push('', `### ${reference}_id`, '', `Constraints: \`nonnull, references(auth.${reference})\``)
  lines.push('', '## Touched by', '')
  return lines.join('\n')
}
