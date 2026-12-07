---
id: {bundle}
package: {source_root-relative path, e.g. apps/{bundle}}
profiles: [{stack profile ids; omit to inherit stack.md's}]
lifecycle: draft
---

# Bundle: {bundle}

{One paragraph: what this bundle exposes, and to whom. The file is named
{bundle}.{type}.bundle.md, type one of api · cli · sdk · library. In a cli bundle,
every entry is one action followed by its command: `- [{action}](…) — {command}`.}

## Actions

- [{module}](../_modules/{module}/{module}.module.md) (whole module)
- [{module}::{entity}::{action}](../_modules/{module}/_domain/{entity}/{entity}.{action}.action.md)
