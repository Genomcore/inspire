const readForm = /^store `([^`]+)`$/

export function storeRead(cell: string): string | null {
  const match = readForm.exec(cell.trim())
  if (match === null) return null
  return (match[1] ?? '').trim()
}
