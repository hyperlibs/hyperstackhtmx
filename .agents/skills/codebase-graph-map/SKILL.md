---
name: codebase-graph-map
description: >-
  Structural knowledge map of Hyperstack's runtime engines, schemas, Go modules,
  static build graph, and verification gates to locate dependencies without blind scans.
---

# Hyperstack Codebase Dependency & Impact Map

Use this architectural map to trace blast radius before modifying any subsystem:

## Core Graph Edges
- **Client Runtime Kernels (`src/*.ts` -> `public/*.js` + `dist/*.js`)**:
  - Core Engine Hub: `src/index.ts` -> exports 15 runtime modules (13 frozen core engines + `hy-hook` + `hx-users`), compiled individually to IIFE via `package.json` `build:engines` and ESM to `dist/index.mjs`.
  - Freeze-Guarded Core 13: `public/htmx-*.js` + `public/appz.js` -> checked byte-for-byte by `tests/benchmarks.test.ts` against `docs/BENCHMARKS.mx`, `CHECKSUMS.sha256`, `README.md`, and `llms.txt` (`<350KB` ceiling in `.github/workflows/ci.yml`).
  - Style & UIKit Pipeline: `styles/hyperstack.vss` + `styles/tailwind.vss` -> compiled by `src/vss-compiler.ts` into `public/styles/vss-generated.css` + `public/styles/output.css`; `/vibe/uikit/` showcase + `go/components/vibe_uikit.go`.
  - Extensions: `src/hy-hook.ts` -> `public/hy-hook.js`; `src/hx-users.ts` + `src/hx-users.fx` -> `public/hx-users.js` + `public/hx-users.fx` (copied via `scripts/postbuild.ts`).
- **Schema & Static Contract Validator**:
  - Canonical truth: `schema/hyperstack.mx` -> projected to `schema/hyperstack.json` (`bun run scripts/check-contracts.ts --sync-json`).
  - Validated inputs: all `views/**/*.html` and `docs/**/*.mx` (`bun run check:contracts`).
  - Docs parity: `llms.txt` -> copied identically to `public/llms.txt` and `dist/llms.txt` during `scripts/build-static.ts`.
- **Go Full-Stack SDK & UI DSL (`go/`)**:
  - `go/hyperstack/`: `hyperstack.go` (App, mux, SSE Channel), `routes.go` (`Group`, `Param`, `Query`, `BindForm`, `Page`, `RequireAuth`, `Routes`), `auth.go` (`SessionManager`, `MemorySessionStore`, `MountAuth`), `users.go` (`UsersHub`, `UsersMiddleware`, `MountUsers`, `ClassifyClient`), `middleware.go` (`SessionAuthMiddleware`, `RequireRole`, `RequirePermission`, `CSRFMiddleware`, `IdempotencyMiddleware`), `fragments.go`, `embed.go`.
  - `go/components/`: partial HTML component DSL + `metatext.go`, `metagrid.go`, `hy_hook.go`, `pgx.go`, `pgx_hud.go`, `appz.go`, `bio.go`.
- **Dual Dev Servers & Static Cloudflare Worker**:
  - `server.ts` (Bun SSR/dev server on port `3000`) & `server.go` (`//go:embed public views` standalone server) MUST match routes and trailing-slash normalization.
  - `scripts/build-static.ts` -> generates `./dist` deployed via `wrangler.toml` + `worker.ts` + `.github/workflows/deploy-cloudflare.yml`.
