<!-- base:start react/coding-standards/references/effects-and-async.md sha256:0b8a1bca0588dec0c31ff878fe11e0aafa7a84994dcabe5f763f20a1ad616234 -->
# Effects, async and server state — worked examples

The names below are illustrative. Read the repository's own hooks before copying one.

An effect is for **synchronising with something outside React** — a subscription, a timer, the DOM,
a network request the component owns. Everything else has a better home.

## Derived values are computed, not synced

```typescript
// Wrong — a second source of truth, one render late
const [fullName, setFullName] = useState('');
useEffect(() => setFullName(`${first} ${last}`), [first, last]);

// Right — computed during render
const fullName = `${first} ${last}`;
```

To reset a component's state when an identity changes, give it a new `key` (`<Editor key={userId} />`)
instead of an effect that watches the prop and clears state.

## User-triggered logic belongs in the handler

A submit, a click or a navigation is an event: do the work in the handler. An effect that fires
"because a flag changed after the click" runs at the wrong time and runs again on remount.

## Every subscription is cleaned up

```typescript
useEffect(() => {
  const id = setInterval(poll, 5_000);
  return () => clearInterval(id);
}, [poll]);
```

Listeners, intervals, timeouts, observers and socket subscriptions each return their own cleanup.
Without it the work keeps running on an unmounted component and leaks.

## Stale async results are cancelled or ignored

When an effect or handler fetches by hand, a slower earlier response can land after a faster later
one and overwrite it.

```typescript
useEffect(() => {
  const controller = new AbortController();
  load(id, { signal: controller.signal })
    .then(setItem)
    .catch((error) => {
      if (error.name !== 'AbortError') setError(error);
    });
  return () => controller.abort();
}, [id]);
```

An `ignore` flag in the cleanup is the equivalent when the call cannot be aborted. **Skip this when
the server-cache library in `package.json` already owns the call** — it deduplicates and discards
stale responses itself, and adding an `AbortController` on top is noise.

## No stale closures

A handler, timer or callback passed to a child reads the values of the render that created it. If it
outlives that render (an interval, a debounced callback, a third-party listener), read the latest value
through a ref or a functional update (`setCount((c) => c + 1)`), never a captured variable. From
React 19.2, `useEffectEvent` is the built-in fix for logic an effect calls but should not re-run for —
check the React major in `package.json` before using it.

## External stores

A store that lives outside React (a browser API, a module-level store) is read with
`useSyncExternalStore`, or the store's own hook — not by subscribing in an effect and copying into
state, which tears under concurrent rendering.

## Server state stays in the server cache

Data fetched from the API lives in the server cache, read where it is needed. Copying it into
`useState` or a client store creates a second copy that goes stale after the next mutation.

- **Cache keys include every input** the fetch depends on — an id, a filter, a page. A key that omits
  one serves the wrong data from cache.
- **A mutation invalidates or updates what it changes**, so the next read is fresh. No manual refetch
  chains.

## A form seeded from async data

A form whose initial values come from a request is **not editable until the data has loaded**, or it
**re-seeds** when the data arrives. Otherwise the user edits the empty draft, saves, and overwrites the
stored record with it. Mount the form only once the data is there (`{data && <Form initial={data} />}`),
or reset it with a `key` tied to the loaded record.
<!-- base:end -->
