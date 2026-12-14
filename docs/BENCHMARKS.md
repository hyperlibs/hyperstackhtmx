# Hyperstack Official Performance & Benchmark Suite

> Reproducible benchmark suite covering all **13 Hyperstack micro-engines** and the core reactive algorithms.
> Run it locally with `bun run benchmark` (see [How to Reproduce](#how-to-reproduce)).

---

## 1. Micro-Engine Payload Footprint

Measured from the shipped artifacts in `public/` on **2026-12-05** (Bun 1.3.4, Windows x64).
Raw and gzip figures below are exact byte counts, and `tests/benchmarks.test.ts` fails if this table drifts from the actual bundle sizes.

| Micro-Engine | Responsibility | Raw | Gzipped |
| :--- | :--- | ---: | ---: |
| **htmx-bolt.js** | Fine-grained signals, zero-eval parser, auto-fallback | 64,603 B | 21,645 B |
| **htmx-flash.js** | In-memory fuzzy search & TypedArray columnar queries | 10,563 B | 4,325 B |
| **htmx-form.js** | Declarative validation, optimistic UI & undo/redo | 10,769 B | 3,969 B |
| **htmx-vibe.js** | FLIP layout animation & damped-harmonic physics | 16,532 B | 6,013 B |
| **htmx-a11y.js** | Focus trap, roving tabindex & 2D matrix navigation | 6,245 B | 2,408 B |
| **htmx-virtual.js** | 1D/2D bi-directional viewport virtualization | 8,604 B | 2,673 B |
| **htmx-grid.js** | Data grid: column resize, reorder, `.fx`/`.mx` & CSV export | 32,058 B | 10,114 B |
| **htmx-calc.js** | Reactive formula engine & Kahn DAG topological sort | 8,211 B | 3,195 B |
| **htmx-offline.js** | IndexedDB offline cache & 409 conflict resolution | 13,854 B | 4,594 B |
| **htmx-devtools.js** | Signal graph inspector & `@diag` telemetry | 19,067 B | 6,218 B |
| **htmx-canvas.js** | Spatial node diagram engine | 10,271 B | 4,061 B |
| **htmx-sim.js** | Kinetic particle physics, swarm boids & 2D simulation | 13,537 B | 4,849 B |
| **appz.js** | App shell, `app-seg`/`app-layer` stacking, hardware bridge | 21,933 B | 7,709 B |
| **TOTAL (13 engines)** | **Complete full-stack frontend capability** | **236,247 B** | **81,773 B** |

The gzip total is the sum of the per-file gzip figures, which is the honest number because engines are served as separate requests. The CI bundle budget in `.github/workflows/ci.yml` enforces a **350,000 B** ceiling on the uncompressed `public/htmx-*.js` + `public/appz.js` total; the current total is **236,247 B** (~67.5% of budget).

*For comparison, `react-dom` alone is ~130 KB raw / ~42 KB gzip — before any state management library (Zustand/Redux), router, component primitives, physics, or virtualized grid is added.*

---

## 2. Core Algorithmic Benchmarks

Representative single run of `bun run benchmark` on the machine noted above. **Timings are machine- and load-dependent and swing noticeably between runs** — three consecutive runs of the parser benchmark here measured 1,575 / 2,345 / 3,603 expressions per second. Treat these as order-of-magnitude figures, not guarantees. The bundle sizes in §1, by contrast, are exact and enforced by CI.

### A. 2D Coordinate Sparse Matrix
- **Benchmark**: 10,000 coordinate-keyed cell writes (O(1)) on a live 100×100 tick grid.
- **Latency**: **23.41 ms** total (~0.0023 ms per cell mutation)
- **Throughput**: **~427,000 writes / second** (observed range 427k–724k across runs)

### B. In-Memory Columnar Search (TypedArray Indexing)
- **Benchmark**: 1,000 range-filter queries across a 10,000-row columnar store.
- **Latency**: **0.1461 ms** average query latency
- **Throughput**: **~6,800 multi-column queries / second** (3,220 matches per query)

### C. Kahn's DAG Formula Topological Sort
- **Benchmark**: Evaluating a 500-level deep chained formula dependency graph (A1 = 100, A*n* = A*n-1* × 1.05).
- **Latency**: **0.15 ms** total cascade evaluation
- Circular dependencies are detected and surfaced as `#CYCLE!` rather than recursing.

### D. Zero-Eval Recursive Descent Parser Throughput
- **Benchmark**: 10,000 complex array `.reduce()` arrow closures plus arithmetic expressions, evaluated under strict CSP without `new Function()`.
- **Throughput**: **2,345 expressions / second** on this run (observed range 1,575–3,603)

### E. Heap Footprint (Sparse Signal Cells)
- **Benchmark**: 20,000 coordinate-keyed signal cells over a 50,000 × 50 matrix.
- **Heap delta**: **~5,317 KB** for 20,000 cells (**~266 bytes per cell**)
- Each cell stores an object (`{ value, timestamp }`), which dominates the per-cell cost; the coordinate index itself stays sparse and allocation-free.

---

## How to Reproduce

```bash
bun run build       # rebuild engines, ESM bundle, CSS and static pages
bun run benchmark   # run the full suite above
bun test tests/     # includes the doc-vs-artifact size drift check
```

## 3. Hyperstack + Go Full-Stack Measurement (`bun run benchmark:compare`)

Reproducible local measurements on built `public/` artifacts + compiled standalone Go binary (`go build -o hyperstack-server.exe server.go` with `//go:embed public views` executed in `os.tmpdir()` with zero disk assets):

| Stack / Metric | Hyperstack + Go (`v1.2.0`) | Published TanStack Start Baseline |
| --- | --- | --- |
| Minimal Reactive Starter Payload (gzip) | **35,192 B (34.37 KiB)** (`htmx.min.js` + `htmx-bolt.js`) | ~100–116 KiB gzipped minimal starter |
| ERP Offline + Grid + Form Core Payload (gzip) | **53,869 B (52.61 KiB)** (`htmx.min.js` + Bolt/Form/Offline/Grid) | ~100–116 KiB + external grid/query/form libs |
| All 13 Core Engines Combined (gzip) | **81,773 B (79.86 KiB)** (236,247 B raw) | Requires separate router/VDOM/UI packages |
| Go `//go:embed` Binary Serving (temp dir) | **p50 = 1.88 ms / p95 = 6.75 ms** (200 sequential reqs) | Node/SSR worker required |
