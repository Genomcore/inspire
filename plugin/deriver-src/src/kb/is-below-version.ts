const semanticVersion = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

export function isBelowVersion(version: string, floor: string): boolean | null {
  const found = semanticVersion.exec(version.trim())
  const required = semanticVersion.exec(floor)
  if (found === null || required === null) return null
  for (const index of [1, 2, 3]) {
    const difference = Number(found[index]) - Number(required[index])
    if (difference !== 0) return difference < 0
  }
  return found[4] !== undefined && required[4] === undefined
}
