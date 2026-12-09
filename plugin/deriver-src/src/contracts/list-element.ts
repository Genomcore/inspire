export function listElement(name: string): string | undefined {
  if (!name.startsWith('list<') || !name.endsWith('>')) return undefined
  return name.slice('list<'.length, -1).trim()
}
