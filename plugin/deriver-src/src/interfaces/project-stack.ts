export interface ProjectStack {
  found: boolean
  sourceRoot: unknown
  datastores: Record<string, string>
  defaultDatastore: string
}
