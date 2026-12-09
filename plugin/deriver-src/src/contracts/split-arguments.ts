export function splitArguments(source: string): string[] {
  if (source === '') return []
  const parts: string[] = []
  let current = ''
  let depth = 0
  let regex = false
  let argumentStart = true
  for (let index = 0; index < source.length; index++) {
    const character = source[index] ?? ''
    if (regex) {
      current += character
      if (character === '\\') current += source[++index] ?? ''
      else if (character === '/') regex = false
      continue
    }
    if (character === '/' && argumentStart) {
      regex = true
      argumentStart = false
    } else if (character === '(') {
      depth++
      argumentStart = true
    } else if (character === ')') {
      depth--
      argumentStart = false
    } else if (character === ',') {
      argumentStart = true
      if (depth === 0) {
        parts.push(current.trim())
        current = ''
        continue
      }
    } else if (!/[ \t]/.test(character)) argumentStart = false
    current += character
  }
  parts.push(current.trim())
  return parts
}
