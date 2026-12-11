import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { normalizeRoot } from '@/config/normalize-root'
import { readKbRoots } from '@/kb/read-kb-roots'
import { catalogName } from '@/contracts/catalog-name'
import { fingerprintPayload } from '@/contracts/fingerprint-payload'
import { MarkdownDocument } from '@/contracts/markdown-document'
import { markdownReading } from '@/contracts/markdown-reading'
import { normalizeText } from '@/contracts/normalize-text'
import { readDatastoreStack } from '@/contracts/read-datastore-stack'
import { sectionFormat } from '@/contracts/section-format'
import { defaultShellLayout } from '@/contracts/default-shell-layout'
import { listElement } from '@/contracts/list-element'
import { DerivationError } from '@/errors/derivation-error'
import type { Claim } from '@/interfaces/claim'
import type { DerivedBinding } from '@/interfaces/derived-binding'
import type { ContractIdentity } from '@/interfaces/contract-identity'
import type { ContractRefusal } from '@/interfaces/contract-refusal'
import type { DatastoreStack } from '@/interfaces/datastore-stack'
import type { LinkReading } from '@/interfaces/link-reading'
import type { ReadLink } from '@/interfaces/read-link'
import type { Unit } from '@/interfaces/unit'
import { bundleNameId } from '@/kb/bundle-name-id'
import { listMarkdownFiles } from '@/kb/list-markdown-files'
import { readScreenIdMap } from '@/kb/read-screen-id-map'
import { referencedKind } from '@/kb/referenced-kind'
import { typedName } from '@/kb/typed-name'
import { findFrontier } from '@/planner/find-frontier'
import type { ClaimOracle } from '@/types/claim-oracle'
import type { FrontierUnit } from '@/types/frontier-unit'
import type { StoreKeyKind } from '@/types/store-key-kind'
import type { UnitKind } from '@/types/unit-kind'

const catalogKinds: ReadonlySet<UnitKind> = new Set(['component', 'pattern', 'layout'])
const universal = new Set(['email', 'uuid', 'timestamp', 'date', 'password', 'string', 'integer', 'number', 'boolean', 'json', 'enum', 'record'])

export class DerivationContext {
  readonly kbRoot: string
  readonly specRoot: string
  readonly candidates: FrontierUnit[]
  readonly claims: Claim[] = []
  readonly payloads = new Map<string, readonly string[]>()
  readonly refused: ContractRefusal[] = []
  binding: DerivedBinding | undefined
  privateBindingProfile: string | undefined
  readonly requirements = new Map<string, Unit['requires'][number]>()
  readonly documents = new Map<string, MarkdownDocument>()
  readonly unit: ContractIdentity
  readonly document: MarkdownDocument
  private aliases: ReadonlyMap<string, string> | undefined
  private faces: ReadonlyMap<string, string> | undefined
  private datastores: DatastoreStack | undefined

  constructor(readonly repoRoot: string, kind: UnitKind, target: string, byFile: boolean, env: Record<string, string | undefined>, readonly reading: LinkReading = markdownReading) {
    const { kbRoot, specRoot } = readKbRoots(env)
    this.kbRoot = kbRoot
    this.specRoot = specRoot
    for (const root of [this.kbRoot, this.specRoot]) {
      if (!statSync(resolve(repoRoot, root), { throwIfNoEntry: false })?.isDirectory()) {
        throw new DerivationError(5, `Knowledge base root is not a directory: ${root}`)
      }
    }
    this.candidates = findFrontier(repoRoot, this.specRoot, false)
    const path = byFile ? normalizeRoot(target) : this.findUnit(kind, target)
    if (!path || !this.candidates.some((candidate) => candidate.kind === kind && resolve(repoRoot, candidate.path) === resolve(repoRoot, path))) {
      throw new DerivationError(3, `No ${kind} artifact found for ${target}`)
    }
    this.document = this.read(path)
    this.unit = this.identity(kind, path)
  }

  read(path: string): MarkdownDocument {
    const key = resolve(this.repoRoot, path)
    let document = this.documents.get(key)
    if (document === undefined) {
      document = new MarkdownDocument(readFileSync(key, 'utf8'), this.reading.plainText, sectionFormat(key))
      this.documents.set(key, document)
    }
    return document
  }

