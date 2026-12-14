# NestJS command-line convention

> **Seed.** The project's command-line convention, the full text of `## Commands` in
> [`SKILL.md`](../SKILL.md): code MUST follow it exactly as written. The project MAY
> edit it. Only the unit of a `cli` bundle reads it.

A `cli` bundle (`{id}.cli.bundle.md`) names one command per action, and its unit
builds them in the application its `package` names. The actions stay private service
methods ([`derived-contract.md`](../../_references/derived-contract.md) § Claim ids).

- The application MUST have one entry point, `src/cli.ts`, that boots
  `NestFactory.createApplicationContext(AppModule)` with no HTTP server, runs the
  command its arguments name and closes the context. It MUST export
  `runCli(argv: string[]): Promise<number>`, which returns the exit code, and the
  package MUST have a `cli` script, `node dist/cli.js`.
- Each command MUST be a class in the module that owns the action,
  `{module}/commands/{entity}.{verb}.command.ts`, holding its words exactly as the
  bundle writes them and calling the action's application service method once,
  with no caller. It MUST NOT hold business logic or change the service.
- Each action input MUST be an option, `--{input}` kebab-cased, required when the
  input is. The command MUST NOT open a transaction: the action's service opens its
  own ([`SKILL.md`](../SKILL.md) § Persistence).
- **Output.** The command MUST print the action's outputs to stdout as one line of
  JSON ending in `\n`, with field names as the project's wire convention writes body
  fields (as written in the KB unless `stack.md` says otherwise).
- **Usage error.** An unknown command, an unknown option, a missing required option or
  an option with no value MUST print `usage_error: {message}` and the command's usage
  to stderr, and exit with code 2. No service is called.
- **Refusals.** A domain error MUST reach stderr as `{code}: {message}` with exit code
  1, and an input the service refuses for a constraint (`pattern`, `len`, …) as
  `validation_failed: {message}` with exit code 1. Both are mapped in `src/cli.ts`,
  never in the command.
- **Help.** `--help` after a command's words MUST print its usage to stdout, its words
  and each option marked required or optional, and exit 0. No service is called.
- Each command MUST have an e2e test, `test/commands/{entity}.{verb}.command.e2e-spec.ts`,
  that calls `runCli` with its words and options against the real database and checks
  the exit code, stdout and the stored effect. It cites
  `@claim {bundle}/command/{action}`. The bundle's mount test calls `runCli` with each
  command's words and `--help`, and checks each one exits 0.
