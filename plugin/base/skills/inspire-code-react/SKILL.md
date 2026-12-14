---
name: inspire-code-react
description: "React stack conventions: layering, tests, forbidden patterns, quality gates, build commands and seed conventions. Use when writing or testing code in a React package."
stack: react
layer: frontend
language: typescript
---

Rules here use MUST, MUST NOT, SHOULD and MAY (RFC 2119). MUST and MUST NOT are
required: code that breaks one is wrong. SHOULD is the default; depart from it only
with the reason written in the code or the commit. MAY is optional. A **Seed**
section is the project's own convention: code MUST follow it exactly as written
until the project edits it.

## Layering
Presentation stays dumb; logic flows outward through thin layers. **Components** —
render + local UI state only; no business logic, no direct data access. **Hooks** —
orchestrate state and side effects, expose intent to components. **Use-cases /
services** — the business logic, framework-free where possible. **Repository /
infrastructure** — all data access behind an interface, with a mock/real switch so
the UI is testable without a backend. Global state in a dedicated store, not in
prop-drilled component state.

- Components MUST NOT access data; a hook MUST be the only caller of the `api/` client.

Module boundaries: not yet formulated for this stack — deliberately deferred to a
frontend iteration that exercises them, rather than transcribed untested from the
backend rules. The contract in [_references/stack-skills.md](../_references/stack-skills.md) still applies; this line is the deferral,
not the answer.

## Test conventions
- **Unit / component** — the component test runner + Testing Library; queries SHOULD
  go by role first (`getByRole` > `getByText` > `getByTestId`), assert what the user sees, not
  internals.
- **E2E** — the project's browser test runner against the running app.
- GIVEN/WHEN/THEN. **Mocks MUST be centralized** in a `tests/**/mocks/` layer and
  MUST NOT be defined inline per test; a test overrides only the fields it cares about.
- Run: `npm run test` · `npm run test:e2e`.
- The authoring detail — the GIVEN/WHEN/THEN comment discipline and the centralized
  mock architecture with its extension steps — lives in
  [`references/testing.md`](references/testing.md); read it before
  writing or modifying any spec or mock.

## Forbidden patterns
- **No business logic or data fetching in components** — push it to a hook /
  use-case.
- Tests MUST NOT define mocks inline — register them in the shared mock layer.
- User-facing strings MUST NOT be hardcoded — labels, errors and tooltips go through
  the i18n / constants layer.
- External URLs MUST be sanitized before use in `href`/navigation, and
  `dangerouslySetInnerHTML` MUST NOT receive unsanitized input.
- Code MUST NOT read anything from a screen id's shape — no `id.split('.')`, no prefix
  match: a screen's module, face and route come from the route table (§ Routes).

## Review focus
- **styling**: uses the design-system tokens (`01_spec/_design-system/design-system.tokens.json`, plus the face's own `{face}.tokens.json` when it has one; meanings in `01_spec/_design-system/design-system.md`; a token `{color.primary}` is the CSS custom property `--color-primary`) and the
  shared component layer; no hardcoded colors/spacing, no ad-hoc one-off styles.
- **accessibility**: interactive elements MUST be keyboard-navigable with correct roles,
  labels and focus management, and forms MUST announce errors.
- **security**: forms, auth and navigation MUST validate input and guard against
  XSS/open-redirect.

## Quality gates
Not yet formulated for this stack — the backend profile's gates were measured on a
real NestJS codebase, and this stack has had no equivalent iteration; transcribing
them here untested is exactly what [`quality-gates.md`](../_references/quality-gates.md)
Rule 2 forbids dressing up as adoption. The rules themselves still bind: a project on
this stack derives its own `## Quality gates` (and the `gates:` frontmatter that lets
`.inspire/bin/profile-gates-installed.sh` verify them) from a frontend iteration that
exercises each rule before writing it down. The shared-toolchain candidates are
obvious — the type-aware `typescript/no-unsafe-*` rules and `typescript/ban-ts-comment`
in `.oxlintrc.json`, the escape-hatch plugin (`.inspire/bin/oxlint-escape-hatches.mjs`,
[inspire-code-typescript](../inspire-code-typescript/SKILL.md) § Escape-hatch plugin)
— and the React-only ground (oxlint's `react/rules-of-hooks` and `react/exhaustive-deps`,
its `jsx-a11y` plugin, a bundle-size budget) is where the measuring has to happen. This
section is the deferral, not the answer.

## Build & verify
build: `npm run build` · lint: `npm run lint` (`oxlint`) · format: `npx oxfmt --check` ·
types: `npx tsgo --noEmit` · tests: `npm run test` (`vitest run`) + `npm run test:e2e`

The default toolchain is **oxlint** with `oxlint-tsgolint` for the type-aware rules,
**oxfmt** for formatting, **tsgo** (`@typescript/native-preview`) for type checking and
**Vitest** for unit and component tests, transforming through SWC
(`@vitejs/plugin-react-swc`). A project whose `stack.md` names other tools uses its own
commands.

**Monorepo scoping.** In a workspace, scope every command to the target face's or
bundle's package (its `package` field): `pnpm --filter {package} build|lint|test` (or the workspace tool's
equivalent — `npm -w {package} …`, `turbo run test --filter={package}`, `nx test
{package}`). Never run a workspace-wide install or build from a subcommand when a
filtered form exists; a face is verified by its own package going green.

