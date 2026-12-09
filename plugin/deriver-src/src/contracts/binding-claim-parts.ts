import type { BindingAction } from '@/interfaces/binding-action'
import type { BindingClaim } from '@/interfaces/binding-claim'
import type { BindingRow } from '@/interfaces/binding-row'
import type { BindingRule } from '@/interfaces/binding-rule'

const anyVerb = new Set(['*', '* with id'])

export function bindingClaimParts(action: BindingAction, rule: BindingRule): BindingClaim[] {
  const route = [action.inputs, rowsText(routeRows(action, rule)), pluralRow(action, rule)?.text ?? '']
  const guard = rowsText(guardRows(action, rule))
  return [
    { suffix: 'binding/route', parts: ['route', ...route] },
    { suffix: 'binding/dispatch', parts: ['dispatch', ...route] },
    { suffix: 'binding/guard', parts: ['guard', action.roles, ...route, guard] },
  ]
}

function routeRows(action: BindingAction, rule: BindingRule): BindingRow[] {
  const own = rule.routes.find((row) => row.key === action.verb)
  if (own !== undefined) return [own]
  return rule.routes.filter((row) => anyVerb.has(row.key))
}

function pluralRow(action: BindingAction, rule: BindingRule): BindingRow | undefined {
  return rule.plurals.find((row) => row.key === action.entity) ?? rule.plurals.find((row) => row.key === '*')
}

function guardRows(action: BindingAction, rule: BindingRule): BindingRow[] {
  if (action.roles === 'public') return rule.guards.filter((row) => row.key === 'public')
  return rule.guards.filter((row) => row.key.startsWith('actor('))
}

function rowsText(rows: readonly BindingRow[]): string {
  return rows.map((row) => row.text).join('\u001f')
}
