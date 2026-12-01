---
profiles: [react]
---
# Stack

## Frontend

The app sends its token on every call, and renews it with `auth::session::renew`
before it expires.
