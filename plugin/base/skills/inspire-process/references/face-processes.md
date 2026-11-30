# Face processes

A face process runs inside one application, with nobody behind it: it renews a
session, sends the person to sign-in when the session ends, warns before an
inactivity limit. Its face's toolchain builds and tests it. This file holds what a
face process may write beyond a module or global process.

## Triggers

A face process takes any trigger a process takes, and three more. Each is one
sentence in `## Trigger`, in the form below, so the review and the tests can read it.

| Trigger | Form | Example |
|---|---|---|
| A time relative to a store key | ``{n} {unit} before store `k` `` or ``after store `k` `` | ``1 minute before store `expiresAt`.`` |
| A call refused with an error class | ``A call refused as `{class}`.`` | ``A call refused as `unauthenticated`.`` |
| A call refused with an error code | ``A call refused with `{code}`.`` | ``A call refused with `token_expired`.`` |
| The person's inactivity | ``The person inactive for {n} {unit}.`` | `The person inactive for 14 minutes.` |

- `{unit}` is `second`, `minute`, `hour` or `day`, singular or plural.
- A relative time names a key of the face's store whose value is a time.
- `{class}` is one of the store's error classes: `unauthenticated`, `forbidden`,
  `not-found`, `unavailable` or `other`. `{code}` is an error code an action
  declares.
- Inactivity is time with no input from the person in any tab of the face.

## Steps

A face process step may do what a module process step cannot. A step that does
only these may link no action, and the process then needs no `## Requires`.

| Form | Means |
|---|---|
| ``set store `k` `` | key `k` becomes the output of the action the step calls |
| ``set store `k` from `f` `` | key `k` becomes field `f` of that output |
| ``clear store `k` `` | key `k` becomes empty |
| `→ [{face}.{slug}]({path})` | the face opens that screen |
| `→ [{face}.{slug}]({path}) with return` | the face opens that screen and keeps the screen the person was on, which the person goes back to once the target screen succeeds |
| `show [{name}]({path})` | the face shows that component of the design system, a dialog or a banner |
| `retry the call` | the refused call is sent again, once; only with a refused-call trigger |
| `in every tab` | at the end of a step: every open tab of the face does the step |

Every key a step sets or clears, and the key a relative trigger names, is a key of
the face's store. A screen a step opens is a screen of the same face.

## Runs

`## Runs` comes after `## Trigger` and holds one value:

| Value | Means |
|---|---|
| `once per tab` | each open tab runs its own copy |
| `once per device` | one tab runs it at a time, for every tab of the face on that device |

A process that renews a session runs `once per device`: two tabs that renew at
once present the same refresh token twice, and a spent refresh token presented
again ends the whole session. No module or global process has `## Runs`.

## Example: when the session ends

Three behaviours every face with a short-lived session needs, as face processes of
a face `portal` whose store keeps `expiresAt`:

| Process | Trigger | Runs | Steps |
|---|---|---|---|
| `portal.renew-before-expiry` | ``1 minute before store `expiresAt`.`` | `once per device` | call `auth::session::renew` and ``set store `expiresAt` from `expires_at` in every tab`` |
| `portal.renew-on-expired` | ``A call refused with `token_expired`.`` | `once per device` | call `auth::session::renew` and ``set store `expiresAt` from `expires_at` ``; `retry the call` |
| `portal.sign-in-on-session-end` | ``A call refused as `unauthenticated`.`` | `once per tab` | ``clear store `expiresAt` in every tab``; `→ [portal.sign-in](…) with return` |
| `portal.idle-warning` | `The person inactive for 14 minutes.` | `once per device` | `show [session-warning](…) in every tab` |
| `portal.idle-sign-out` | `The person inactive for 15 minutes.` | `once per device` | call `auth::session::end`; ``clear store `expiresAt` in every tab``; `→ [portal.sign-in](…) with return` |

A refused renewal answers `unauthenticated`, so `portal.sign-in-on-session-end`
covers it. A process has exactly one trigger, so renewal is two processes.

`## STO4: On error` of the store still sets what a failed **load** does. A refused
dispatch follows its own `On error` cell; behaviour for every refused call belongs
in a face process like the ones above.

## Not in `stack.md`

A sentence in `00_bootstrap/stack.md` outside `## Bindings` is no claim: no unit is
told to read it, and nothing builds or tests it. Write a behaviour there as a face
process instead. The review warns when `stack.md` names an action outside
`## Bindings` (`stack-prose`).

## How it is tested

Each trigger runs against something the test controls: a relative time and
inactivity against a fake clock, a refused call against a stubbed response with
that class or code. The face's stack skill says how, in its `## Processes`
section.
