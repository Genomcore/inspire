# React production-code standards

Conventions the toolchain cannot fully enforce, beside `## Layering` and
`## Forbidden patterns` in [`SKILL.md`](../SKILL.md).

The sections between `base:start` and `base:end` markers are imported coding rules
([stack-skills.md](../../_references/stack-skills.md) § Imported rules). The text outside
them, and [`SKILL.md`](../SKILL.md), are INSPIRE's own: where either differs from an
imported section, INSPIRE's text wins.

<!-- base:start react/coding-standards/SKILL.md#Layering sha256:a94590ca5db6eaf8b32ca1036a9bf2a6522ef6442a5eb17c86a5d11292052e50 -->
## Layering

```
Presentation → Hooks → Use cases → Domain ← Infrastructure
```

- **`domain/` depends on nothing** — types and pure functions. No React, no HTTP client, **no
  validation library**: a runtime dependency there dissolves the layer
- A component reaches a use case or repository **through a hook**; a hook reaches HTTP **through a
  repository**; a use case imports no React; a page reads no `localStorage`, `fetch` or HTTP client
- **Validation happens at the boundary** — in the repository and in the form
<!-- base:end -->

**In INSPIRE:** a hook is the only caller of the `api/` client, and the client's functions
come from `## Bindings` in [`SKILL.md`](../SKILL.md): that client is the repository layer
above.

<!-- base:start react/coding-standards/SKILL.md#Types and files sha256:d4f16ea2e238d5ca18f96cf21f370f750ce28a7311db5f344d125823820c852e -->
## Types and files

- Type files are **`<Name>.types.ts`**, never `.interface.ts`, beside the file they type, one per
  component and one per subpart
- A shared component is `<Name>.tsx`, `<Name>.types.ts`, `<Name>.test.tsx`, `index.ts`
- Tests carry **`// GIVEN`, `// WHEN`, `// THEN`** and no other comment
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Props contracts sha256:e532bb1cc20c3be955925da05171923bce72c8765d4fce55d0847b9ff95f14fd -->
## Props contracts

- **Every field is `readonly`**, arrays and records included:
  `readonly entries: readonly SidebarNavEntry[]`. Not `Readonly<Props>` — it is shallow, and it
  applies at the signature rather than the declaration
- **Type only what the component implements.** Narrow with `Extract<…>` rather than inheriting a
  wider contract and leaving half of it unrendered
- No `style` and no `className` on a shared component — appearance is `variant`, `size` and state
- Variants are union types; state is **one union, not a handful of booleans**

Worked example: [`props-contracts.md`](props-contracts.md).
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Component organisation sha256:ad32e60d10c919424a93ca2cd44833d69f1d4e86026311a765e46a70ea650f24 -->
## Component organisation

- A compound's **subparts are files inside the compound's folder**, and the barrel exports only the
  compound, **naming what it exports** — never `export *`
- **The criterion is compound-and-subpart, not one-consumer** — a `Logo`, an `Avatar`, a
  `Badge` keeps its own folder and export even with one caller today
- Shared compound state is a **context in the compound's own folder**, not in `core/`
- A subpart's `.types.ts` reaches a sibling **through the sibling's file**, never through a barrel it
  is itself inside of

Worked example: [`component-organisation.md`](component-organisation.md).
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Client state sha256:1b1ffaec45396cd1be506285268e83721e46faab51a8c1f07d387f6a40ee9ff9 -->
## Client state

- Unidirectional: an explicit typed action says what happened, a pure reducer decides the next state,
  a hook is the only way a component reads it
- **A setter relabelled as an action is not an action** — a store that takes the next state from its
  caller spreads the transition logic across every screen that calls it
- The store **belongs to the feature that owns the state**. Global is for what no single feature owns
  — session, configuration, notifications, theme. The test: two features that do not import each
  other both need it, or it survives navigation between them. Convenience is not the test
- **A feature never reads another feature's store**; server state is cached outside components and
  never copied into a client store **or into `useState`**. A compound's own context is neither
<!-- base:end -->

