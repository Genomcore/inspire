import type { MarkdownDocument } from '@/contracts/markdown-document'

export function selectProfileSkills(profiles: readonly string[], skills: ReadonlyMap<string, MarkdownDocument>): string[] {
  const declared = new Set(profiles)
  for (const skill of skills.values()) {
    const language = skill.scalar('language')
    if (declared.has(skill.scalar('stack')) && language !== '') declared.add(language)
  }
  return [...skills].filter(([, skill]) => declared.has(skill.scalar('stack'))).map(([path]) => path)
}
