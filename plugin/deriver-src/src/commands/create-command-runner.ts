import { CommandProcess } from '@/commands/command-process'
import type { CommandRunner } from '@/types/command-runner'

export function createCommandRunner(signal?: AbortSignal): CommandRunner {
  return (command, cwd, env) => new CommandProcess(signal).run(command, cwd, env)
}
