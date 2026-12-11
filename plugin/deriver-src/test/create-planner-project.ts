import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const roots: string[] = []

export const plannerProjects = {
  create: async (files: Record<string, string>, executables: Record<string, string> = {}): Promise<string> => {
    const root = await mkdtemp(join(tmpdir(), 'planner-'))
    roots.push(root)
    for (const [path, content] of Object.entries({ ...files, ...executables })) {
      await mkdir(dirname(join(root, path)), { recursive: true })
      await writeFile(join(root, path), content)
    }
    for (const path of Object.keys(executables)) {
      await chmod(join(root, path), 0o755)
    }
    return root
  },
  removeAll: async (): Promise<void> => {
    await Promise.all(roots.splice(0).map(async (root) => rm(root, { recursive: true, force: true })))
  },
}
