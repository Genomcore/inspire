import type { NavigationThen } from '@/interfaces/navigation-then'

const thenForm = /^set store `([^`]+)` from param `([^`]+)`$/

export function navigationThen(part: string): NavigationThen | null {
  const match = thenForm.exec(part)
  if (match === null) return null
  return { key: (match[1] ?? '').trim(), param: (match[2] ?? '').trim() }
}
