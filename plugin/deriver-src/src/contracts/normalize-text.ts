export function normalizeText(value: string): string {
  return value.replace(/[ \t\r\n]+/g, ' ').trim()
}
