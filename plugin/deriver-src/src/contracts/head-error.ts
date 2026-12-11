import { parseHead } from '@/contracts/parse-head'

const vocabularies: Record<string, Record<string, string>> = {
  constraint: { nonnull: '-', unique: '-', immutable: '-', default: '1', enum: '1', min: '1', max: '1', len: '2', pattern: '1', references: '1' },
  Invariants: { unique: '+', nonnull: '+', immutable: '+', references: '1' },
  Preconditions: { actor: '1', exists: '1', absent: '1', state: '2' },
  Postconditions: { created: '1', updated: '1', deleted: '1', unchanged: '1', returns: '1' },
  Errors: { unique: '+', nonnull: '+', immutable: '+', enum: '+', min: '+', max: '+', len: '+', pattern: '+', references: '+', actor: '1', exists: '1', absent: '1', state: '2' },
}

export function headError(raw: string, vocabulary: string): string | undefined {
  const { word, args } = parseHead(raw)
  const arity = vocabularies[vocabulary]?.[word]
  if (arity === undefined) return `unknown head \`${word}\` (not in the closed vocabulary)`
  if (raw.includes('(') && !raw.endsWith(')')) return `head \`${raw}\` has an unclosed argument list`
  if (arity === '-') return raw.includes('(') ? `head \`${word}\` takes no arguments` : undefined
  if (!raw.includes('(')) return `head \`${word}\` requires an argument list`
  const count = args.filter(Boolean).length
  if (arity === '+' && count === 0) return `head \`${word}\` requires at least one argument`
  if (arity !== '+' && count !== Number(arity)) return `head \`${word}\` takes ${arity} argument(s), found ${String(count)}`
  if (word === 'pattern' && arity === '1' && !/^\/.*\/$/.test(args[0] ?? '')) return `head \`pattern\` expects a /regex/ argument, found \`${args[0] ?? ''}\``
  return undefined
}
