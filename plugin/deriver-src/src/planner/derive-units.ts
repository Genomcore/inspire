import { createCommandRunner } from '@/commands/create-command-runner'
import { PlannerError } from '@/errors/planner-error'
import type { CommandResult } from '@/interfaces/command-result'
import type { DerivedUnit } from '@/interfaces/derived-unit'
import type { Refusal } from '@/interfaces/refusal'
import type { Unit } from '@/interfaces/unit'
import { resolveLayerProfiles } from '@/planner/resolve-layer-profiles'
import { createTaskQueue } from '@/solver/create-task-queue'
import type { FrontierUnit } from '@/types/frontier-unit'
import type { LayerProfiles } from '@/types/layer-profiles'
import type { Population } from '@/types/population'
import type { UnitKind } from '@/types/unit-kind'

const concurrency = 4
const runRefusalClasses: ReadonlySet<string> = new Set(['DR-N3', 'DR-N4'])

interface DerivedContract {
  unit?: { id?: unknown, module?: unknown, population?: unknown, datastore?: unknown, embedded_in?: unknown }
  claims?: { id?: unknown, fingerprint?: unknown }[]
  requires?: { kind?: unknown, id?: unknown, ordering?: unknown }[]
  refused?: { class?: unknown, target?: unknown, message?: unknown, remedy?: unknown }[]
}

export async function deriveUnits(
  derive: readonly string[],
  frontier: readonly FrontierUnit[],
  repoRoot: string,
  env: Record<string, string | undefined>,
  signal?: AbortSignal,
): Promise<DerivedUnit[]> {
  signal?.throwIfAborted()
  const runCommand = createCommandRunner(signal)
  const queue = createTaskQueue(concurrency)
  const derivations = await Promise.allSettled(frontier.map(async ({ kind, path }) =>
    queue(async () => runCommand([...derive, kind, '--file', path], repoRoot, env))))
  signal?.throwIfAborted()
  const layerProfiles = resolveLayerProfiles(repoRoot, env)
  return frontier.map((unit, index) => {
    const result = derivations[index]
    if (result?.status === 'rejected') throw result.reason
    return toDerivedUnit(unit, result?.value, layerProfiles)
  })
}

function toDerivedUnit({ kind, path }: FrontierUnit, derivation: CommandResult | undefined, layerProfiles: LayerProfiles): DerivedUnit {
  const exitCode = derivation?.exitCode
  if (exitCode !== 0 && exitCode !== 4) {
    throw new PlannerError(6, `derive.ts exited ${String(exitCode)} on ${kind} ${path}`)
  }
  const contract = parseContract(derivation?.stdout ?? '')
  const id = text(contract?.unit?.id)
  if (contract === null || id === '') {
    throw new PlannerError(6, `derive.ts produced no readable contract for ${kind} ${path}`)
  }
  const module = text(contract.unit?.module)
  const population = text(contract.unit?.population)
  const datastore = text(contract.unit?.datastore)
  const claims = Array.isArray(contract.claims) ? contract.claims : []
  const face = faceOfUnit(kind, id, path)
  const unit: Unit = {
    kind,
    id,
    path,
    module: module === '' ? null : module,
    face,
    population: population === '' ? null : population as Population,
    datastore: datastore === '' ? null : datastore,
    profiles: profilesOf(kind, id, face, datastore, layerProfiles),
    requires: (contract.requires ?? []).map((requirement) => ({
      kind: text(requirement.kind) as UnitKind,
      id: text(requirement.id),
      ordering: requirement.ordering !== false,
    })),
    claims: claims.length,
  }
  const embeddedIn = text(contract.unit?.embedded_in)
  const derived: DerivedUnit = {
    unit,
    claims: claims.map((claim) => ({ id: text(claim.id), fingerprint: text(claim.fingerprint) })),
    ...embeddedIn === '' ? {} : { embeddedIn },
  }
  const runRefusals = (contract.refused ?? []).filter((refusal) => runRefusalClasses.has(text(refusal.class))).map(toRefusal)
  if (runRefusals.length > 0) derived.runRefusals = runRefusals
  return derived
}

function toRefusal(refusal: NonNullable<DerivedContract['refused']>[number]): Refusal {
  const target = text(refusal.target)
  return { code: text(refusal.class), target: target === '' ? null : target, message: text(refusal.message), remedy: text(refusal.remedy) }
}

function parseContract(stdout: string): DerivedContract | null {
  try {
    return JSON.parse(stdout) as DerivedContract | null
  } catch {
    return null
  }
}

function profilesOf(kind: UnitKind, id: string, face: string | null, datastore: string, layerProfiles: LayerProfiles): string[] {
  if (kind === 'entity') return entityProfiles(datastore, layerProfiles)
  if (kind === 'action') return [...layerProfiles.backend]
  if (kind === 'bundle') return [...layerProfiles.bundles.get(id) ?? layerProfiles.backend]
  if (kind === 'process' && face === null) return [...layerProfiles.backend]
  return [...layerProfiles.faces.get(face ?? '') ?? layerProfiles.frontend]
}

function entityProfiles(datastore: string, { backend, databaseStacks }: LayerProfiles): string[] {
  if (datastore === '') return [...backend]
  const own = databaseStacks.get(datastore)
  const others = new Set([...databaseStacks.values()].filter((stack) => stack !== own))
  return backend.filter((stack) => !others.has(stack))
}

function faceOfUnit(kind: UnitKind, id: string, path: string): string | null {
  if (kind === 'screen') return id.split('.')[0] ?? null
  if (kind === 'store') return id
  if (kind === 'process') return /(?:^|\/)_faces\/([^/]+)\/_processes\//.exec(path)?.[1] ?? null
  return null
}

function text(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  return typeof value === 'number' ? String(value) : ''
}
