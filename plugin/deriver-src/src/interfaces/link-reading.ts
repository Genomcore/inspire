import type { ReadLink } from '@/interfaces/read-link'

export interface LinkReading {
  links: (text: string, from: string, linkedId: (path: string) => string) => ReadLink[]
  plainText: (text: string) => string
}
