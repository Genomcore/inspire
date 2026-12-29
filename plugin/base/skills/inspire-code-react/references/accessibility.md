<!-- base:start react/coding-standards/references/accessibility.md sha256:9e54f05e25c55aa65741f5841cf69b2e5c4d4b50d49e01f17b2983c7028f7ee4 -->
# Accessibility — worked examples

Semantic HTML first: a native element brings its role, keyboard behaviour and announcement for free.
ARIA is for what HTML cannot express, never a substitute for the right element.

## Structure

- **Headings** go `h1` → `h2` → `h3` without skipping a level, and a page has one `<h1>`. A screen
  reader user navigates by them.
- **Landmarks** — `<main>`, `<nav>`, `<header>`, `<footer>`, a `<section>` with a heading — let a user
  jump between regions.
- **Collections** are `<ul>/<li>`, **key-value pairs** are `<dl>/<dt>/<dd>`, and every table header
  `<th>` has a `scope`.

```tsx
// Wrong — a screen reader reads the values without their labels
<div><div>Email</div><div>{user.email}</div></div>

// Right
<dl><dt>Email</dt><dd>{user.email}</dd></dl>
```

## Forms

- Every input has an associated `<label>`. A placeholder is **not** a label — it disappears on typing
  and is not reliably announced.
- A validation error is announced (`aria-describedby` to the message, `aria-invalid` on the field)
  and does not rely on colour alone.

## Interactive elements

- Nothing clickable is a `<div>` or `<span>`: use `<button>` for actions and `<a href>` for
  navigation, so keyboard and screen reader work without extra code.
- A **modal** traps focus while open and returns it to the element that opened it when it closes.
- **Overlays** — popovers, menus, hover cards — open by keyboard and touch, not only on hover; close on
  Escape; and return focus to their trigger. A `role="tooltip"` is text only: it never holds links or
  buttons, because it cannot receive focus. Interactive content needs a popover or a dialog instead.

## Perception

- Information is never conveyed by **colour alone** — pair it with text, an icon or a shape.
- Animations respect **`prefers-reduced-motion`**: offer a reduced or static alternative.
<!-- base:end -->
