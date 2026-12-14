# hyperstackhtmx — The HTMX Platform for Go, Rust, Python & .NET

<div align="center">
  <p><strong>A hyperreactive, lean, hypermedia-first frontend platform built natively on HTMX 4 for backend engineers and AI agent swarms.</strong></p>
  <p><em>Zero Virtual DOM. Zero Hydration Mismatches. Zero Node/NPM build step for app users (maintainer builds use Bun &amp; Go).</em></p>
  <p>
    <a href="https://github.com/hyperlibs/hyperstackhtmx/actions/workflows/ci.yml"><img src="https://github.com/hyperlibs/hyperstackhtmx/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
    <a href="CHANGELOG.mx"><img src="https://img.shields.io/badge/release-v1.2.0-blue?style=flat-square" alt="Release"></a>
    <a href="https://unpkg.com/htmx.org@4.0.0/"><img src="https://img.shields.io/badge/htmx-4.0.0_core-black?style=flat-square&logo=htmx" alt="HTMX 4 Core"></a>
    <a href="https://www.hyperstackhtmx.org"><img src="https://img.shields.io/badge/Cloudflare-Live_Deployment-F38020?logo=cloudflare&style=flat-square" alt="Cloudflare Deployment"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-purple?style=flat-square" alt="License"></a>
    <a href="CHECKSUMS.sha256"><img src="https://img.shields.io/badge/SHA--256-13%2F13_Verified-emerald?style=flat-square" alt="Checksums"></a>
  </p>
  <p>
    <a href="https://www.hyperstackhtmx.org/demo/"><strong>⚡ Live Demos (www.hyperstackhtmx.org)</strong></a> &nbsp;•&nbsp; 
    <a href="https://www.hyperstackhtmx.org/vibe/uikit/"><strong>✨ Vibe UIKit (.vss)</strong></a> &nbsp;•&nbsp; 
    <a href="https://www.hyperstackhtmx.org/demo/mobile/"><strong>📱 AppzOS Mobile Simulator</strong></a> &nbsp;•&nbsp; 
    <a href="https://www.hyperstackhtmx.org/docs/"><strong>📖 Documentation</strong></a> &nbsp;•&nbsp; 
    <a href="README.mx"><strong>📄 Agent .mx</strong></a> &nbsp;•&nbsp; 
    <a href="https://github.com/hyperlibs/hyperstackhtmx"><strong>⭐ GitHub</strong></a>
  </p>
</div>

---

> [!IMPORTANT]
> ### 📢 The Modern Web Without JavaScript Fatigue
> **Skip Complex JS. Avoid Node.js Bloat. Build with hyperstackhtmx.**  
> The web was meant to be simple. While single-page apps (SPAs) introduced 500MB `node_modules`, fragile build steps, and hydration mismatches, **hyperstackhtmx** delivers a hyperreactive, zero-build platform that puts power back into your backend. 
> 
> Built on top of **HTMX 4**, `hyperstackhtmx` combines the simplicity of declarative hypermedia with fine-grained signal reactivity, sub-millisecond in-memory columnar search, real-time webhooks, and an enterprise component catalog. Whether you write **Python, Go, C# (.NET), Rust, PHP, or Java**, `hyperstackhtmx` lets you build high-performance, interactive user interfaces directly from your server with zero client-side glue code.

---

## ⚡ The Foundation: Native HTMX 4 Core & Extension Suite

Hyperstack uses the official **HTMX 4** (`4.0.0`) runtime as its underlying hypermedia engine. HTMX 4 introduces a modern fetch-based core, native DOM tree reconciliation, and enhanced security primitives:

| Extension / Module | Distribution Path | Purpose & Capability |
|---|---|---|
| **HTMX 4 Core** | `public/vendor/htmx.min.js` | Modern `fetch()` request pipeline, OOB fragment swaps, history, and DOM events. |
| **`hx-csp`** | `public/vendor/hx-csp.min.js` | Strict Content Security Policy (Level 3) enforcement with zero `eval()` or `new Function()`. |
| **`hx-live`** | `public/vendor/hx-live.min.js` | DOM-based live reactivity and fine-grained DOM state synchronization. |
| **`htmx-4`** (native) | `public/vendor/htmx.min.js` | Native HTMX 4 core (`htmx.registerExtension` + colon events `htmx:after:process`, `htmx:after:request`, `htmx:response:error`). Zero HTMX 2 or Alpine legacy shims. |

---

## 🪝 Hyperhooks (`hy-hook`) — Real-Time Hypermedia Webhooks & Streaming

