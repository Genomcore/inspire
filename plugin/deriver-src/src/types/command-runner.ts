import type { CommandResult } from '@/interfaces/command-result'

export type CommandRunner = (
  command: readonly string[],
  cwd: string,
  env?: Record<string, string | undefined>,
  timeoutSeconds?: number,
) => Promise<CommandResult>
