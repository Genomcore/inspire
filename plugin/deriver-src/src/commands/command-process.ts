import { spawn } from 'node:child_process'
import type { ChildProcessWithoutNullStreams } from 'node:child_process'

import { modelCredentialVariables } from '@/config/model-credential-variables'
import type { CommandResult } from '@/interfaces/command-result'

const credentialVariables: readonly string[] = Object.values(modelCredentialVariables)

export class CommandProcess {
  private child?: ChildProcessWithoutNullStreams
  private termination?: Promise<void>
  private stdout = ''
  private stderr = ''
  private readonly abort = () => { this.terminate() }

  constructor(private readonly signal?: AbortSignal) {}

  async run(command: readonly string[], cwd: string, env?: Record<string, string | undefined>): Promise<CommandResult> {
    this.signal?.throwIfAborted()
    const [executable, ...args] = command
    if (executable === undefined) throw new Error('Empty command')
    const childEnv = Object.fromEntries(Object.entries({ ...process.env, ...env }).filter(([name]) => !credentialVariables.includes(name)))
    const child = spawn(executable, args, { cwd, env: childEnv, detached: true, stdio: 'pipe' })
    this.child = child
    child.stdin.end()
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => { this.stdout += chunk })
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => { this.stderr += chunk })
    this.signal?.addEventListener('abort', this.abort, { once: true })
    if (this.signal?.aborted) this.terminate()
    try {
      const exitCode = await new Promise<number>((resolve, reject) => {
        child.once('error', reject)
        child.once('close', (code) => { resolve(code ?? 1) })
      })
      this.signal?.throwIfAborted()
      return { exitCode, stdout: this.stdout, stderr: this.stderr }
    } finally {
      this.signal?.removeEventListener('abort', this.abort)
      await this.termination
    }
  }

  private killGroup(kind: NodeJS.Signals): void {
    if (this.child?.pid === undefined) return
    try {
      process.kill(-this.child.pid, kind)
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ESRCH') this.child.kill(kind)
    }
  }

  private terminate(): void {
    if (this.termination !== undefined) return
    this.killGroup('SIGTERM')
    this.termination = new Promise((resolve) => {
      setTimeout(() => { this.killGroup('SIGKILL'); resolve() }, 1000)
    })
  }
}
