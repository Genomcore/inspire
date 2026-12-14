import type { LayerProfiles } from '@/types/layer-profiles'

export function serializeLayerProfiles(profiles: LayerProfiles): unknown {
  return {
    frontend: profiles.frontend,
    backend: profiles.backend,
    faces: Object.fromEntries(profiles.faces),
    bundles: Object.fromEntries(profiles.bundles),
    databaseStacks: Object.fromEntries(profiles.databaseStacks),
  }
}
