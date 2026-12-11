import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { YAML } from 'bun'

export function frontmatterError(repoRoot: string, path: string): string {
  const lines = readFileSync(resolve(repoRoot, path), 'utf8').split('\n')
  if (lines[0] !== '---') return ''
  const end = lines.indexOf('---', 1)
  if (end === -1) return 'the frontmatter has no closing ---'
  try {
    YAML.parse(lines.slice(1, end).join('\n'))
    return ''
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}