## Routes

> **Seed.** The project's routing convention: code MUST follow it exactly as written.
> The project MAY edit it to match its real routing. See [`stack-skills.md`](../_references/stack-skills.md) § Seeds.

A screen's route is **derived from its `module:` + `screen:` frontmatter**, never
from its file path and never from its `id` string: a screen `admin.user-list`
whose frontmatter says `module: users`, `screen: list` routes to `/users/list`
inside its face's shell, with no face segment of its own.

- **Route** = `/{module}/{screen}`, both kebab-cased (`user_profile` →
  `user-profile`).
- A screen named `index` renders the module's landing route, `/{module}`.
- **The face contributes only its shell prefix.** The `shell` in `{face}.face.md`
  already carries its own leading slash
  ([inspire-face/references/face-format.md](../inspire-face/references/face-format.md)), so the rendering is a plain
  concatenation, `{shell}{route}`, with no separator in between — a face with no
  `shell` renders `{route}` alone, with no prefix. Example: shell `/admin` + route
  `/users/list` → `/admin/users/list`. (The notation `{shell}/{module}/{screen}`
  reads a slash between shell and route, which is already inside `{shell}` — use
  the concatenation above to render an actual route.)
- A screen whose data binding identifies a single entity appends `/:{param}`, named
  after the identifying input (`/users/detail/:userId`).
- There MUST be **one route table per face**, generated from the face's screens
  (`src/routes.tsx`). No route string is ever authored twice: the screen file's
  frontmatter is the only place a module and screen name live.
- Code MUST resolve every route through a `routeOf('{screen id}')` helper built from that
  table; a literal path string MUST NOT appear outside the route table.
- The route table also carries each screen's `module` and `face`, from the same
  frontmatter. Code that needs either one (the shell's active entry, a breadcrumb, a
  per-module guard) reads it through `moduleOf('{screen id}')` / `faceOf('{screen id}')`
  helpers built from that table, never from the id string: a screen id's first segment
  is its face, not its module, and a migration can rewrite an id while the frontmatter
  stays.
- Navigation targets screens **by id** and resolves through this same rule, so a
  route and a screen can never disagree. Moving a screen to another face changes its
  id and its shell prefix, and nothing else of its route.

## Bindings

> **Seed**, as above.

How a screen's `## Bindings` keys reach an action. There MUST be one client function per
action, named from the dotted id in camelCase — `auth.user.list` → `authUserList()` —
living in the face's `api/` layer (the repository layer of `## Layering`). Its
transport is the backend profile's binding table; the two sections are the two ends
of one wire. Its input and output types come from the package of the bundle that
exposes the action, imported with `import type`; the face never redeclares a wire type.

- **Query or mutation** is decided by the action's postconditions, not by naming: a
  `created` / `updated` / `deleted` head (vocabulary V4 of
  [`keyed-heads.md`](../_references/keyed-heads.md)) makes it a mutation;
  anything else is a query.
- **Data keys** → MUST be one query hook per key, `use{ActionIdCamelCased}`
  (`useAuthUserList`), built on TanStack Query (`@tanstack/react-query`, added with the
  first data key if the project lacks it) unless the project names another query
  cache, with cache key `['{screen-id}', '{key}']` so a screen binding the same action twice
  stays two independent reads.
