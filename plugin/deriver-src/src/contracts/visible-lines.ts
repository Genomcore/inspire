export function visibleLines(lines: string[]): string[] {
  let marker = ''
  let length = 0
  return lines.map((line) => {
    const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      const run = fence[1] ?? ''
      const rest = fence[2] ?? ''
      if (!marker && !(run[0] === '`' && rest.includes('`'))) {
        marker = run[0] ?? ''
        length = run.length
        return ''
      }
      if (marker === run[0] && run.length >= length && rest.trim() === '') {
        marker = ''
        return ''
      }
    }
    return marker ? '' : line
  })
}
