import { closestName } from '@/contracts/closest-name'
import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'
import { normalizeText } from '@/contracts/normalize-text'
import type { StoreClientKey } from '@/interfaces/store-client-key'
import type { StoreServerKey } from '@/interfaces/store-server-key'
import { typedName } from '@/kb/typed-name'

const errorClasses = new Set(['unauthenticated', 'forbidden', 'not-found', 'unavailable', 'other'])
const persistValues = new Set(['none', 'session', 'local'])
const empty = new Set(['', '-', '—', '–'])
const changeTrigger = /^on change of `([^`]+)`$/

export function deriveStore(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  validateFace(context)
  const declared = new Set<string>()
  const server: StoreServerKey[] = []
  const watches = new Map<string, string>()
  for (const { cells } of doc.tables('Server keys')) {
    const key = declareKey(context, declared, cells[0] ?? '', 'Server keys')
    if (key === '') continue
    const action = serverAction(context, key, cells[1] ?? '')
    const load = loadTrigger(context, key, cells[2] ?? '')
    if (load.startsWith('on-change:')) watches.set(key, load.slice('on-change:'.length))
    const ownCell = normalizeText(cells[3] ?? '')
    const onError = empty.has(ownCell) ? 'default' : outcome(context, ownCell, `server key '${key}' On error`)
    server.push({ key, action, load, on_error: onError })
  }
  const client: StoreClientKey[] = []
  for (const { cells } of doc.tables('Client keys')) {
    const key = declareKey(context, declared, cells[0] ?? '', 'Client keys')
    if (key === '') continue
    const type = context.type(cells[1] ?? '', `client key \`${key}\``)
    const initialCell = normalizeText(cells[2] ?? '')
    const initial = empty.has(initialCell) ? null : initialCell
    const persist = normalizeText((cells[3] ?? '').replaceAll('`', ''))
    if (!persistValues.has(persist)) context.refuse('DR-K2', `client key '${key}' Persist is '${persist}' — one of 'none', 'session' or 'local'`)
    client.push({ key, type: type?.name ?? '', initial, persist })
  }
  validateWatches(context, declared, watches)
  const onError: { class: string, outcome: string }[] = []
  for (const { cells } of doc.tables('On error')) {
    const errorClass = normalizeText((cells[0] ?? '').replaceAll('`', ''))
    if (!errorClass) continue
    if (!errorClasses.has(errorClass)) context.refuse('DR-K2', `error class '${errorClass}' is not one of unauthenticated, forbidden, not-found, unavailable, other`)
    if (onError.some((row) => row.class === errorClass)) context.refuse('DR-K2', `error class '${errorClass}' has two rows under '## On error'`)
    onError.push({ class: errorClass, outcome: outcome(context, normalizeText(cells[1] ?? ''), `error class '${errorClass}' outcome`) })
  }
  for (const row of server) {
    context.claim(`${unit.id}/store/${row.key}/load`, 'test', row.action, row.load)
    if (row.on_error !== 'default') context.claim(`${unit.id}/store/${row.key}/on-error`, 'test', row.on_error)
  }
  for (const row of client) {
    context.claim(`${unit.id}/store/${row.key}/initial`, 'test', row.type, row.initial ?? '')
    context.claim(`${unit.id}/store/${row.key}/persist`, 'test', row.persist)
  }
  for (const row of onError) context.claim(`${unit.id}/store/on-error/${row.class}`, 'test', row.outcome)
  return { purpose: doc.prose('Purpose'), server, client, on_error: onError }
}

function validateFace(context: DerivationContext): void {
  const face = context.unit.id
  const faces = context.faceIds()
  if (!faces.has(face)) {
    const closest = closestName(face, faces)
    const hint = closest === undefined ? '' : ` — did you mean '${closest}' (${closest}.store.md)?`
    context.refuse('DR-K1', `store names face '${face}', which no face declares (no ${face}.face.md) — the file is {face}.store.md${hint}`)
  }
  const twins = context.candidates.filter((candidate) => candidate.kind === 'store' && candidate.path !== context.unit.path && typedName(candidate.path) === face)
  for (const twin of twins) context.refuse('DR-K1', `two stores share face '${face}': ${twin.path} is the other`)
}

function declareKey(context: DerivationContext, declared: Set<string>, cell: string, section: string): string {
  const key = normalizeText(cell.replaceAll('`', ''))
  if (!key) {
    context.refuse('DR-K2', `store row has no key: a row under '## ${section}' declares nothing to key a claim on`)
    return ''
  }
  if (declared.has(key)) context.refuse('DR-K2', `duplicate store key: '${key}' is declared twice across '## Server keys' and '## Client keys'`)
  declared.add(key)
  return key
}

function serverAction(context: DerivationContext, key: string, cell: string): string {
  const id = context.links(cell).length ? linkId(context, context.unit.path, cell).replaceAll('::', '.') : ''
  if (!id) {
    context.refuse('DR-R2', `server key '${key}' links no action: its 'Action' cell is a link to the action that loads it`)
    return ''
  }
  if (context.findUnit('action', id) === undefined) context.refuse('DR-R2', `server key '${key}' names action \`${id}\`, which resolves to no action descriptor`)
  context.require('action', id, false)
  return id
}

function loadTrigger(context: DerivationContext, key: string, cell: string): string {
  const load = normalizeText(cell)
  if (load === 'start-up') return 'start-up'
  if (load === 'first read') return 'first-read'
  const watched = changeTrigger.exec(load)?.[1]?.trim()
  if (watched) return `on-change:${watched}`
  context.refuse('DR-K2', `server key '${key}' Load is '${load}' — one of 'start-up', 'first read' or 'on change of \`{key}\`'`)
  return load
}

function validateWatches(context: DerivationContext, declared: ReadonlySet<string>, watches: ReadonlyMap<string, string>): void {
  for (const [key, watched] of watches) {
    if (watched === key) {
      context.refuse('DR-K2', `server key '${key}' loads on change of itself`)
      continue
    }
    if (!declared.has(watched)) {
      context.refuse('DR-K2', `server key '${key}' loads on change of '${watched}', which this store does not declare`)
      continue
    }
    const visited = new Set([key])
    let next: string | undefined = watched
    while (next !== undefined && !visited.has(next)) {
      visited.add(next)
      next = watches.get(next)
    }
    if (next === key) context.refuse('DR-K2', `server key '${key}' loads on a chain of 'on change of' that comes back to it`)
  }
}

function outcome(context: DerivationContext, cell: string, where: string): string {
  if (cell === 'keep' || cell === 'clear') return cell
  if (context.links(cell).length) {
    const id = linkId(context, context.unit.path, cell)
    const resolved = id ? context.resolveScreen(id) : undefined
    if (resolved === undefined) context.refuse('DR-R3', `${where} names \`${id || cell}\`, which resolves to no screen id in the vault`)
    return `nav:${resolved ?? id}`
  }
  context.refuse('DR-K2', `${where} is '${cell}' — 'keep', 'clear' or '→ [{screen-id}]({path})'`)
  return `unresolved:${cell}`
}