- **Dispatch keys** → MUST be one mutation hook per key, named the same way. The row's
  **On success** / **On error** attributes become its `onSuccess` / `onError`,
  rendering whichever of the three declared forms is present: a navigation
  outcome (`→ [{screen-id}]({path})`) resolves through `## Routes` by screen id; a
  state outcome (`` state `{key}` ``) writes the named state key; a refresh
  outcome (`` refresh `{key}` ``) invalidates that data key's cache entry,
  `['{screen-id}', '{key}']` (the same key `## Bindings` mints above), so the
  next read re-fetches.
- **State keys** → a slice of the screen's own state, keyed by the declared key.
  Nothing is lifted to the face's store unless the store declares it (`## Store`).
- **Nav keys** → MUST use `navigate(routeOf('{target screen id}'))`, never a literal path.
- Components MUST NOT call the client directly (see `## Forbidden patterns`) — the hook
  is its only caller.
- **The shell** → its `## LAY8: Bindings` renders exactly like a screen's, with the
  layout id in place of the screen id (`['shell', '{key}']`).

## Store

> **Seed**, as above. The defaults are TanStack Query for server keys and Zustand
> (`zustand`, added with the first client key) for client keys. A project that uses
> other libraries edits this section, and the rules below follow its edit.

How a face's `{face}.store.md` becomes code. It lives in the face's `src/store/`, and
components reach it through hooks only.

- **Server keys** → MUST be one query hook per key, `useStore{Key}` (`me` →
  `useStoreMe`), with cache key `['store', '{key}']`, calling the action's client
  function from `## Bindings`. Every server key is `staleTime: Infinity`, so it is
  fetched only on its own trigger and on a ``refresh store `k` ``, never again because a
  reader mounts or the window regains focus.
  - `start-up` → fetched with `queryClient.query({ ...options, staleTime: 'static' })`
    before the router renders its first route. `options` is the object that
    `useStore{Key}` passes to `useQuery`, built once with `queryOptions` and spread
    inline in the call (held in a variable first, `'static'` widens to `string` and the
    call does not type-check). `'static'` holds for that call only: it returns the
    cached data and fetches only when there is none. The key stays
    `staleTime: Infinity`, so a ``refresh store `k` `` still fetches it again.
    That call needs the installed `@tanstack/react-query` (its version in
    `node_modules/@tanstack/react-query/package.json`) at 5.102.0 or later, which
    deprecates `queryClient.ensureQueryData`; there it MUST NOT be used. An older
    installed version has no `queryClient.query`: load the key with
    `queryClient.ensureQueryData(options)`, which that version does not deprecate.
  - `first read` → fetched by the first hook that mounts.
  - ``on change of `k` `` → cache key `['store', '{key}', {value of k}]`, `enabled`
    while `k` holds a value, which is the action's input.
- **Client keys** → MUST be one Zustand store per face, `use{Face}Store`, with one
  field and one setter, `set{Key}`, per key. `Initial` is the field's initial value.
  `Persist`: `none` is a plain field; `session` and `local` go through the `persist`
  middleware, with `sessionStorage` and `localStorage` respectively, named
  `{face}-store`, and `partialize` keeps only the keys that persist.
- **On error** → the `api/` layer classifies a failure once into `unauthenticated`,
  `forbidden`, `not-found`, `unavailable` or `other`. The key's own outcome, or the
  store's default for that class: `keep` leaves the cached data as it is, `clear`
  empties the key, a navigate outcome calls `navigate(routeOf('{screen id}'))`.
  - `clear` → the hook's query function catches a failure whose class has the
    `clear` outcome and returns `null`; every other class is thrown again. The key
    then holds `null`, which its readers render as its empty state (signed out, for
    `me`), and the cache holds no error, so the query is not retried and a mounted
    reader starts no fetch.
  - `clear` MUST NOT call `queryClient.removeQueries` on a key a component reads: a
    mounted reader builds the removed query again and fetches it, and while the
    failure lasts that is an endless loop of requests. A key the shell reads, `me`
    first of all, is always mounted.
- **Reads** → a data row ``store `k` `` calls `useStore{Key}()` for a server key and
  `use{Face}Store((s) => s.{key})` for a client key. A store read never fetches with
  a screen's cache key.
- **Writes** → ``set store `k` `` in a mutation's `onSuccess` calls
  `queryClient.setQueryData(['store', '{key}'], output)` for a server key and the
  setter for a client key; ``refresh store `k` `` invalidates `['store', '{key}']`;
  a navigation `Then` calls the setter, then navigates.
