---
name: grammar-spec-guard
description: >-
  Synchronization guard whenever adding, modifying, or deprecating any hx-*/hy-*
  directive, custom element, .mx grammar rule, or .fx policy key.
---

# Grammar & Spec Synchronization Guard

Never update just one copy of a Hyperstack language/directive contract. Any change to `hx-*`, `hy-*`, `<app-*>`, `<hx-*>`, `.mx`, or `.fx` syntax requires checking all 5 layers:

1. **Runtime Implementation & Typo Guard (`src/`)**:
   - Implement the actual DOM scanner / HTMX 4 extension (`htmx.registerExtension` with colon events `htmx:before:request`, `htmx:after:request`, `htmx:after:process`).
   - Register new `hx-*` attributes in `KNOWN_ATTRIBUTES` (`src/htmx-bolt.ts`) so `@diag HYPERSTACK-BOLT-005` never flags valid directives as hallucinations.
   - Verify zero `eval(` and zero `new Function(` anywhere in `src/`.
2. **Canonical Schema (`schema/hyperstack.mx`) & JSON Interop**:
   - Add or update rows in `schema/hyperstack.mx` (`@model DirectiveSpec` or `@model ElementSpec`, escaping `|` as `\|`).
   - Run `bun run scripts/check-contracts.ts --sync-json` to regenerate `schema/hyperstack.json`.
3. **Contract Linter & Type Definitions**:
   - Check `DYNAMIC_PREFIXES` in `scripts/check-contracts.ts` and TypeScript interfaces in `src/types.d.ts` and `src/index.ts`.
4. **Regression Tests (`tests/`)**:
   - Add direct unit tests covering valid parsing, edge cases, and error diagnostics (`HYPERSTACK-*` codes), plus contract parsing checks in `tests/contracts-mx.test.ts` if needed.
5. **Agent Docs & Truthful Status (`llms.txt`, `README.md`, `views/`)**:
   - Update only verified syntax/examples in `llms.txt`, `README.md`, and `views/components/*.html`. Never document unimplemented flags/attributes as live.
