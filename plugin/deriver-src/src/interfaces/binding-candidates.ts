export interface BindingCandidates {
  profile: string
  versions: number
  claims: { claimId: string, current: string, versions: { legacy: string | null, rule: string | null }[] }[]
}
