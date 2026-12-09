import { bundleEntryActions } from '@/contracts/bundle-entry-actions'
import { commandClaimParts } from '@/contracts/command-claim-parts'
import type { DerivationContext } from '@/contracts/derivation-context'
import { entryCommand } from '@/contracts/entry-command'
import { isGuardedAction } from '@/contracts/is-guarded-action'
import type { CliCommand } from '@/interfaces/cli-command'

const remedy = 'run /inspire-face type'

export function deriveCliCommands(context: DerivationContext): CliCommand[] {
  const { document: doc, unit } = context
  const commands: CliCommand[] = []
  const used = new Set<string>()
  for (const entry of doc.bullets('Actions')) {
    if (isWholeModuleEntry(context, entry)) {
      context.refuse('DR-N6', `cli bundle ${unit.id} lists a whole module in \`${entry}\`: list each action with its command`, unit.path, remedy)
      continue
    }
    const action = bundleEntryActions(context, entry)[0]
    if (action === undefined) continue
    const command = entryCommand(entry)
    if (command === '') {
      context.refuse('DR-N5', `cli bundle ${unit.id} entry \`${entry}\` names no command after its link`, unit.path, remedy)
      continue
    }
    if (used.has(command)) {
      context.refuse('DR-N7', `cli bundle ${unit.id} uses the command \`${command}\` twice; entry \`${entry}\``)
      continue
    }
    used.add(command)
    const actionPath = context.findUnit('action', action)
    if (actionPath === undefined) continue
    const actionDoc = context.read(actionPath)
    if (isGuardedAction(actionDoc)) {
      context.refuse('DR-N8', `cli bundle ${unit.id} entry \`${entry}\` lists \`${action}\`, which has an actor(...) precondition: a command runs with no caller`)
      continue
    }
    commands.push({ action, command })
    context.claim(`${unit.id}/command/${action}`, 'test', ...commandClaimParts(context, command, actionPath, actionDoc))
  }
  return commands
}

function isWholeModuleEntry(context: DerivationContext, entry: string): boolean {
  if (entry.includes('(whole module)')) return true
  return context.links(entry).some(({ target }) => target !== '' && !target.includes('.'))
}
