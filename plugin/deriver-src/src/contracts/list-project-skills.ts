import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { projectSkillsRoot } from '@/config/project-skills-root'
import { isMissingFile } from '@/errors/is-missing-file'
import type { MarkdownReader } from '@/interfaces/markdown-reader'
import { compareText } from '@/planner/compare-text'

export function listProjectSkills(repoRoot: string, reader: MarkdownReader): string[] {
  return listSkillDirectories(repoRoot)
    .map((name) => `${projectSkillsRoot}/${name}/SKILL.md`)
    .filter((path) => reader.exists(path))
}

function listSkillDirectories(repoRoot: string): string[] {
  try {
    const entries = readdirSync(resolve(repoRoot, projectSkillsRoot), { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort(compareText)
  } catch (error) {
    if (isMissingFile(error)) return []
    throw error
  }
}