Hyperstack introduces **Hyperhooks (`hy-hook`)**, a declarative hypermedia protocol for real-time webhooks, SSE, and cross-tab `BroadcastChannel` event meshes:

- **Declarative Wire Subscriptions**: Connect any HTML container to live server webhooks with zero custom JavaScript:
  ```html
  <div hy-hook="orders:update"
       hy-topic="orders"
       hy-swap="beforeend"
       hy-target="#order-list">
    <div id="order-list" class="divide-y"></div>
  </div>
  ```
- **Resilient Mesh Transport**: Connects over Server-Sent Events (SSE) and `BroadcastChannel` cross-tab sync natively.
- **Binary Frame Helpers & Go Broker**: Compact binary encode/decode helpers (`encodeFrame` / `decodeFrame`) plus native Go SSE broker via `components.HyHook(...)` and `components.GlobalHyperHookBroker` in `go/components/hy_hook.go`.

---

## 📱 `appz` — 4-Layer Mobile OS & Spatial Gaming Stack

For mobile web apps, embedded screens, POS terminals, and spatial gaming HUDs, `hyperstackhtmx` provides the standardized **`appz`** custom elements:

- **`<app-shellui>`**: The top-level mobile/game application shell container.
- **`<app-bar>`**: Top application header with leading navigation, titles, and trailing action slots.
- **`<app-seg id="segN">`**: Independent scrollable or spatial viewport segments.
- **`<app-layer level="0..9">`**: **Photoshop-style 0–9 Z-index layer stacking**:
  - `level="0"`: Base background canvas / content feed.
  - `level="1"`: Overlapping cards / floating HUD panels.
  - `level="2..8"`: Secondary floating badges / contextual controls.
  - `level="9"`: Topmost overlay / alert / dynamic action button.
- **`<app-navbar>`**: Bottom navigation with `mode="float|sticky|hidden"` and `behavior="hide-on-scroll"`.
- **`<app-bottom-sheet>`**: Spring-animated modal bottom sheet (`$appz.sheet('#id')`).
- **`<app-joystick>`**: Virtual twin-stick HUD controller for mobile games and robotics.

---

## ⚡ The Equation

```text
Hyperstack = HTMX 4 (Modern DOM & Fetch Hypermedia Core)
       + Bolt (Signal-Based Reactive State & 2D Sparse Matrix)
       + Flash (In-Memory Typo-Tolerant Search & Columnar Store)
       + Form (Declarative Validation & Cell Transaction Rollbacks)
       + Virtual (Bi-Directional 2D Scroller with Pinned Columns)
       + Calc (Topological Formula DAG & Cycle Detection)
       + Vibe (60fps Spring Physics & FLIP Layout Animations)
       + A11y (WAI-ARIA Focus Trapping & 2D Matrix Nav)
       + Sim (Particle Kinetics, Boids Flocking & Conway Life)
       + Offline (IndexedDB Mutation Queues & Auto-Sync)
       + Canvas (Layer-Indexed Spatial Node Graphs & Live Béziers)
       + DevTools (Telemetry Bridge, Real-Time Signal HUD & @diag)
       + Appz (4-Layer Mobile OS, Photoshop 0–9 Layers & Hardware Bridge)
       + Hy-Hook (Hypermedia Webhooks & Cross-Tab SSE Streaming)
       + HxUsers (Go /auth/* Sessions, Sticky Cookies & Offline Beacons)
       + 167 Native UI Components (+ 6 Guides, 57 Mapped Go DSL Constructors)
```

---

## 📦 The 13 Core Micro-Engines (81.21 KiB Gzipped Total) + `hy-hook` & `hx-users`

> Sizes below are exact gzipped bytes of the 13 core bundles and are enforced by `tests/benchmarks.test.ts`; see [docs/BENCHMARKS.mx](docs/BENCHMARKS.mx) for the full raw/gzip table and methodology. `hy-hook.js` (`src/hy-hook.ts`) and `hx-users.js` (`src/hx-users.ts` + `src/hx-users.fx`) ship alongside them as optional full-stack extensions.

