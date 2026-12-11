import type { DatastoreResolution } from '@/types/datastore-resolution'

export type EntityEmbeddingResolution =
  | { status: 'none' }
  | { status: 'embedded', parent: string, found: boolean, placement: DatastoreResolution, reasons: string[] }
