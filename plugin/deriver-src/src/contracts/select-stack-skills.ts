import type { MarkdownDocument } from '@/contracts/markdown-document'
import { selectProfileSkills } from '@/contracts/select-profile-skills'

export function selectStackSkills(stack: MarkdownDocument | undefined, skills: ReadonlyMap<string, MarkdownDocument>): string[] {
  const profiles = stack?.metadata.profiles
  return selectProfileSkills(Array.isArray(profiles) ? profiles.map(String) : [], skills)
}
