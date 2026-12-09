export function paramReferences(text: string): string[] {
  return Array.from(text.matchAll(/param[ \t]+`([^`]+)`/g), (match) => match[1] ?? '')
}
