---
name: golden-test-runner
description: >-
  Mandatory verification pipeline for Hyperstack edits: typecheck, engine builds,
  determinism snapshots, SHA-256 checksums, contract validation, Go tests, and E2E CDP tests.
---

# Golden Test Runner & Verification Pipeline

Run these checks in order after any edit to parsers, engines, `.mx`/`.fx` specs, views, or Go packages, and block completion if any step drifts unexpectedly:

1. **Type Safety**:
   - `bun run typecheck` (`tsc --noEmit` must exit `0`).
2. **Deterministic Build & Artifact Sync**:
   - `bun run build` (regenerates `views/components-overview.html`, compiles all micro-engines + `dist/index.mjs`, normalizes source comments via `scripts/postbuild.ts`, compiles `public/styles/output.css`, copies `llms.txt` -> `public/` -> `dist/`).
   - If any of the 13 core micro-engine sizes change (`public/htmx-*.js`, `public/appz.js`), update exact byte counts and hashes in `docs/BENCHMARKS.mx`, `CHECKSUMS.sha256`, `README.md`, `README.mx`, and `llms.txt` in the same commit.
3. **Schema Contract & Checksum Snapshots**:
   - `bun run check:contracts` (verifies all `.mx` pipe tables + HTML attributes/tags across `views/*.html` against `schema/hyperstack.mx`).
   - `bun run scripts/verify-checksums.ts` (asserts exact SHA-256 hashes for shipped core bundles).
4. **Full Unit & Snapshot Suites**:
   - `bun test tests/` (`benchmarks.test.ts` checks deterministic `dist/api/erp-invoices.json` snapshot + exact engine sizes + `llms.txt` parity).
5. **Real Browser & Go Server Parity**:
   - `bun test --timeout 40000 ./e2e/htmx4-runtime.e2e.ts` (Chromium CDP verification).
   - Inside `go/`: `go vet ./...`, `go test -count=1 ./...`, `go build ./...`, plus root `go build -o hyperstack-server.exe server.go` (clean up untracked `.exe` before commit).