- **Tests** → each test MUST start from an empty store: a new `QueryClient`, and
  `use{Face}Store.setState(initialState, true)` with both storages cleared. A server
  key with a `clear` outcome MUST have the one-request test of
  [`references/testing.md`](references/testing.md) § Store.

## Processes

> **Seed**, as above.

How a face process (`_faces/{face}/_processes/{process}.process.md`) becomes code. It
lives in the face's `src/processes/{process}.ts`, as one hook, `use{Process}`, that
the face's root component mounts once, above the router.

- **Triggers** → a schedule or a relative time is a `setTimeout` set from the store
  key's value, set again each time the key changes and cleared on unmount. A refused
  call is a listener the `api/` layer calls with the failure's class and code, after it
  classifies the failure and before the caller sees it. Inactivity is a timer reset by
  `pointerdown`, `keydown` and `visibilitychange`, and by the same events in the
  face's other tabs.
- **`retry the call`** → the `api/` layer sends the refused request again once, after
  the steps resolve, and hands its result to the original caller. A request that is
  itself a retry MUST NOT trigger the process again.
- **`once per device`** → the hook runs its steps inside
  `navigator.locks.request('{face}:{process}', …)`, so one tab at a time runs them.
- **`in every tab`** → the step posts a message on a `BroadcastChannel('{face}')`, and
  every tab's hook applies it. A `local` store key also reaches other tabs through the
  `storage` event.
- **`→ … with return`** → navigates with `state: { returnTo: location }`, and the
  target screen's success navigation goes to `returnTo` when it is set.
- **Tests** → each trigger MUST be driven by something the test controls:
  `vi.useFakeTimers()` and `vi.setSystemTime()` for a relative time and inactivity,
  and a centralized mock of the action's client function that rejects with the class
  or code for a refused call. Each `B{n}` step claim is one test, GIVEN/WHEN/THEN.

## Design system

> **Seed**, as above.

The design-system catalog (`01_spec/_design-system/` patterns, layouts and components)
is built in one workspace package, `{source_root}/packages/ui`, unless `stack.md` names
another. Every face package depends on it, it imports from no face, and a face never
holds catalog code.

- A pattern `{name}` MUST be exported from `src/patterns/{name}.tsx` as `{Name}Pattern`
  (`detail` → `DetailPattern`), and re-exported from the package root.
- It takes one `ReactNode` prop per row of its `## PAT2: Regions` table, named the
  region in camelCase (`header-actions` → `headerActions`): required when the region's
  Fill is `required`, optional when it is `optional`.
- It renders each region it receives in one element carrying
  `data-region="{region}"`, and nothing at all for an optional region it does not
  receive. It holds no state, fetches nothing and applies no geometry.
- A `{pattern}/region/{region}` claim's test renders content in that region and finds
  it inside `[data-region="{region}"]`; for an optional region it also finds no such
  element when the region is left empty.
- Layouts and components follow the same rule: a layout is `{Name}Layout` in
  `src/layouts/{name}.tsx`, taking the regions of the pattern it frames, rendering that
  pattern with them and placing each region by its `data-region`; a component is
  `{Name}` in `src/components/{name}.tsx`, with one prop per row of its
  `## CMP2: API / Slots`.
- A face's shell (`**Pattern:** —`, with data, dispatch or store bindings) is not
  catalog code: it is built in its face package, beside the store and the `api/` layer
  it reads, and composes catalog components there.

## Persistence

**Not applicable.** Every write of domain data leaves through a dispatch binding to a
backend action, and that action's profile owns the persistence convention. Browser
storage holds the store's `session` and `local` keys (`## Store`) and UI state — a
remembered filter, a draft — never a source of truth for domain data, and never the
home of anything a claim asserts.

## Declaration-only tree

The recipe is the language profile's ([`inspire-code-typescript`](../inspire-code-typescript/SKILL.md) § Declaration-only
tree). Component and hook signatures survive as `.d.ts`, props types included; JSX
bodies do not. Routes are absent from a packed tree — the test phase derives them
from `## Routes` above rather than reading a router file.

## References

- [`references/testing.md`](references/testing.md) — the spec-authoring
  detail: GIVEN/WHEN/THEN comment discipline, the centralized mock architecture and
  how to extend it. Read before writing or modifying any spec or mock.
