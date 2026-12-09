import type { KbLink } from '@/interfaces/kb-link'

export interface ConversionLink extends KbLink {
  form: 'md' | 'wiki'
  alias: string | null
  unlinked: string
}
