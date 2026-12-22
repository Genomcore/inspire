<!-- base:start nestjs/coding-standards/references/env-vars.md sha256:e8d15257e5952f4858997c6d5b481e9f46ee0eadc473e0ab5c38b5c737c22dc8 -->
# Environment variables vs constants

Write-time rule in the skill: a variable exists for a value that **differs between environments**.
This file is the reasoning and the mechanics.

## Why not declare it up front "just in case"

A configuration value is never only a line of code. It is a line in every chart-values file, every
`.env.example`, and every environment that exists now or later — each able to drift independently,
none of them reviewed the way code is. Promoting a constant to a variable the day it genuinely
needs to differ is a five-line change; un-declaring one that nobody needed is a change across every
deployment.

There is a second cost: a value in the environment is invisible to the reader of the service. A TTL
that lives as `private readonly ttlSeconds = 300` states the decision where the behaviour is; the
same value as `TTL_SECONDS` states only that somebody, somewhere, decided something.

## Always a variable, whatever the current values look like

Secrets and credentials, the addresses of other systems, database and broker connection strings,
and anything a deployment target owns (bucket names, cluster ids). Two environments happening to
share a value today is not evidence the value is environment-independent.

## Mechanics

```ts
// src/config/app.config.ts — validated at boot, not at the point of use
export const appConfig = registerAs('app', (): AppConfig => {
  const maxRawBodySize = process.env.MAX_RAW_BODY_SIZE;

  if (!maxRawBodySize) {
    throw new Error('MAX_RAW_BODY_SIZE environment variable is required');
  }

  return { maxRawBodySize: bytes(maxRawBodySize), port: Number(process.env.APP_PORT ?? 8080) };
});
```

Injection is either form — both are accepted today:

```ts
// ConfigType — the type comes from the factory's return type
constructor(@Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>) {}

// ConfigService — string key, the generic is an assertion rather than a derived type
constructor(private readonly configService: ConfigService) {}
```

`ConfigService` at the point of use has known costs — the key is a magic string that renames
silently, `get<T>()` asserts the type instead of deriving it, and per-call-site defaults
(`?? '/'`) drift apart. Prefer `ConfigType` in new code; the choice between the two is not yet a
hard rule.

What is forbidden in either style is reading `process.env` **outside the config factory**: it
bypasses boot-time validation, so a missing variable becomes a runtime `undefined` in a request
instead of a container that refuses to start.
<!-- base:end -->
