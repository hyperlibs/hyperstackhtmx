# HYPERSTACK — Agentic Builder & Maintainer Directives

> **CRITICAL REPOSITORY DIRECTIVE**: All AI agents, automated coders, and maintainers working on this codebase MUST strictly follow these rules without exception.

---

## 1. Non-Negotiable Architectural Principles

### 🚫 ZERO Node.js & ZERO NPM
- **Node.js is strictly prohibited in maintainer tooling and end-user app builds.**
- **Never** execute `node`, `npm`, `npx`, or `yarn`.
- **Allowed Tooling & Runtimes ONLY**:
  - **`bun`** (for maintainer TypeScript execution, bundling, test runner, and local dev server: `bun run server.ts`, `bun test`, `bun build`).
  - **`go`** (for native backend servers, Go component DSL, and single-binary production builds: `go run server.go`, `go test ./...`).
  - **End-user apps** require zero Node/NPM/bundler setup—include prebuilt scripts or single-binary Go templates.

### 🚫 ZERO React / Virtual DOM / External UI Kits / SPA Bloat
- No React, Vue, Angular, Svelte, or Virtual DOM libraries.
- **No external component kits (Shadcn, MUI, Chakra, DaisyUI, etc.)**: Hyperstack ships 170+ native components & domain blocks out of the box—external UI kits are strictly prohibited in Hyperstack apps.
- **HTMX 4+ Native Only**: Target **HTMX 4 (`registerExtension`, `fetch()`, native morphing, `<hx-partial>`, colon lifecycle events `htmx:before:request`, `htmx:after:request`, `htmx:after:process`, `htmx:response:error`, `htmx:error`)** and forward. Do NOT add or maintain HTMX 2 backward compatibility layers (`defineExtension`, `htmx:afterOnLoad`, `htmx:afterProcessNode`).
- The server is the source of truth; HTML is the medium of state transfer.
- State is managed either server-side via HTMX partials, in `.fx`/`.mx` contracts, or client-side via **Hyperstack Micro-Engines** (`htmx-bolt.js`, `htmx-flash.js`, `appz.js`).

### 🤖 AI-Agent Application Boundary (Do Not Confuse Hyperstack With a TS Framework)
- **Apps built ON Hyperstack contain ZERO `.ts` files, ZERO `.jsx/.tsx` files, ZERO external component libraries, and ZERO JS build tools.**
- AI agents building applications author **Go (hybrid Hyperstack + Go backend, or Python / PHP / .NET / Rust / Flutter / Swift) + HTML (`hx-*`) + `.mx` + `.fx` + `.vss` (`tailwind.vss`)** — never TypeScript SPA components.
- `.ts` in [`src/`](src/) is strictly reserved for **Core Runtime Kernel maintainers** when `.fx` / HTML cannot express low-level browser APIs (`Proxy` signals, `IndexedDB`, `navigator.locks`, `BroadcastChannel`, `EventSource`, `requestAnimationFrame` loops, Canvas/WebGL, Service Worker, or DOM hardware bridges).
- **`.mx` First vs `.json` & `.md`**: Default to `.mx` for schemas (`schema/hyperstack.mx`), documentation (`docs/*.mx`, `CHANGELOG.mx`, `releases/README.mx`, `AGENTS.mx`, `README.mx`, `SKILL.mx`), inline `<script type="text/mx" hx-state>`, and tabular configs. Retain `.json` or `.md` strictly where browsers, GitHub, or external tooling explicitly mandate the filename (`package.json`, `tsconfig.json`, PWA `manifest.json`, extension `manifest.json`, `AGENTS.md`, `SKILL.md`, `README.md`, `SECURITY.md`).
- **Predefined Hybrid Full-Stack Architecture**: **Go (`go/hyperstack` + `go/components`)** is Hyperstack's predefined, integrated backend for routing, auth/RBAC, CSRF, SSE, and `//go:embed` single-binary serving (forming a hybrid **Hyperstack + Go** full-stack model, yet 100% bypassable by Python, PHP, .NET, Rust, Flutter, or Swift).
- **Post-2028 Non-Chromium Guardrail (Internal Only — Not Public Docs)**: Keep all core engines zero-`eval`, free of Chromium-only private APIs, and Web-standard / CDP compatible so Hyperstack runs cleanly on future Rust/WASM edge browser targets such as Cloudflare Kitesurf.

