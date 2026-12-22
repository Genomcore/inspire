<!-- base:start react/coding-standards/references/props-contracts.md sha256:9cb2f81607411ee98303bff70481e6517d9f38bb524aa8816328ecd541b9cded -->
# Props contracts — worked example

The types below are illustrative. Read the repository's own `*.types.ts` before copying a name.

## Every field `readonly`, arrays and records included

```typescript
interface SidebarNavProps {
  readonly sectionLabel: string;
  readonly entries: readonly SidebarNavEntry[];
}
```

The habit of leaving interface declarations unmarked comes from the Angular estate, where a model is
passed to a template rather than to a function. It does not survive here: a props object is exactly
the thing a component must not mutate.

## Why not `Readonly<Props>`

```typescript
// Wrong — shallow, and it applies at the signature
function SidebarNav({ entries }: Readonly<SidebarNavProps>) {}
```

`Readonly<T>` freezes the field and leaves the array mutable, so `entries.push(…)` still type-checks.
It also has to be remembered by **every** consumer, whereas `readonly` on the interface holds at the
declaration for every use of the type.

## Type only what the component implements

```typescript
// Wrong — inherits a wider contract and renders half of it
interface IconButtonProps extends ButtonProps {}

// Right — narrow to what this component actually renders
interface IconButtonProps {
  readonly emphasis: Extract<ButtonEmphasis, 'primary' | 'quiet'>;
  readonly size: ButtonSize;
  readonly icon: IconComponent;
  readonly label: string;
}
```

An `aria-*` attribute or a state member a component never renders is a promise to assistive
technology that nothing keeps — and it type-checks either way, so it is indistinguishable from a kept
promise until somebody reads the component. Where the wider contract has no implementation and no
ticket, it goes.

## State is one union, not a handful of booleans

```typescript
// Wrong — admits combinations that cannot happen, and combinations nobody handled
readonly isLoading: boolean;
readonly isDisabled: boolean;
readonly isError: boolean;

// Right
readonly state: InteractiveState;
```

## No `style`, no `className` on a shared component

Appearance is reached through `variant`, `size` and state props. This is what keeps the token layer
authoritative rather than advisory: a `className` escape hatch is where the hardcoded colour enters.
<!-- base:end -->
