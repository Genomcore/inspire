import { expect, test } from 'bun:test'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { scanKb } from '@/kb/scan-kb'

import { inspireLock } from './inspire-lock'

function fixtureFile(root: string, path: string, body: string): void {
  const target = join(root, path)
  mkdirSync(join(target, '..'), { recursive: true })
  writeFileSync(target, body)
}

test('scans all lifecycle states, catalog states and missing references without dropping refused units', async () => {
  const root = mkdtempSync(join(tmpdir(), 'kb-scan-'))
  try {
    fixtureFile(root, '.inspire/bin/emanate-derive.sh', `#!/usr/bin/env bash
if [[ "$3" == *broken* ]]; then exit 2; fi
requires='[]'
if [[ "$3" == *draft* ]]; then requires='[{"kind":"entity","id":"mod.absent","ordering":false}]'; fi
printf '{"unit":{"id":"%s"},"claims":[{"id":"claim","fingerprint":"sha256:test"}],"requires":%s}' "$(basename "$3" | cut -d. -f1)" "$requires"
`)
    chmodSync(join(root, '.inspire/bin/emanate-derive.sh'), 0o755)
    fixtureFile(root, '.inspire.lock', inspireLock()['.inspire.lock'] ?? '')
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_domain/draft/draft.entity.md', '---\nlifecycle: draft\n---\n')
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_domain/stable/stable.entity.md', '---\nlifecycle: stable\n---')
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_domain/broken/broken.entity.md', '---\nid: mod::broken\nlifecycle: superseded\n---')
    fixtureFile(root, 'inspire_kb/01_spec/_design-system/components/table.component.md', '**State:** implemented')
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_features/feature.feature.md', '[the table](../../../_design-system/components/table.component.md)')
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_features/feature.template.md', '[[{module}.{entity}|{module}::{entity}]]')
    const inventory = await scanKb(root, process.env, [join(root, '.inspire/bin/emanate-derive.sh')])
    expect(inventory.units.map((unit) => unit.lifecycle).sort()).toEqual(['draft', 'implemented', 'missing', 'stable', 'superseded'])
    expect(inventory.units.find((unit) => unit.id === 'mod.absent')?.missing).toBe(true)
    expect(inventory.units.find((unit) => unit.id === 'table')?.referenced_by).toEqual(['inspire_kb/01_spec/_modules/mod/_features/feature.feature.md'])
    expect(inventory.units.find((unit) => unit.id === 'mod.broken')?.diagnostics).toHaveLength(1)
    expect(inventory.units.find((unit) => unit.id === 'draft')?.requires).toContainEqual({ kind: 'entity', id: 'mod.absent', ordering: false })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('resolves Markdown links by path, reports a broken one on its unit and skips links in code', async () => {
  const root = mkdtempSync(join(tmpdir(), 'kb-scan-'))
  try {
    fixtureFile(root, '.inspire/bin/emanate-derive.sh', `#!/usr/bin/env bash
printf '{"unit":{"id":"%s"},"claims":[{"id":"claim","fingerprint":"sha256:test"}],"requires":[]}' "$(basename "$3" | cut -d. -f1)"
`)
    chmodSync(join(root, '.inspire/bin/emanate-derive.sh'), 0o755)
    fixtureFile(root, '.inspire.lock', inspireLock()['.inspire.lock'] ?? '')
    const feature = 'inspire_kb/01_spec/_modules/mod/_features/feature.feature.md'
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_domain/draft/draft.entity.md', '---\nlifecycle: draft\n---\n[the stable one](../stable/stable.entity.md) `[mod::other](../other/other.entity.md)` [future](../../../../_faces/app/_screens/future.screen.md)')
    fixtureFile(root, 'inspire_kb/01_spec/_modules/mod/_domain/stable/stable.entity.md', '---\nlifecycle: stable\n---')
    fixtureFile(root, 'inspire_kb/01_spec/_design-system/components/table.component.md', '**State:** implemented')
    fixtureFile(root, 'inspire_kb/01_spec/_adr/audit.adr.md', '# ADR\n\nThe roster table, [table](../_design-system/components/table.component.md#States).')
    fixtureFile(root, feature, '[Future screen](../../../_faces/app/_screens/future.screen.md) [the table](../../../_design-system/components/table.component.md) [audit](../../../_adr/audit.adr.md) [site](https://example.com/a.entity.md)\n\n```\n[x](../../../_faces/app/_screens/example.screen.md)\n```\n')
    const inventory = await scanKb(root, process.env, [join(root, '.inspire/bin/emanate-derive.sh')])
    expect(inventory.units.map((unit) => `${unit.kind}:${unit.id}`).sort()).toEqual(['component:table', 'entity:draft', 'entity:stable'])
    expect(inventory.units.find((unit) => unit.id === 'draft')?.diagnostics).toEqual(['Broken link: ../../../../_faces/app/_screens/future.screen.md names no file (inspire_kb/01_spec/_faces/app/_screens/future.screen.md), so it names no unit.'])
    expect(inventory.units.find((unit) => unit.id === 'table')?.referenced_by).toEqual(['inspire_kb/01_spec/_adr/audit.adr.md', feature])
    expect(inventory.units.find((unit) => unit.id === 'draft')?.requires).toEqual([{ kind: 'entity', id: 'stable', ordering: false }])
  } finally { rmSync(root, { recursive: true, force: true }) }
})
