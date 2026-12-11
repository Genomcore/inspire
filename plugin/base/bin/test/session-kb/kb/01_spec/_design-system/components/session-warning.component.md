---
id: session-warning
---

# Component: session-warning

**Purpose:** tells the person the session is about to end.
**State:** to-extract

A dialog that tells the person the session is about to end for inactivity, and lets them stay signed in.

## Structure

1. The message, with the time left.
2. The button that keeps the session open.

## API / Slots

| Prop / slot | What it carries |
|---|---|
| `seconds-left` | the time before the session ends |
| `on-stay` | the handler the button calls |