| Engine | Source (`src/`) | Distribution (`public/`) | Size (Gzipped) | Mathematical & Algorithmic Foundation | Capabilities |
|---|---|---|---|---|---|
| **⚡ Bolt** | `htmx-bolt.ts` | `htmx-bolt.js` | 21.38 KB | $O(1)$ coordinate-keyed sparse matrix & microtask batching | Signals, dependency tracking via deep Proxies, computed properties, `$store`, `$sheet`/`$theme`, `HxBolt.matrix`, 120 FPS ticker, zero-eval safe evaluator. |
| **🔍 Flash** | `htmx-flash.ts` | `htmx-flash.js` | 4.22 KB | TypedArray columnar indexing & bitmask query filters | In-memory fuzzy search (`hx-flash-search`), JSON + `.mx` table ingestion, multi-column filters, TypedArray columnar store (`createColumnStore`). |
| **🪟 Virtual** | `htmx-virtual.ts` | `htmx-virtual.js` | 2.61 KB | $O(1)$ spatial slicing & binary row-height bisecting | Bi-directional 2D windowing virtualization with pinned rows/columns for million-row tables. |
| **📊 Calc** | `htmx-calc.ts` | `htmx-calc.js` | 3.12 KB | Kahn's algorithm topological DAG sort & cycle detection | Reactive formula DAG engine with coordinate references (`A1`, `SUM(A1:B10)`), zero-eval AST math, and `#CYCLE!` detection. |
| **📝 Form** | `htmx-form.ts` | `htmx-form.js` | 3.88 KB | Deterministic finite-state machine (FSM) validation | Declarative validation (`hx-validate="required\|email"`), optimistic cell transactions with undo/redo (`Ctrl+Z`). |
| **🌊 Vibe** | `htmx-vibe.ts` | `htmx-vibe.js` | 6.98 KB | Damped harmonic oscillator kinematics & GPU CSS-var shaders | FLIP layout animations, spring physics (`SpringSolver`), `.vss` Glass/Neo/Clay/Obsidian pointer shaders (`hx-vss`, `hx-vibe="spotlight tilt ripple"`), `$sheet`, `hx-component`. |
| **📋 Grid** | `htmx-grid.ts` | `htmx-grid.js` | 9.88 KB | Frozen-pane offset math over virtualized column indices | Enterprise data grid & MetaGrid: column resize, drag reorder, pinned columns, CSV export, `.fx` policy URLs & `.mx` data sources. |
| **🧬 Sim** | `htmx-sim.ts` | `htmx-sim.js` | 4.74 KB | Particle physics, Boids Reynolds rules, 2D Barnes-Hut gravity | Swarm intelligence flocking, N-Body orbital dynamics, elastic momentum, 23/3 Conway Life, slime mould sensors. |
| **♿ A11y** | `htmx-a11y.ts` | `htmx-a11y.js` | 2.35 KB | WAI-ARIA roving coordinate space navigation | Modal focus trapping (`hx-trap-focus`), roving tabindex, 2D matrix navigation, Excel range selection. |
| **📶 Offline** | `htmx-offline.ts` | `htmx-offline.js` | 4.49 KB | FIFO transaction journal with exponential backoff | IndexedDB mutation queues with exponential retry backoff and online sync. |
| **🛠️ DevTools** | `htmx-devtools.ts` | `htmx-devtools.js` | 6.07 KB | Telemetry bridge & SARIF 2.1.0 diagnostic stream | Real-time signal inspector, swap latency timing metrics, `@diag` HUD. |
| **🖼️ Canvas** | `htmx-canvas.ts` | `htmx-canvas.js` | 3.97 KB | Layer-indexed spatial node graph with live connector routing | Draggable node diagrams, automatic connector/bézier routing between nodes, per-node layer resolution. |
| **📱 Appz** | `appz.ts` | `appz.js` | 7.53 KB | 0–9 Photoshop-style layer stack, viewport OS modes & coroutine channels | `app-shellui`, `app-bar`, `app-seg`, `app-layer`, `app-navbar`, bottom sheets, joystick HUD, haptics, hardware/network/battery bridge. |

---

## 🤖 AI-Agent Application Boundary & Hybrid `Hyperstack + Go` Stack

To ensure AI coding models never treat Hyperstack as a TypeScript SPA framework or import incompatible third-party UI kits:

