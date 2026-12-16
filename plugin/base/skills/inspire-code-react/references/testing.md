# React test-authoring conventions

The fine-grained authoring rules behind `## Test conventions` in
[`SKILL.md`](../SKILL.md). The examples use Vitest's API (`vi.mock`).

The sections between `base:start` and `base:end` markers are the development team's
React rules, imported by `plugin/scripts/import-base.sh` and never edited by hand. Text
outside the markers is INSPIRE's own, and so is [`SKILL.md`](../SKILL.md): where either
differs from an imported section, INSPIRE's text wins.

<!-- base:start react/tdd/SKILL.md#Test Structure: GIVEN / WHEN / THEN sha256:a010e6461064a496d685726a8492d823fcbae2b54b9f7cb245c25c4e10ca5c5d -->
## Test Structure: GIVEN / WHEN / THEN

```typescript
it('should display partner name', () => {
  // GIVEN
  const partner = mockPartnerData;

  // WHEN
  render(<PartnerCard partner={partner} />);

  // THEN
  expect(screen.getByText(partner.name)).toBeInTheDocument();
});
```
<!-- base:end -->

<!-- base:start react/tdd/SKILL.md#Test Structure: GIVEN / WHEN / THEN/Rules sha256:03db65b89ac39735ae78f86238c951019fe77c8e37b7365a4c6f029e73481aae -->
### Rules
- `// GIVEN`, `// WHEN`, `// THEN` comments — NO other comments allowed
- Skip GIVEN when no setup (e.g., testing defaults)
- Group related assertions in single test
- RTL best practices: `getByRole` > `getByLabelText` > `getByText` > `getByTestId` — a test id first is usually a component that is not reachable by role
- Interact with `userEvent`, not `fireEvent`; assert what the user sees, not internals
- Async UI through `findBy*` / `waitFor` — an `act()` warning in the output is a test bug
- Hooks through `renderHook`; components in every state they branch on, including the sequence loading → success/error
<!-- base:end -->

<!-- base:start react/tdd/SKILL.md#Mock Architecture sha256:5afbbbed7e8b167d0f024db1b12fab3f57f62dba135be852a5f98638b313426c -->
## Mock Architecture

**All mocks live under `src/test/`**, beside the setup the suite already loads, and are reached
through the **`@test/*` path alias**. Never inline, and never a relative path out of the spec.

**Read `src/test/` before adding a file.** The alias and the folder are the rule; the sub-layout under
it is the repository's, and it may hold nothing but a setup file yet. The names below are an
illustration, not a folder you should assume exists.

```typescript
// Correct — async factory, through the alias
vi.mock('@core/session', async () => {
  const { sessionMock } = await import('@test/mocks/session');
  return sessionMock;
});

// Wrong — inline mock, drifts from the real module in silence
vi.mock('@core/session', () => ({ getSession: vi.fn() }));

// Wrong — relative path out of the spec, breaks the moment the spec moves
vi.mock('@core/session', async () => await import('../../test/mocks/session'));
```

An inline mock drifts from the real module silently; a shared one fails everywhere at once, which is
the point.
<!-- base:end -->

**In INSPIRE:** the shared mock layer is `tests/setup/mocks/`, as `## Test conventions` in
[`SKILL.md`](../SKILL.md) requires (`tests/**/mocks/`), not `src/test/`. The rest holds:
never inline, reached through a path alias, an async factory in `vi.mock`. A test overrides
only the fields it cares about; the shared mock supplies the rest.

<!-- base:start react/tdd/SKILL.md#Mock Architecture/Adding New Mocks sha256:f9712bfb9f8201e48ff835690a779f48fad2408e996fd4650b3a2768e3510d9d -->
### Adding New Mocks
Follow the layout the repository already has under `src/test/` — read it before adding a file, and
add the export where its neighbours are. Each new mock is reachable as `@test/…` from any spec.
<!-- base:end -->

**In INSPIRE**, the mock layer has this layout:


1. New callback: `export const mockXxx = vi.fn()` in `hooks.ts`.
2. New data: add to `data/*.ts` (auto-exported via `data/index.ts`).
3. New API method: add to `api.ts` + a flat export alias.
4. New third-party module: add to `third-party.tsx`.


## Store

A server key whose fetch fails with a `clear` outcome
([`SKILL.md`](../SKILL.md) § Store) gets one test that renders a real reader of the
key — the shell, for a key the shell reads — and makes the fetch fail with that class:

```tsx
it('should request the session once and show the signed-out state when it is missing', async () => {
  // GIVEN
  mockAuthMe.mockRejectedValue(unauthenticatedError);
  const queryClient = new QueryClient();

  // WHEN
  render(
    <QueryClientProvider client={queryClient}>
      <Shell />
    </QueryClientProvider>,
  );

  // THEN
  expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  await waitFor(() => expect(queryClient.getQueryState(['store', 'me'])?.status).toBe('success'));
  expect(queryClient.getQueryData(['store', 'me'])).toBeNull();
  expect(mockAuthMe).toHaveBeenCalledTimes(1);
});
```

- `mockAuthMe` is the client function's alias in the shared mock layer, and
  `unauthenticatedError` is a failure the `api/` layer classifies as
  `unauthenticated`, kept in `data/*.ts`.
- The query has to settle as `success` with `null` data before the calls are
  counted. A key cleared with `removeQueries` never settles: the mounted reader keeps
  building the query again, so `waitFor` times out and the test fails instead of
  counting a request too early.
- Render the reader, never the hook alone: the loop needs a mounted observer.
