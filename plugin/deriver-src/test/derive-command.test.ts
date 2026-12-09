import { afterEach, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { deriveCommand } from '@/contracts/derive-command'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

test('ignores the bunfig.toml and .env of the project it derives in', async () => {
  const root = await plannerProjects.create({
    'bunfig.toml': 'preload = ["./preload.ts"]\n',
    'preload.ts': "import { writeFileSync } from 'node:fs'\nwriteFileSync('preloaded', '')\n",
    '.env': 'SDD_KB_ROOT=missing\n',
    'inspire_kb/01_spec/.gitkeep': '',
  })
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('SDD_')))

  const result = Bun.spawnSync([...deriveCommand, 'screen', 'absent'], { cwd: root, env })

  expect(result.stderr.toString()).toContain('No screen artifact found for absent')
  expect(existsSync(join(root, 'preloaded'))).toBe(false)
})