---

## 2. The 50 / 20 / 15 / 15 Architectural Ratio

When building features, mobile systems, or UI components, adhere strictly to this design ratio:

```
┌────────────────────────────────────────────────────────┐
│ 50% Hyperstack │ 20% Golang │ 15% Flutter │ 15% Kotlin  │
└────────────────────────────────────────────────────────┘
```

1. **50% Hyperstack (Hypermedia & Reactive HTML)**:
   - Declarative HTML attributes (`hx-get`, `hx-post`, `hx-ext="reactive"`, `hx-state`, `hx-action`, `hx-model`, `hx-show`, `hx-class`).
   - Copy-paste atomic components styled with standard Tailwind CSS variables.
2. **20% Golang (Server Engine & 1:1 Component DSL)**:
   - Pure Go DSL in `go/components/` (`Page`, `ShellUI`, `DataTable`, `StatCard`, `Gallery`).
   - Ultra-high concurrency backend endpoints with zero-allocation JSON / HTML streaming.
3. **15% Flutter (Declarative Widget Tree Ergonomics)**:
   - Widget composition patterns: `VStack`, `HStack`, `AppBar`, `ShellUI`, nested slot layouts.
4. **15% Kotlin (Hardware Bridges & Asynchronous Channels)**:
   - Kotlin-style coroutines/channels (`AppzChan<T>`), haptic feedback (`HardwareBridge.haptic()`), and mobile lifecycle states.

---

## 3. Language & File Extension Standard

| File Type | Source Rule | Distribution Rule |
|---|---|---|
| **Client Engines** | **100% Strict TypeScript** in `src/*.ts` | Compiled via `bun build` to `public/*.js` (IIFE). |
| **Backend & DSL** | **100% Go** in `go/components/*.go`, `server.go` | Native Go binary (`hyperstack-server.exe`). |
| **Dev Server** | **100% TypeScript** in `server.ts` | Executed directly via `bun run server.ts`. |
| **HTML Templates** | Semantic HTML in `views/components/*.html` | Injected into layouts or rendered via Go/Bun. |
| **Raw `.js` in Source** | ❌ **FORBIDDEN** | Never create loose `.js` files in root or `src/`. |

---

## 4. `appz` Mobile & Spatial Gaming Lexicon

Mobile and gaming layouts MUST use the standardized `appz` custom elements and naming:

- **`<app-shellui>`**: The top-level mobile/game application shell (replaces "Scaffold").
- **`<app-bar>`**: Top application bar with leading icons, title, and trailing actions.
- **`<app-seg id="segN">`**: Independent scrollable or spatial viewport segments.
- **`<app-layer level="0..9">`**: **Photoshop-style 0–9 Z-index layer stacking** per segment:
  - `level="0"`: Base background canvas / content feed.
  - `level="1"`: Overlapping cards / floating HUD panels.
  - `level="2..8"`: Secondary floating badges / contextual controls.
  - `level="9"`: Topmost overlay / alert / dynamic action button.
- **`<app-navbar>`**: Bottom navigation with attributes `mode="float|sticky|hidden"` and `behavior="hide-on-scroll"`.
- **`<app-bottom-sheet>`**: Spring-animated modal bottom sheet (`$appz.sheet('#id')`).
- **`<app-joystick>`**: Virtual twin-stick HUD controller for mobile games.

---

## 5. Go DSL Parity & Component Scope

Core layout primitives, `appz` shell elements, and MetaComponents (`MetaText`, `MetaGrid`) MUST maintain 1:1 Go DSL constructors in `go/components/` matching their HTML counterparts in `views/components/`. Do not claim 100% Go parity for HTML-only utility partials unless their Go constructors exist and compile.

