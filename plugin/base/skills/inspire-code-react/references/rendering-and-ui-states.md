<!-- base:start react/coding-standards/references/rendering-and-ui-states.md sha256:5bfc58318010149785cbfc68e6d33e6fae9c0e2ec0e53ce45d212d60f647312a -->
# Rendering and UI states — worked examples

The names below are illustrative. Read the repository's own components before copying one.

## List keys are stable domain ids

```tsx
// Wrong — sort or filter the list and each row's state moves to another user
{users.map((user, index) => <UserRow key={index} user={user} />)}

// Right
{users.map((user) => <UserRow key={user.id} user={user} />)}
```

The index is only safe for a static list that never reorders, filters or inserts.

## Context values are stable

A provider whose `value` is a new object on every render re-renders every consumer on every render.
Build the value once per change of its inputs, or split a context that mixes fast- and slow-changing
data.

## Memoize where the cost is real

`memo`, `useMemo` and `useCallback` are for a measured or obvious cost — a large list, an expensive
calculation, a child that re-renders heavily. Elsewhere they add code without speed. **When React
Compiler is enabled it memoizes for you**: do not add them by hand, except in a component the compiler
skipped (it bails out on code that breaks the Rules of React or uses unsupported syntax).

Heavy routes and widgets load lazily behind `Suspense`, so the first screen does not pay for them.

## Every data view handles its states

A view that fetches handles four states:

```tsx
if (isLoading) return <Skeleton />;
if (error && !items) return <ErrorState error={error} onRetry={retry} />;
if (items.length === 0) return <EmptyState />;
return (
  <>
    {error && <InlineError error={error} onRetry={retry} />}
    <List items={items} />
  </>
);
```

The full error state is only for a view with **no data**. When a background refetch fails and data
is already on screen, keep the data and show the error alongside it — replacing it with an error
screen throws away what the user was reading.

A view that only renders the happy path shows a blank screen or a crash the first time the network is
slow or the list is empty.

## Error boundaries per route or feature

A render error unmounts everything up to the nearest error boundary. One boundary at the root means
any error blanks the whole application. Wrap each route or feature so a failure stays inside it and
offers a way out.

## Mutations give feedback and block double submit

While a save, delete or submit is in flight, show that it is pending and disable the action that
started it. A second click otherwise sends the request twice.
<!-- base:end -->
