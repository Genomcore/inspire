import type { StoreWrite } from '@/interfaces/store-write'

const writeForm = /^(set|refresh) store `([^`]+)`$/

export function storeWrite(part: string): StoreWrite | null {
  const match = writeForm.exec(part)
  if (match === null) return null
  return { form: match[1] === 'set' ? 'set' : 'refresh', key: (match[2] ?? '').trim() }
}