  exists(path: string): boolean {
    return statSync(resolve(this.repoRoot, path), { throwIfNoEntry: false })?.isFile() === true
  }

  identity(kind: UnitKind, path: string): ContractIdentity {
    const doc = this.read(path)
    const id = this.artifactId(kind, path)
    const unit: ContractIdentity = { kind, id, path, lifecycle: doc.scalar('lifecycle') }
    if (catalogKinds.has(kind)) {
      unit.state = doc.header('**State:**')
      unit.lifecycle = ''
      if (unit.state === 'implemented') unit.lifecycle = 'stable'
      else if (unit.state === 'to-extract') unit.lifecycle = 'accepted'
      return unit
    }
    if (kind === 'bundle') {
      unit.package = doc.scalar('package')
      return unit
    }
    if (kind === 'process') return unit
    if (kind === 'store') {
      unit.face = id
      return unit
    }
    unit.module = doc.scalar('module') || id.split('.')[0] || ''
    if (kind === 'screen') {
      unit.face = id.split('.')[0] ?? ''
      unit.screen = doc.scalar('screen') || id.split('.').at(-1) || ''
    }
    else {
      unit.entity = doc.scalar('entity') || id.split('.')[1] || id
      if (kind === 'entity') unit.population = doc.scalar('population') || 'internal'
      else unit.action = doc.scalar('action') || id.split('.').at(-1) || ''
    }
    return unit
  }

  artifactId(kind: UnitKind, path: string): string {
    const name = typedName(path)
    if (catalogKinds.has(kind) || kind === 'store') return name
    const doc = this.read(path)
    const declared = doc.scalar('id').replaceAll('::', '.')
    if (declared) return declared
    if (kind === 'bundle') return bundleNameId(path)
    const module = doc.scalar('module')
    return (kind === 'entity' || kind === 'action') && module ? `${module}.${name}` : name
  }

  linkedId(path: string): string {
    if (!this.exists(path)) return ''
    const kind = referencedKind(path)
    if (kind !== null) return this.artifactId(kind, path)
    return this.read(path).scalar('id').replaceAll('::', '.') || typedName(path)
  }

  links(text: string, from: string = this.unit.path): ReadLink[] {
    return this.reading.links(text, from, (path) => this.linkedId(path))
  }

  findUnit(kind: UnitKind, target: string): string | undefined {
    const id = target.replaceAll('::', '.')
    return this.candidates.find((candidate) => candidate.kind === kind && this.artifactId(kind, candidate.path) === id)?.path
  }

  resolveScreen(target: string): string | undefined {
    const id = target.replaceAll('::', '.')
    if (this.findUnit('screen', id) !== undefined) return id
    const alias = this.screenAliases().get(id)
    if (alias !== undefined && this.findUnit('screen', alias) !== undefined) return alias
    return undefined
  }

  screenAliases(): ReadonlyMap<string, string> {
    this.aliases ??= readScreenIdMap(this.repoRoot, this.specRoot)
    return this.aliases
  }

  faceIds(): ReadonlySet<string> {
    return new Set(this.faceFiles().keys())
  }

  faceFiles(): ReadonlyMap<string, string> {
    if (this.faces === undefined) {
      const faces = new Map<string, string>()
      for (const path of listMarkdownFiles(this.repoRoot, this.specRoot)) {
        if (path.endsWith('.face.md')) faces.set(this.read(path).scalar('id') || typedName(path), path)
      }
      this.faces = faces
    }
    return this.faces
  }

  shellLayoutOf(face: string): string {
    const path = this.faceFiles().get(face)
    const declared = path === undefined ? '' : this.read(path).scalar('shell_layout')
    return declared || defaultShellLayout
  }

  isShellLayout(id: string): boolean {
    const faces = [...this.faceFiles().keys()]
    if (!faces.length) return id === defaultShellLayout
    return faces.some((face) => this.shellLayoutOf(face) === id)
  }

