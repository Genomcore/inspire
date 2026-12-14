import type { DerivationContext } from '@/contracts/derivation-context'
import { headError } from '@/contracts/head-error'
import type { MarkdownDocument } from '@/contracts/markdown-document'
import { parseHead } from '@/contracts/parse-head'
import { readTouchedFields } from '@/contracts/read-touched-fields'
import { touchedEntityWords } from '@/contracts/require-named-entities'
import { splitArguments } from '@/contracts/split-arguments'
import type { UnitKind } from '@/types/unit-kind'

const entitySections = ['Purpose', 'Rationale', 'Invariants', 'Fields', 'Touched by']
const actionSections = ['Purpose', 'Inputs', 'Outputs', 'Entities', 'Preconditions', 'Behavior', 'Postconditions', 'Errors']

export function validateDomain(context: DerivationContext, doc: MarkdownDocument, kind: UnitKind, path: string): void {
  validateSections(context, doc, kind, path)
  validateConstraints(context, doc, kind, path)
  if (kind === 'entity') {
    validateEntries(context, doc, 'Invariants', 'I', ['OS-E3', 'OS-E3', 'OS-E5', 'OS-E6'], path)
    validateEntityReferences(context, doc, path)
    return
  }
  for (const section of ['Preconditions', 'Postconditions']) {
    if (!doc.hasSection(section) || !doc.section(section).some((line) => line.trim())) {
      context.refuse(section === 'Preconditions' ? 'OS-A3' : 'OS-A4', `action descriptor is missing or has an empty ## ${section} — an action with none states so explicitly ('None.')`, path)
    }
    validateEntries(context, doc, section, section === 'Preconditions' ? 'P' : 'Q', ['OS-A5', 'OS-A5', 'OS-A6', 'OS-A9'], path)
  }
  const steps = doc.entries('Behavior', true)
  if (steps.length > 0 && !steps[0]?.key) context.refuse('OS-A1', '## Behavior step 1 carries no `B{n}` key — the artifact predates keyed steps', path)
  if (steps.some((step) => step.key) && steps.some((step) => !step.key)) context.refuse('OS-A2', '## Behavior mixes keyed and unkeyed steps', path)
  const seen = new Set<string>()
  for (const step of steps) {
    if (!step.key) continue
    if (!/^B[0-9]+$/.test(step.key)) context.refuse('OS-A2', `## Behavior step key \`${step.key}\` is not of the form \`B{n}\``, path)
    else if (seen.has(step.key)) context.refuse('OS-A9', `## Behavior reuses step key \`${step.key}\``, path)
    seen.add(step.key)
  }
  validateEntries(context, doc, 'Errors', '', ['', '', 'OS-A8', 'OS-A9'], path)
  validateActionReferences(context, doc, path)
}

function validateSections(context: DerivationContext, doc: MarkdownDocument, kind: UnitKind, path: string): void {
  const canonical = kind === 'entity' ? entitySections : actionSections
  const required = canonical.filter((name) => name !== 'Preconditions' && name !== 'Postconditions')
  const missing = required.filter((name) => !doc.hasSection(name))
  const empty = required.filter((name) => doc.hasSection(name) && name !== 'Touched by' && !doc.section(name).some((line) => line.trim() && !/^\s*<!--.*-->\s*$/.test(line)))
  if (missing.length) context.refuse('DR-D1', `${kind} missing required section(s): ${missing.join(',')}`, path)
  if (empty.length) context.refuse('DR-D1', `${kind} has empty section(s): ${empty.join(',')}`, path)
  let previous = -1
  for (const name of doc.sectionNames()) {
    const index = canonical.indexOf(name)
    if (index < 0) continue
    if (index < previous) {
      context.refuse(kind === 'action' ? 'OS-A10' : 'DR-D2', `${kind} section order: known sections appear out of canonical order`, path)
      break
    }
    previous = index
  }
}

function validateConstraints(context: DerivationContext, doc: MarkdownDocument, kind: UnitKind, path: string): void {
  const section = kind === 'entity' ? 'Fields' : 'Inputs'
  const code = kind === 'entity' ? 'OS-E4' : 'OS-A7'
  if (kind === 'entity') {
    const hasId = doc.tables('Fields').some(({ cells }) => cells[0]?.replaceAll('`', '') === 'id')
    if (!hasId) context.refuse('OS-E2', 'entity document declares no `id` row in ## Fields', path)
    else if (!doc.constraints('Fields', 'id').list) context.refuse('OS-E1', "entity document's `id` field carries no `Constraints:` line — the marker of a pre-keying entity", path)
  }
  const fieldRows = new Set(doc.tables('Fields').map(({ cells }) => cells[0]?.replaceAll('`', '')))
  for (const field of doc.subsections(section)) {
    const bareField = field.replaceAll('`', '')
    if (kind === 'entity' && !fieldRows.has(bareField)) context.refuse('OS-E9', `\`### ${bareField}\` names no row of ## Fields — its constraints bind no field; add the row, or remove the sub-section`, path)
    const { lines, list } = doc.constraints(section, field)
    const declarations = lines.filter((line) => line.startsWith('Constraints:'))
    if (!declarations.length) continue
    if (lines[0] !== declarations[0] || declarations.length > 1) context.refuse('OS-E8', `\`${field}\` carries a \`Constraints:\` line that is not the first content line of its sub-section`, path)
    if (list === undefined) {
      context.refuse(code, `\`${field}\` has a Constraints line that is not a single backtick-quoted list`, path)
      continue
    }
    for (const token of splitArguments(list).filter(Boolean)) {
      if (!/^[a-z][a-z_]*(?:\(.*\))?$/.test(token)) context.refuse(code, `\`${field}\` Constraints entry \`${token}\` is not a constraint expression`, path)
      else if (kind === 'action' && parseHead(token).word === 'nonnull') context.refuse(code, `\`${field}\` Constraints carries \`nonnull\` — an input's required-ness is the Required column's`, path)
      else {
        const error = headError(token, 'constraint')
        if (error) context.refuse(code, `\`${field}\` Constraints — ${error}`, path)
      }
    }
  }
}

