export interface LayerProfiles {
  frontend: string[]
  backend: string[]
  faces: ReadonlyMap<string, string[]>
  bundles: ReadonlyMap<string, string[]>
  databaseStacks: ReadonlyMap<string, string>
}
