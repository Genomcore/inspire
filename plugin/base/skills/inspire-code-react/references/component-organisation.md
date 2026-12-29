<!-- base:start react/coding-standards/references/component-organisation.md sha256:5737f8afe26bf3cd0c7de874bd5d1fc4816f2ee9c2182bca64f54424b603774f -->
# Component organisation — worked example

## A compound and its subparts

```
Sidebar/
  Sidebar.tsx  SidebarHeader.tsx  SidebarNav.tsx  SidebarNavItem.tsx  SidebarFooter.tsx
  Sidebar.types.ts  SidebarNav.types.ts  SidebarNavItem.types.ts
  SidebarCompactContext.ts  useSidebarCompact.ts
  index.ts        ← Sidebar, SidebarProps, SidebarNavEntry — no subpart
```

A **subpart** is a component whose only consumer is the compound it belongs to and which has no
meaning apart from it.

## The criterion is compound-and-subpart, not one-consumer

A generic primitive that happens to have one caller today — a `Logo`, an `Avatar`, a `Badge` —
keeps its own folder and its own export, because the next screen will call it.

This distinction is not theoretical: the first draft of this rule said "one consumer" and condemned
three primitives in the branch that motivated it.

## A barrel names what it exports

```typescript
// Wrong — publishes whatever the file happens to hold
export * from './Sidebar';

// Right
export { Sidebar } from './Sidebar';
export type { SidebarProps, SidebarNavEntry } from './Sidebar.types';
```

In practice `export *` published three types with no consumer anywhere.

## Shared state is a context in the compound's own folder

State the whole compound shares — whether the sidebar is collapsed, which tab is open — belongs to a
context in that compound's folder, **not** in `core/`. A compound owning its own context is the
ordinary React shape; a `core/` module for one component's concern inverts the layering. A subpart
reads that context instead of receiving the value through three hops.

A compound's context is **not** a store, and the client-state rules do not govern it.

## Types reach siblings directly

```typescript
// Wrong — imports the barrel this file is itself inside of
import type { SidebarNavEntry } from './index';

// Right
import type { SidebarNavEntry } from './SidebarNav.types';
```
<!-- base:end -->