function validateEntries(context: DerivationContext, doc: MarkdownDocument, section: string, prefix: string, codes: [string, string, string, string], path: string): void {
  const content = doc.section(section).map((line) => line.trim()).filter(Boolean)
  if (content.length === 1 && /^None(?:\.| .+\.)$/.test(content[0] ?? '')) return
  const entries = doc.entries(section)
  if (!entries.length && content.length && codes[0]) context.refuse(codes[0], `## ${section} carries content that is neither a declared-none body ('None.') nor keyed entries`, path)
  const seen = new Set<string>()
  for (const entry of entries) {
    if (!entry.key || (prefix && !new RegExp(`^${prefix}[0-9]+$`).test(entry.key))) {
      if (codes[1]) {
        context.refuse(codes[1], `## ${section} entry carries no valid \`${prefix}{n}\` key`, path)
        continue
      }
    }
    if (entry.key && seen.has(entry.key)) context.refuse(codes[3], `## ${section} reuses key \`${entry.key}\``, path)
    seen.add(entry.key)
    if (entry.rawHead) {
      const error = headError(entry.rawHead, section)
      if (error) context.refuse(codes[2], `## ${section} entry \`${entry.key}\` — ${error}`, path)
    }
  }
}

function validateEntityReferences(context: DerivationContext, doc: MarkdownDocument, path: string): void {
  const fields = new Set(doc.tables('Fields').map(({ cells }) => cells[0]?.replaceAll('`', '')))
  for (const name of doc.subsections('Fields')) {
    for (const token of splitArguments(doc.constraints('Fields', name).list ?? '')) {
      const head = parseHead(token)
      if (head.word === 'references' && head.args[0] && !context.entityPath(head.args[0])) context.refuse('OS-E7', `\`${name}\` references(\`${head.args[0]}\`) resolves to no entity document`, path)
    }
  }
  for (const { key, head } of doc.entries('Invariants')) {
    if (head?.word === 'references' && head.args[0] && !context.entityPath(head.args[0])) context.refuse('OS-E7', `invariant \`${key}\` references(\`${head.args[0]}\`) resolves to no entity document`, path)
    if (head && ['unique', 'nonnull', 'immutable'].includes(head.word)) {
      for (const arg of head.args.filter(Boolean)) {
        if (!fields.has(arg)) context.refuse('OS-X2', `invariant \`${key}\` head \`${head.word}\` names \`${arg}\`, which is not a row in ## Fields`, path)
      }
    }
  }
}

function validateActionReferences(context: DerivationContext, doc: MarkdownDocument, path: string): void {
  const touched = readTouchedFields(context, doc, path)
  const outputs = doc.tables('Outputs').map(({ cells }) => cells[0]?.replaceAll('`', ''))
  for (const section of ['Preconditions', 'Postconditions']) {
    for (const { key, head } of doc.entries(section)) {
      if (!head) continue
      const arg = head.args[0]?.replaceAll('::', '.') ?? ''
      if (!arg) continue
      if (touchedEntityWords.includes(head.word) && !touched.some((field) => field.id === arg)) context.refuse('OS-X3', `## ${section} \`${key}\` names entity \`${arg}\`, which the descriptor's ## Entities does not touch`, path)
      if (head.word === 'unchanged' && !context.entityPath(arg)) context.refuse('OS-X3', `## ${section} \`${key}\` unchanged(\`${arg}\`) resolves to no entity document`, path)
      if (head.word === 'returns' && outputs.length && !outputs.includes(arg)) context.refuse('OS-X4', `## ${section} \`${key}\` returns(\`${arg}\`) names no row in ## Outputs`, path)
    }
  }
  const errorFields = doc.entries('Errors').filter((entry) => entry.head?.word === 'unique').flatMap((entry) => entry.head?.args ?? [])
  for (const field of touched) {
    if (field.touch !== 'written' || field.field === 'id' || errorFields.includes(field.field)) continue
    const entityPath = context.entityPath(field.id)
    if (entityPath === undefined) continue
    const entity = context.read(entityPath)
    const constraints = splitArguments(entity.constraints('Fields', field.field).list ?? '')
    const fieldUnique = constraints.some((token) => parseHead(token).word === 'unique')
    const invariantUnique = entity.entries('Invariants').some((entry) => entry.head?.word === 'unique' && entry.head.args.includes(field.field))
    const unique = fieldUnique || invariantUnique
    if (unique) context.refuse('OS-X1', `writes \`${field.field}\` on ${field.id}, which carries \`unique\`, but ## Errors declares no \`unique(${field.field})\` head`, path)
  }
}
