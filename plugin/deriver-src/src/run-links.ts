import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { linkCacheName } from '@/kb/link-cache-name'
import { linkPositions } from '@/kb/link-positions'
import { linkRecord } from '@/kb/link-record'
import { linkRows } from '@/kb/link-rows'

const usage = 'Usage: links <file> [wiki] | links --positions [--root DIR] (--list FILE | <file>...) | links --record <file> | links --cache DIR --list FILE'

export function runLinks(args: readonly string[]): void {
  const [first, ...rest] = args
  if (first === undefined) {
    console.error(usage)
    process.exitCode = 2
    return
  }
  if (first === '--cache') {
    writeCache(rest)
    return
  }
  let output: string
  if (first === '--record') output = recordOutput(rest)
  else if (first === '--positions') output = positionsOutput(rest)
  else output = linkRows(first, rest[0] === 'wiki')
  process.stdout.write(Buffer.from(output, first === '--record' ? 'utf8' : 'latin1'))
}

function recordOutput(args: readonly string[]): string {
  const file = args[0]
  if (file === undefined) throw new Error(usage)
  return linkRecord(file)
}

function positionsOutput(args: readonly string[]): string {
  let root = ''
  const names: string[] = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index] ?? ''
    if (arg === '--root') root = args[++index] ?? ''
    else if (arg === '--list') names.push(...readFileSync(args[++index] ?? '', 'latin1').split('\n').filter((line) => line !== ''))
    else names.push(arg)
  }
  return names.map((name) => linkPositions(root === '' ? name : join(root, name), name)).join('')
}

function writeCache(args: readonly string[]): void {
  const [directory, flag, list] = args
  if (directory === undefined || flag !== '--list' || list === undefined || args.length !== 3) throw new Error(usage)
  for (const name of readFileSync(list, 'latin1').split('\n').filter((line) => line !== '')) {
    let rows: string
    try {
      rows = linkRows(name, true)
    } catch {
      continue
    }
    writeFileSync(`${directory}/${linkCacheName(name)}`, Buffer.from(rows, 'latin1'))
  }
}
