export type DatastoreResolution =
  | { status: 'none' }
  | { status: 'resolved', datastore: string, stack: string, isDefault: boolean }
  | { status: 'refused', reasons: string[] }
