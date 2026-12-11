import type { DerivationContext } from '@/contracts/derivation-context'
import { listProjectSkills } from '@/contracts/list-project-skills'
import { normalizeText } from '@/contracts/normalize-text'
import { readBindingRule } from '@/contracts/read-binding-rule'
import { selectStackSkills } from '@/contracts/select-stack-skills'
import type { BindingProfile } from '@/interfaces/binding-profile'

export function findBindingProfile(context: DerivationContext): BindingProfile | undefined {
  const stackPath = `${context.kbRoot}/00_bootstrap/stack.md`
  const stack = context.exists(stackPath) ? context.read(stackPath) : undefined
  const skills = new Map(listProjectSkills(context.repoRoot, context).map((path) => [path, context.read(path)]))
  const candidates: BindingProfile[] = []
  for (const path of selectStackSkills(stack, skills)) {
    const skill = context.read(path)
    if (skill.scalar('layer') !== 'backend') continue
    const text = skill.section('Bindings').join('\n')
    if (normalizeText(text) === '') continue
    candidates.push({ path, rule: readBindingRule(skill) })
  }
  if (candidates.length > 1) {
    context.refuse('DR-B1', `several backend skills declare ## Bindings: ${candidates.map(({ path }) => path).join(', ')}`,
      stackPath, `declare one backend skill with ## Bindings in ${stackPath}`)
    return undefined
  }
  return candidates[0]
}
