import type { Datastores } from '@/interfaces/datastores'

export interface DatastoreStack extends Datastores {
  profiles: ReadonlySet<string>
  persisted: ReadonlySet<string>
}