- **App-Authoring Boundary**: Applications built on Hyperstack contain **ZERO `.ts` files**, **ZERO `.jsx`/`.tsx` files**, **ZERO JS build tools**, and **ZERO external component libraries** (no Shadcn, MUI, Chakra, or DaisyUI — compose strictly from Hyperstack's 167 native HTML UI components + 6 guides, MetaComponents, `.mx` state/schemas, and `.fx` policies/shaders).
- **Kernel-Only TypeScript**: `src/*.ts` files belong strictly to Core Kernel maintainers when browser low-level APIs (`Proxy`, `IndexedDB`, `navigator.locks`, `BroadcastChannel`, `requestAnimationFrame`, WebGL/Canvas, Service Worker) cannot be expressed in declarative HTML/`.fx`/`.mx`.
- **Hybrid `Hyperstack + Go` Backend (Bypassable)**: Go (`go/hyperstack` + `go/components`) is the predefined full-stack backend for routing (`app.Group`, `c.Page`), HMAC auth/RBAC/CSRF (`app.MountAuth`, `RequireAuth`), sticky cookies + analytics (`MountUsers`), SSE streaming, and `//go:embed` single-binary builds—yet 100% optional and bypassable with Python, PHP, .NET, Rust, Flutter, Swift, or any HTTP HTML server.

## ⚡ Verified Performance & Automated Benchmarks

Hyperstack includes an automated, reproducible benchmark suite (`bun run benchmark`) measuring real runtime throughput and payload efficiency. Full table, methodology and variance notes: [docs/BENCHMARKS.mx](docs/BENCHMARKS.mx).

- **Complete 13-Engine Suite**: **240,812 B raw / 83,159 B (81.21 KiB) gzipped** — smaller than a minimal Next.js (~90+ KB) or TanStack Start (~100–116+ KB) runtime before adding grid, formula, or offline libraries.
- **Atomic 2D Sparse Matrix**: **427,000+ cell writes / second** in $O(1)$ coordinate space.
- **In-Memory Columnar Search**: **0.146 ms query latency** across 10,000 rows.
- **DAG Topological Solver**: **0.15 ms cascade resolution** across 500-level formula dependencies.
- **Zero-`eval` Strict CSP Parser**: **1,500–3,600 complex expressions & arrow closures / second** with zero dynamic `eval()` or `new Function()` anywhere in shipped runtime bundles.
- **Automated Verification**: CI runs `bun run typecheck`, all engine builds, `bun run check:contracts`, `sha256sum -c CHECKSUMS.sha256`, the full `bun test` suite, and a 350,000 B uncompressed budget on Linux, macOS and Windows.

---

## ⚔️ Architecture & Capability Comparison: Hyperstack vs TanStack Start vs Next.js (React) vs SolidStart

> 📊 **Dedicated Live Comparisons**: [**Hyperformats: `.fx` & `.mx` vs `.js`/`.ts`/`.json`/`.toml`/`.proto`** (`/docs/hyperformats/`)](https://www.hyperstackhtmx.org/docs/hyperformats/) • [**Capabilities Deep Dive: hyperstackhtmx vs TanStack** (`/docs/vs-tanstack/`)](https://www.hyperstackhtmx.org/docs/vs-tanstack/) • [**All 167 Components: hyperstackhtmx vs Shadcn UI** (`/docs/components/`)](https://www.hyperstackhtmx.org/docs/components/)

| Capability / Criterion | **Hyperstack (`hyperstackhtmx`)** | **TanStack Start** | **Next.js (React)** | **SolidStart** |
|---|---|---|---|---|
| **Client Build Pipeline** | **None for app users** — drop in vendored `<script>` tags | Vite / Rolldown + 5-phase RSC pipeline + route tree gen | Webpack / Turbopack + RSC bundler | Vinxi / Vite + Nitro |
| **Core Runtime Footprint** | **81.21 KiB gzip** (all 13 core engines combined; 34.61 KiB starter w/ HTMX 4 + Bolt) | ~100–116 KB+ gzip minimal React Start app | ~90 KB+ gzip React + Next runtime | ~15–25 KB gzip core, grows with kits |
| **State & Reactivity Model** | Server HTML + fine-grained `HxBolt` signals (`hx-state`) | Client VDOM + TanStack Query/Router/Store | React VDOM + RSC + client hooks | Fine-grained signals + client hydration |
| **High-Density Data & Formulas** | Built-in `HxVirtual` (2D), `HxFlash` (ColumnStore), `HxCalc` (DAG), `<meta-grid>` | Headless TanStack Table + Virtual (BYO markup & formula engine) | Bring your own (AG Grid / TanStack) | Bring your own |
| **Real-Time Streaming** | Declarative `hy-hook` (SSE + `BroadcastChannel` + binary helpers) | Custom SSE/WS + Query invalidation | Custom WS/SSE or RSC streaming | Custom WS/SSE |
| **Offline Mutation Sync** | Built-in `htmx-offline.js` (IndexedDB queue, exponential backoff, 409 conflict hook) | Manual Query persistence / custom sync | Manual SW + IndexedDB | Manual SW + IndexedDB |
| **Backend Freedom & Concurrency** | **Any backend** (Go, Rust, Python, .NET, PHP) — no server-side Node SSR CPU tax | Node/Nitro (or Vite adapter + `nodejs_compat`) | Node.js / Edge JS runtime | Node / Nitro |
| **AI Agent Error Surface** | Deterministic `hx-*` grammar + `@diag` SARIF 2.1.0 + `llms.txt` | Strong end-to-end TypeScript types (conceded advantage) | Huge training corpus, high hook/RSC churn | Smaller training corpus, TS types |
| **Custom Markup Freedom** | Structured primitives + Tailwind utilities | **100% headless control** (conceded advantage) | **100% component control** | **100% component control** |

> [!NOTE]
> **Integrated `go/hyperstack` Routing, Auth & Bypassable Persistence:** Hyperstack provides a predefined, zero-dependency Go full-stack layer (`go/hyperstack` — router, scoped middleware, CSRF cookies, signed `/auth/*` HMAC sessions, `/users/*` sticky-session & beacon tracking) so teams can ship single-binary apps immediately, while remaining 100% bypassable by Python, Rust, .NET, PHP, or Bun. Client-side auth & identity visibility binds declaratively via `HX-User-Roles` / `HX-Auth-Roles` / `HX-Auth-Permissions` response headers alongside `hx-users.js` + `hx-users.fx`, while offline mutations & columnar search run via `HxFlash` and `htmx-offline.js`.

---

## 🏗️ Core Full-Stack Offline & Contract Infrastructure

Every core pillar below ships ready in `hyperstackhtmx`:
1. **Service Worker + `manifest.json` App-Shell**: Precached static assets (`public/sw.js`), offline navigation fallback, and versioned cache invalidation paired with `htmx-offline.js` IndexedDB SWR caching (`htmlCache`) + FIFO mutation replay (`navigator.locks` + HTTP `409` conflict hook).
2. **Declarative Formats (`.fx` & `.mx`) + Schema Linter (`bun run check:contracts`)**: Author zero-eval policies in `.fx` (`hx-users.fx`, `hx-fx="/orders.fx"`) and schemas, configs, state tables, and `text/mx` endpoints in `.mx`, validated at build time against `schema/hyperstack.mx` (see `/docs/hyperformats/`).
3. **Real-Time Streaming Mesh (`hy-hook`)**: Declarative SSE + `BroadcastChannel` multi-tab DOM patching with binary frame helpers (`HyperFrameCodec`) backed by Go's `GlobalHyperHookBroker`.
4. **Single-Binary Go `//go:embed` Distribution**: Embed `public/`, `views/`, and `schema/` directly into `server.go` for standalone offline/edge binary deployment (`hyperstack-server`).

---

## 🎮 Reference Implementations (Flagship Suites)

Experience complete, production-grade applications built with zero React/Node runtime:

> [!TIP]
> **⚡ Live Cloudflare Deployment**: [www.hyperstackhtmx.org/demo/](https://www.hyperstackhtmx.org/demo/)  
> **💻 Instant Local Run**: `bun run dev` (or `go run server.go` $\to$ `http://localhost:3000/demo/`).  
> **🚀 Deploy to Cloudflare**: `bun run deploy:pages` (or `bun run deploy:worker`).

| Flagship Demo | Live Cloudflare URL | Source View | Capabilities Demonstrated | Stack / Engines |
| :--- | :--- | :--- | :--- | :--- |
| **🎯 Verifiable Demos Hub** | [**/demo/**](https://www.hyperstackhtmx.org/demo/) | [`views/demos-hub.html`](views/demos-hub.html) | Master index of live interactive previews, stress tests, and showcases. | All Micro-Engines |
| **📱 AppzOS Mobile Simulator** | [**/demo/mobile/**](https://www.hyperstackhtmx.org/demo/mobile/) | [`views/app-mobile.html`](views/app-mobile.html) | 8 ergonomic mobile/tablet/TV viewports, Photoshop-style 0-9 layer stacking, coroutines, and haptics. | `appz.js`, `HxBolt`, `HxVibe` |
| **📊 HyperAdmin Dashboard** | [**/demo/tailadmin/**](https://www.hyperstackhtmx.org/demo/tailadmin/) | [`views/app-tailadmin.html`](views/app-tailadmin.html) | 100% pure Hyperstack enterprise admin panel with dynamic sales/profit analytics, dark/light theme, and reactive sidebar. | `HxBolt`, `HxFlash`, `HxVibe` |
| **🏢 Enterprise HyperERP** | [**/demo/erp/**](https://www.hyperstackhtmx.org/demo/erp/) | [`views/app-erp.html`](views/app-erp.html) | 10,000+ virtualized rows, zero-latency in-memory fuzzy search, and multi-tier analytics. | `HxVirtual`, `HxFlash`, `HxGrid` |
| **📈 HyperSheet Spreadsheet** | [**/demo/hypersheet/**](https://www.hyperstackhtmx.org/demo/hypersheet/) | [`views/app-hypersheet.html`](views/app-hypersheet.html) | 2D reactive spreadsheet with topological formula DAGs, coordinate resolution (`SUM(A1:B5)`), cycle detection, and roving 2D tabindex. | `HxCalc`, `HxA11y`, `HxBolt.matrix` |
| **🌌 Cosmic 3D Universe** | [**/demo/universe/**](https://www.hyperstackhtmx.org/demo/universe/) | [`views/app-universe.html`](views/app-universe.html) | Autonomous procedural universe viewport with domain-warped solar convection shaders and relativistic accretion disk simulations. | `HxBolt`, `HxSim`, `HxVibe` |

---

## 🔬 10 Research & Industrial Design Blocks

Hyperstack includes 10 domain-specific, zero-dependency engineering workstations built for specialized industries:

| Block Component | Source | Target Domain | Key Capabilities |
|---|---|---|---|
| **Pathology Lab** | [`views/components/block-pathology-lab.html`](views/components/block-pathology-lab.html) | Histopathology & Oncology | Whole-slide gigapixel pyramid viewer, stain normalization, tumor cellularity scoring. |
| **Radiology DICOM** | [`views/components/block-radiology-dicom.html`](views/components/block-radiology-dicom.html) | Medical Imaging & RECIST 1.1 | Multi-planar CT/MRI reconstruction, Hounsfield windowing, lesion measurement. |
| **CRISPR Studio** | [`views/components/block-crispr-studio.html`](views/components/block-crispr-studio.html) | Gene Editing & Genomics | sgRNA on/off-target scoring (CFD/Hsu), PAM recognition, cleavage visualization. |
| **Genomic Map** | [`views/components/block-genomic-map.html`](views/components/block-genomic-map.html) | Bioinformatics | Multi-track chromosome browser, cytoband rendering, VCF variant density heatmaps. |
| **Biology Atlas** | [`views/components/block-biology-atlas.html`](views/components/block-biology-atlas.html) | Single-Cell Transcriptomics | UMAP/t-SNE cell cluster projections, gene expression overlays, cell-type clustering. |
| **Civil Architect** | [`views/components/block-civil-architect.html`](views/components/block-civil-architect.html) | Structural & BIM CAD | IFC/BIM element hierarchy, finite element stress heatmaps, deflection diagrams. |
| **Marine Navigation** | [`views/components/block-marine-navigation.html`](views/components/block-marine-navigation.html) | Maritime Telemetry | ECDIS nautical chart plotter, AIS vessel tracking, radar sweep overlays. |
| **Precision Agriculture** | [`views/components/block-agriculture-precision.html`](views/components/block-agriculture-precision.html) | Agronomy & Remote Sensing | Multi-spectral NDVI satellite heatmaps, soil moisture grids, variable-rate fertilizer zones. |
| **Energy SCADA** | [`views/components/block-energy-scada.html`](views/components/block-energy-scada.html) | Industrial IoT & Smart Grids | Substation single-line diagrams (SLD), busbar voltage telemetry, breaker trip commands. |
| **Semiconductor PCB** | [`views/components/block-pcb-semiconductor.html`](views/components/block-pcb-semiconductor.html) | Electronics & EDA CAD | Multi-layer Gerber viewer (copper, silkscreen, solder mask), DRC netlist inspector. |

---

## 🧩 MetaComponents — High-Density Primitives for ERP & Data Systems

Standard web components typically display a single isolated data value per element. In enterprise workflows—such as ERP rosters, hospital bed managers, telemetry consoles, and order manifests—this model often results in sprawling tables with excessive horizontal columns and disjointed forms.

**MetaComponents** augment standard UI primitives with compact, multi-zone information layers that fit within standard component footprints:

- **Footprint Parity**: Fits directly into standard table rows and form slots without breaking grid alignment.
- **Structured 3-Tier Hierarchy**: Organizes information into a clean top header (ID, tag, triage), primary center value (name, description, metric), and bottom footer (status, metadata, unit).
- **Protected Baseline Padding**: Enforces mandatory vertical and horizontal padding around text, preventing font ascenders and descenders from clipping against hairline borders.
- **Single-Line Truncation**: Disables multi-line wrapping so text never stacks or pushes adjacent tiers; text truncates cleanly with ellipsis when constrained.
- **Auto-Growing Width**: In unconstrained layouts or auto-width tables, the component naturally expands to accommodate the length of its content.
- **1:1 Go DSL & Declarative HTML**: Available via `components.MetaText()` / `components.MetaTextField()` in Go, and `<div class="hs-metatext">` in HTML partials.

---

## 🐹 Go DSL Component Architecture (Core & MetaComponent Parity)

Core layout primitives, `appz` shell elements, and MetaComponents (`MetaText`, `MetaGrid`) in Hyperstack have typed Go DSL counterparts in `go/components/`:

```go
package main

import (
    "fmt"
    "net/http"
    "github.com/hyperlibs/hyperstackhtmx/go/components"
)

func main() {
    http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
        page := components.Page(components.PageProps{
            Title: "hyperstackhtmx Enterprise Dashboard",
            Content: components.VStack(
                components.StatCard(components.StatCardProps{
                    Title: "Quarterly Revenue",
                    Value: "$1,429,200",
                    Trend: "+18.4%",
                }),
                components.DataTable(components.DataTableProps{
                    ID: "orders-grid",
                    Endpoint: "/api/orders",
                    Columns: []string{"ID", "Customer", "Amount", "Status"},
                }),
            ),
        })
        fmt.Fprint(w, page.Render())
    })

    http.ListenAndServe(":3000", nil)
}
```

---

## 📖 Specifications & Guides

- [🔌 **Backend Wire Protocol Specification**](docs/BACKEND_SPEC.mx): Copy-paste server implementations for Go, Rust, Python, and .NET.
- [🛡️ **Security & Hostile-Input Defense**](docs/SECURITY.mx): CSP Level 3 headers, anti-CSRF token docking, and OOB injection mitigation.
- [🤖 **Machine-Actionable `@diag` Protocol**](docs/DIAGNOSTICS.mx): Self-healing diagnostics, SARIF 2.1.0 schema, and error codes.
- [📊 **Official Benchmark Suite**](docs/BENCHMARKS.mx): Measured bundle footprints and core algorithmic throughput.
- [🎨 **Vibe UIKit & `.vss` Morphism Studio**](https://www.hyperstackhtmx.org/vibe/uikit/): Interactive Glass / Neo / Clay / Obsidian studio + [`styles/tailwind.vss`](styles/tailwind.vss).
- [📜 **Release Notes & Changelog**](CHANGELOG.mx): Version history and upgrades.
- [🔒 **Release Checksums**](CHECKSUMS.sha256): Cryptographic verification hashes for all shipped micro-engines (13/13 verified).

---

## 🚀 Quick Start

### 1. Include the Scripts

```html
<!-- 1. HTMX 4 Core & Official Extensions -->
<script src="/vendor/htmx.min.js"></script>
<script src="/vendor/hx-csp.min.js"></script>
<script src="/vendor/hx-live.min.js"></script>

<!-- 2. Hyperstack Reactive Signal Engine -->
<script src="/htmx-bolt.js"></script>

<!-- 3. Optional Micro-Engines -->
<script src="/htmx-flash.js"></script>     <!-- In-Memory Fuzzy Search & Columnar Index -->
<script src="/htmx-form.js"></script>      <!-- Declarative Validation & Optimistic UI -->
<script src="/htmx-vibe.js"></script>      <!-- FLIP Layout Animations & Spring Physics -->
<script src="/htmx-a11y.js"></script>      <!-- Modal Focus Trap & 2D Matrix Tabindex -->
<script src="/htmx-virtual.js"></script>   <!-- 1D/2D Viewport Virtualization -->
<script src="/htmx-grid.js"></script>      <!-- Enterprise Data Grid with Column Drag -->
<script src="/htmx-offline.js"></script>   <!-- IndexedDB Offline Mutation Queue -->
<script src="/htmx-calc.js"></script>      <!-- Topological DAG Formula Solver -->
<script src="/htmx-sim.js"></script>       <!-- Kinetic Particle Physics & Swarms -->
<script src="/htmx-canvas.js"></script>    <!-- Spatial Node Editor & Bézier Routing -->
<script src="/htmx-devtools.js"></script>  <!-- Real-Time Signal HUD & Telemetry -->
<script src="/appz.js"></script>           <!-- 4-Layer Mobile OS & Hardware Bridge -->
<script src="/hy-hook.js"></script>        <!-- Hyperhooks Webhooks & Streaming Protocol -->
<script src="/hx-users.js"></script>       <!-- Identity, Sticky Cookies & Offline Beacons -->
```

### 2. Reactive Component Example

```html
<div class="p-6 border border-border rounded-xl space-y-4 bg-card"
     hx-computed='{ "totalPrice": "items.reduce((sum, i) => sum + (i.price * i.qty), 0)" }'>

  <!-- Initial State Declaration -->
  <script type="application/json" hx-state>
  {
    "newItem": "",
    "items": [
      { "id": 1, "name": "Mechanical Keyboard", "price": 120, "qty": 1 },
      { "id": 2, "name": "Wireless Mouse", "price": 60, "qty": 2 }
    ]
  }
  </script>

  <!-- Two-Way Binding -->
  <div class="flex gap-2">
    <input type="text" hx-model="newItem" placeholder="Item name..." class="px-3 py-2 border rounded-md flex-1 bg-background text-foreground">
    <button hx-on:click='if(newItem.trim()) { items.push({ id: Date.now(), name: newItem, price: 40, qty: 1 }); newItem = ""; }' class="bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium">
      Add
    </button>
  </div>

  <!-- Structural List Rendering -->
  <div class="divide-y border rounded-md overflow-hidden">
    <template hx-for="(item, idx) in items">
      <div class="p-3 flex items-center justify-between bg-card">
        <span hx-text="item.name" class="font-medium text-foreground"></span>
        <div class="flex items-center gap-3">
          <span class="text-muted-foreground">$<span hx-text="item.price"></span></span>
          <input type="number" hx-model.number="item.qty" min="1" class="w-16 px-2 py-1 border rounded text-xs bg-background">
          <button hx-on:click="items.splice(idx, 1)" class="text-destructive text-xs hover:underline">Remove</button>
        </div>
      </div>
    </template>
  </div>

  <!-- Computed Reactive Total -->
  <div class="flex justify-between items-center font-bold text-base pt-2 text-foreground">
    <span>Total:</span>
    <span class="text-primary">$<span hx-text="totalPrice">0</span></span>
  </div>
</div>
```

---

## 🛠️ Local Development & Contributing

> **Strict Maintainer Principle**: Zero Node.js and Zero NPM. Hyperstack uses `bun` for maintainer TypeScript/bundling and `go` for native servers; end-user apps require no JS build step.

```bash
# Install dependencies
bun install

# Start development server
bun run dev

# Or run the native single-binary Go server
go run server.go

# Compile TypeScript engines to public distribution bundles
bun run build:engines

# Run the automated unit test suite
bun test

# Validate HTML contracts against schema/hyperstack.mx
bun run check:contracts

# Verify SHA-256 release checksums
bun run scripts/verify-checksums.ts
```

---

## 👥 About Us & The Hyperlibs Mission

[**Hyperlibs**](https://github.com/hyperlibs) is an open-source systems research and engineering collective dedicated to liberating backend engineers, systems developers, and AI agents from the complexity of modern client-side JavaScript stacks.

### 🧭 Core Principles
1. **Zero Virtual DOM**: HTML elements are the primary components; the server remains the single source of truth.
2. **Native HTMX 4 Core**: Modern fetch pipeline, strict CSP Level 3 enforcement, and zero-eval reactivity.
3. **Lean & Hyperreactive**: All 13 core micro-engines together weigh **81.21 KiB gzipped (`83,159 B`)** — smaller than a typical React hydration runtime.
4. **Deterministic Structure**: Predictable declarative attributes (`hx-state`, `hx-action`, `hx-text`, `hx-show`, `hy-hook`, `@diag`) make UI easily inspectable and maintainable.
5. **Backend Freedom**: First-class support for Go, Rust, Python, .NET, PHP, and Bun with zero client build toolchains.

- 🚀 **Live Previews**: [Verifiable Live Demos — hyperstackhtmx](https://www.hyperstackhtmx.org/demo/)
- 📖 **Read More**: [Introduction & Architecture Documentation](https://www.hyperstackhtmx.org/docs/components/introduction/)
- 💬 **Community & Discussions**: [GitHub Discussions](https://github.com/hyperlibs/hyperstackhtmx/discussions)
- 🤝 **Organization**: [github.com/hyperlibs](https://github.com/hyperlibs)

---

## 📄 License

MIT © [Hyperlibs](https://github.com/hyperlibs)
