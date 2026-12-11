import type { ScreenClaim } from '@/interfaces/screen-claim'
import type { SerializedBoundAction } from '@/interfaces/serialized-bound-action'

export interface RemapReading {
  screens: [string, string][]
  boundActions: SerializedBoundAction[]
  screenClaims: { claims: ScreenClaim[], refused: string[] } | null
  links: { restamps: Record<string, { from: string, to: string }>, changed: Record<string, string> } | null
}
