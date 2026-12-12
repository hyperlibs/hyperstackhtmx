---
name: pairwise-testing
description: >-
  Pairwise combinatorial test design across Hyperstack's HTMX 4 triggers, RBAC
  modifiers, offline/conflict modes, Go middlewares, and responsive device profiles.
---

# Pairwise Combinatorial Testing (PyPICT Pattern)

Avoid testing only "happy-path singletons." When writing E2E (`e2e/`) or unit (`tests/`, `go/hyperstack/*_test.go`) coverage, construct a pairwise covering array across interacting parameters:

1. **Client Directive & Connectivity Matrix**:
   - **Action**: `GET (hx-cache)` | `POST (mutation)` | `hx-prefetch` | `hx-state action`
   - **Connectivity**: `online` | `offline` | `drop-mid-request` | `409 Conflict`
   - **RBAC Modifier**: `hx-role.hide` | `hx-role.disable` | `hx-role.redact` | `hx-can`
   - **Header Sync**: `HX-Auth-Roles` | `HX-User-Roles` | `HX-Auth-Reset: true` | `HX-Invalidate`
2. **Go Server Middleware Matrix**:
   - **Auth State**: `guest` | `signed stateless cookie` | `revoked MemorySessionStore` | `tampered HMAC`
   - **Caller Type**: `direct browser GET` | `HTMX request (HX-Request: true)` | `API JSON (Accept: application/json)`
   - **CSRF State**: `valid cookie + X-CSRF-Token` | `valid cookie + _csrf form` | `missing/mismatched CSRF`
   - **Telemetry / Sticky**: `DNT: 0 + mobile CH` | `DNT: 1` | `forged __hs_node` | `consent=denied`
3. **Execution Rule**:
   - Every pair of values across interacting axes should appear in at least one test assertion without duplicating boilerplate — use table-driven tests (`for _, tc := range cases` in Go; `test.each` / loops in `bun:test`).