---

## 6. Route Matching & Trailing Slash Rule

All servers (`server.ts` and `server.go`) **MUST normalize pathnames by trimming trailing slashes** so both URL formats resolve identically:
- `http://localhost:3000/demo/mobile` ✅
- `http://localhost:3000/demo/mobile/` ✅

---

## 7. Strict Maintainer Verification Protocol

Before reporting any task as completed:
1. **Typecheck**: Run `bun run typecheck` (`tsc --noEmit` must exit 0).
2. **Build all engines & static site**: Run `bun run build` (all micro-engines, `dist/index.mjs`, CSS, and static pages must compile cleanly).
3. **Run all test suites**: Run `bun test tests/` (must achieve **100% pass rate**, including `tests/benchmarks.test.ts` doc-vs-artifact drift checks against `docs/BENCHMARKS.mx`).
4. **Verify Go compilation**: Run `go build -o hyperstack-server.exe server.go` and `go build ./...` in `go/`.
5. **Test live endpoints**: Never assume localhost works; test with `bun -e "fetch(...)"` or automated HTTP checks.
6. **Sync repository**: Commit with conventional commit messages and push to `master` and `main`.

---

## 8. Sacred Ecosystem Boundary & Capability Focus

Hyperstack is strictly a **hyperlanguage framework, performance runtime, and foundational UI primitive system** — NOT a demo showcase or CMS.

### Absolute Boundary Enforcement
- **Capabilities & Performance Over Demos**:
  - Prioritize engine throughput, payload efficiency, offline resilience, and protocol contracts over adding new demo pages.
- **DO NOT add `hyperbase` features to `hyperstack`**:
  - `hyperbase` is a separate repository/addon tier housing composite workstation packs (`uipack/web`, `uipack/app`, `uipack/os`).
  - Never bundle complex macroscopic workstations (e.g., complete multi-track video timelines, full DAW audio mixers, or Kiosk checkout flows) into Hyperstack Core. Hyperstack only houses the foundational engines and atomic UI primitives.
- **DO NOT add `hyperpage` features to `hyperstack`**:
  - `hyperpage` is a separate CMS & site-building platform containing the `hyperblock` visual editor.
  - Never add CMS page-builders, document trees, block serializers, or Gutenberg-style CMS plugins into Hyperstack.

---

## 9. Single-Source-of-Truth, Drift Control & v2.0 Offline-First Mandate

To prevent documentation drift and unverified claims across releases:
1. **Version & Metrics Single Source**:
   - Package version comes from `package.json`. Never leave stale release badges in `README.md`, `views/components/introduction.html`, or `schema/hyperstack.json`.
   - Bundle sizes and algorithmic throughput numbers MUST come exclusively from `docs/BENCHMARKS.mx` (enforced by `tests/benchmarks.test.ts`). Never maintain duplicate benchmark files or quote unmeasured numbers.
   - Whenever `llms.txt` is edited, mirror it identically to `public/llms.txt` and `dist/llms.txt`.
2. **Zero External CDN Leaks**:
   - Shipped views, layouts, and quickstart docs MUST use vendored `/vendor/htmx.min.js` and compiled `/styles.css` — never `unpkg.com` or `cdn.tailwindcss.com` in production paths.
3. **Honest Protocol Claims**:
   - Only document transport/runtime capabilities that exist in `src/*.ts` (e.g., `hy-hook.ts` implements SSE + `BroadcastChannel` mesh + binary framing; label WebTransport/WS as v2.0 roadmap until implemented).
4. **v2.0 Full-Stack Offline-First Roadmap**:
   - Every architectural evolution toward v2.0 MUST advance full-stack offline capability: Service Worker (`sw.js`) app-shell precaching, `manifest.webmanifest`, IndexedDB mutation sync + conflict hooks (`htmx-offline.ts`), `//go:embed` single-binary offline serving, and build-time HTML attribute validation against `schema/hyperstack.json`.

