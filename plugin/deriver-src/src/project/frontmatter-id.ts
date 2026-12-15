import { YAML } from 'bun'

// The frontmatter `id:` as criteria-have-tests.sh reads it, through
// `yq --front-matter=extract`: the opener is a first line of `---` with any trailing
// whitespace (a `\r` included), and the frontmatter runs to the next line that starts
// with `---`, or to the end of the file. MarkdownDocument opens a frontmatter only on
// an exact `---`, so a CRLF file would otherwise lose its id.
export function frontmatterId(source: string): string {
  const lines = source.split('\n')
  if (!/^---[ \t\v\f\r]*$/.test(lines[0] ?? '')) return ''
  const end = lines.findIndex((line, index) => index > 0 && line.startsWith('---'))
  let metadata: unknown
  try {
    metadata = YAML.parse(lines.slice(1, end < 0 ? lines.length : end).join('\n'))
  } catch {
    return ''
  }
  if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) return ''
  const value = (metadata as Record<string, unknown>)['id']
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : ''
}
