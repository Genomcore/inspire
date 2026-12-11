export function joinLinkPath(directory: string, path: string): string {
  const fromRoot = path.startsWith('/')
  const absolute = fromRoot || directory.startsWith('/')
  const written = fromRoot ? path : `${directory}/${path}`
  const kept: string[] = []
  for (const segment of written.split('/')) {
    if (segment === '' || segment === '.') continue
    const last = kept[kept.length - 1]
    if (segment === '..' && last !== undefined && last !== '..') kept.pop()
    else if (segment !== '..' || !absolute) kept.push(segment)
  }
  const joined = kept.join('/')
  return absolute ? `/${joined}` : joined
}