**In INSPIRE:** the state a face keeps between screens is its store, built from
`{face}.store.md` by the `## Store` seed in [`SKILL.md`](../SKILL.md). These rules govern
any other client state.

<!-- base:start react/coding-standards/SKILL.md#Internationalisation sha256:7378ac529e7aac741cb99915a0b55cc7493a7faeb74e72d2b7180759f1b66d7d -->
## Internationalisation

- **No user-visible string outside the locale module** — `aria-label`, placeholder and title included
- The locale is a **TypeScript module**, so an unknown key fails `tsc` and that failure *is* the
  completeness guarantee. A second locale module is typed against the default, or it lapses
- Interpolation and plurals go through the i18n API, never string concatenation; dates, numbers and
  currency through a locale-aware formatter, never formatted by hand
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Effects and async sha256:5fc57e2691a912557683ee02adab300b2282550e1b31a70b1ccf2e7cbbc14c83 -->
## Effects and async

- Render is pure: no side effects in render. An effect synchronises with something outside React —
  derived values are computed in render, user actions run in the handler, state resets with `key`
- Every subscription and timer is cleaned up; stale async results are cancelled or ignored unless the
  server-cache library owns the call; no stale closures in long-lived callbacks; external stores are
  read with `useSyncExternalStore`
- Cache keys carry every input; mutations invalidate what they change; a form seeded from async data
  is not editable until it loads. Worked examples: [`effects-and-async.md`](effects-and-async.md)
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Rendering and UI states sha256:b42da2f3eeb206b346bc9fce03dcef3428fd80c9e77dbe37835c7c2eb322c01c -->
## Rendering and UI states

- List keys are stable domain ids; Context values are stable; memoize only for a real cost — under
  React Compiler only where the compiler skipped the component
- Every data view handles loading, error, empty and normal; the full error state only when there is
  no data — on a failed background refetch keep the data and show the error alongside
- An error boundary per route or feature; mutations show pending and block double submit. Worked
  examples: [`rendering-and-ui-states.md`](rendering-and-ui-states.md)
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Accessibility sha256:d542781e3c9fd895d5aece8fef67bc4c3bb2b054970e46de9eaf1b270d100701 -->
## Accessibility

- Semantic elements before ARIA: headings in order, landmarks, lists, `<dl>`, `<th scope>`, a `<label>`
  per input with its errors announced, `<button>`/`<a>` for anything clickable
- Modals and overlays work by keyboard and touch, close on Escape and return focus; a
  `role="tooltip"` holds no links or buttons; no colour-only information; motion respects
  `prefers-reduced-motion`. Worked examples: [`accessibility.md`](accessibility.md)
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Security sha256:ea601a5c934a375ca15c5b152731a278832cebe8bfcfebd3ff17f8f3bc2a6b9a -->
## Security

- A dynamic or API-supplied URL is validated (allowlist or protocol check) before it reaches
  `<img src>`, `<a href>`, `navigate()` or `<Link to>`; values interpolated into a path go through
  `encodeURIComponent()`; user-controlled slugs are validated
- No `dangerouslySetInnerHTML` without sanitisation, and no `eval()` or `Function()`
- Tokens never in `localStorage`, a URL or a log line — httpOnly cookies where possible; logout clears
  cached user data and sensitive state, not only the token; `target="_blank"` carries
  `rel="noopener noreferrer"`
<!-- base:end -->

<!-- base:start react/coding-standards/SKILL.md#Libraries are the repository's sha256:14d39b7507180eda98d455207fd5c7f9534a146a811e01a064efa8f87ab99800 -->
## Libraries are the repository's

`package.json` holds package and version, the repository's `CLAUDE.md` holds what it cannot say, the
pull request holds the reasoning. Read real versions from `package.json`,
never from a list carried here. **One icon set per application, never two**, and
it must still be maintained. A choice is reopened only for a reason the pull request that changes it states.

<!-- base:end -->

**In INSPIRE:** `stack.md` and the seeds in [`SKILL.md`](../SKILL.md) (`## Store`,
`## Build & verify`) name the default libraries; a project that uses others edits the seed.