  storeKeys(face: string): ReadonlyMap<string, StoreKeyKind> | undefined {
    const path = this.candidates.find((candidate) => candidate.kind === 'store' && typedName(candidate.path) === face)?.path
    if (path === undefined) return undefined
    const keys = new Map<string, StoreKeyKind>()
    const document = this.read(path)
    for (const [section, kind] of [['Server keys', 'server'], ['Client keys', 'client']] as const) {
      for (const { cells } of document.tables(section)) {
        const key = normalizeText(cells[0]?.replaceAll('`', '') ?? '')
        if (key && !keys.has(key)) keys.set(key, kind)
      }
    }
    return keys
  }

  datastoreStack(): DatastoreStack {
    this.datastores ??= readDatastoreStack(this.repoRoot, this.kbRoot, this)
    return this.datastores
  }

  entityPath(id: string): string | undefined {
    const parts = id.replaceAll('::', '.').split('.')
    const module = parts[0] ?? ''
    const entity = parts.at(-1) ?? ''
    return this.findUnit('entity', `${module}.${entity}`)
  }

  catalogPath(target: string, kinds: readonly UnitKind[] = ['pattern', 'component']): string | undefined {
    const name = catalogName(target)
    if (!name) return undefined
    return this.candidates.find((candidate) => kinds.includes(candidate.kind) && typedName(candidate.path) === name)?.path
  }

  require(kind: UnitKind, id: string, ordering = true): void {
    if (!id) return
    const key = `${kind}\u001f${id}`
    const previous = this.requirements.get(key)
    this.requirements.set(key, { kind, id, ordering: ordering || previous?.ordering === true })
  }

  claim(id: string, oracle: ClaimOracle, ...parts: string[]): void {
    this.claims.push({ id, oracle, fingerprint: fingerprintPayload(parts) })
    this.payloads.set(id, parts)
  }

  refuse(code: string, message: string, target = this.unit.path, remedy?: string): void {
    const refusal = { class: code, target, message: normalizeText(`${code}: ${message}`), remedy: remedy ?? `Correct ${code} in ${target} and derive the contract again.` }
    if (!this.refused.some((existing) => JSON.stringify(existing) === JSON.stringify(refusal))) this.refused.push(refusal)
  }

  type(cell: string, where: string, target = this.unit.path): { name: string, base: string } | null {
    const name = normalizeText(cell).replaceAll('`', '')
    if (['', '-', '—', '–'].includes(name)) {
      this.refuse('DR-T2', `${where} declares no semantic type`, target)
      return null
    }
    const element = listElement(name)
    if (element !== undefined) return this.listType(name, element, where, target)
    const baseName = name.split('<')[0] ?? ''
    const projectRecord = name === 'record' && this.semanticTypeRow(name) !== undefined
    if (universal.has(baseName) && !projectRecord) return { name, base: baseName }
    const path = this.semanticTypesPath()
    const row = this.semanticTypeRow(name)
    const declaredBase = row?.[2] ?? ''
    const declaresList = listElement(declaredBase) !== undefined
    const base = declaresList ? 'list' : declaredBase.split('<')[0] ?? ''
    if (!base) {
      this.refuse('DR-T1', `${where} names semantic type \`${name}\`, which is in neither the universal vocabulary nor 00_bootstrap/semantic-types.md`, target)
    } else if (!declaresList && !universal.has(base)) {
      this.refuse('DR-T3', `project semantic type \`${name}\` declares no universal base type`, target,
        `declare a universal Base type for it in ${path}`)
    } else return { name, base }
    return null
  }

  private semanticTypesPath(): string {
    return `${this.kbRoot}/00_bootstrap/semantic-types.md`
  }

  private semanticTypeRow(name: string): string[] | undefined {
    const path = this.semanticTypesPath()
    const lines = this.exists(path) ? this.read(path).source.split('\n') : []
    const rows = lines.map((line) => line.split('|').map((cell) => cell.trim().replaceAll('`', '')))
    return rows.find((cells) => cells[1] === name)
  }

  private listType(name: string, element: string, where: string, target: string): { name: string, base: string } | null {
    if (element === '' || listElement(element) !== undefined) {
      this.refuse('DR-T1', `${where} names \`${name}\`, a list whose element type is missing or is itself a list`, target)
      return null
    }
    const resolved = this.type(element, `${where}'s list element`, target)
    if (resolved === null) return null
    return { name, base: 'list' }
  }
}
