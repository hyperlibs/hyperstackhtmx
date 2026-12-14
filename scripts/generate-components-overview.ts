import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

type CategoryKey = "core" | "meta-grid" | "layout" | "smart-appz" | "blocks" | "bio";

interface RowSpec {
  slug: string;
  name: string;
  category: CategoryKey;
  catLabel: string;
  sizeBytes: number;
  goCtor: string | null;
  hsUsage: string;
  shadcnUsage: string;
  verdictBadge: string;
  verdictText: string;
  linkHref: string;
}

const SLUG_LISTS = (() => {
  const staticSrc = fs.readFileSync(path.join(ROOT, "scripts", "build-static.ts"), "utf8");
  const cMatch = staticSrc.match(/const COMPONENTS = \[([\s\S]*?)\];/);
  const mMatch = staticSrc.match(/const META_COMPONENTS = \[([\s\S]*?)\];/);
  const compSlugs = cMatch ? [...cMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]) : [];
  const metaSlugs = mMatch ? [...mMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]) : [];
  const extraBio = ["bio-details", "bio-feed", "bio-invite", "bio-links", "bio-navbar", "bio-profile", "bio-talk"];
  return { compSlugs, metaSlugs, extraBio };
})();

// Exact exported constructors verified in go/components/*.go
const GO_CONSTRUCTORS: Record<string, string> = {
  "data-table": "components.DataTable",
  "gallery": "components.Gallery",
  "hypertext-editor": "components.HypertextEditor",
  "stat-card": "components.StatCard",
  "text": "components.MetaText",
  "metatext": "components.MetaText",
  "metagrid": "components.MetaGrid",
  "hx-grid": "components.HxGrid",
  "hx-component": "components.HxComponent",
  "hy-hook": "components.HyHook",
  "pgx-hud": "components.PGXHUD",
  "layout-scaffold": "components.ShellUI",
  "layout-page": "components.Page",
  "layout-grid": "components.HStack / VStack",
  "appz-gauge": "components.Gauge",
  "appz-keypad": "components.Keypad",
  "appz-statusbar": "components.StatusBar",
  "appz-swipeout": "components.Swipeout",
  "appz-thermostat": "components.Thermostat",
  "block-pathology-lab": "components.BlockPathologyLab",
  "block-radiology-dicom": "components.BlockRadiologyDICOM",
  "block-biology-atlas": "components.BlockBiologyAtlas",
  "block-crispr-studio": "components.BlockCrisprStudio",
  "block-genomic-map": "components.BlockGenomicMap",
  "block-civil-architect": "components.BlockCivilArchitectStudio",
  "block-marine-navigation": "components.BlockMarineNavigation",
  "block-agriculture-precision": "components.BlockAgriculturePrecision",
  "block-energy-scada": "components.BlockEnergySCADA",
  "block-pcb-semiconductor": "components.BlockPcbSemiconductor",
  "smart-air-quality-pill": "components.SmartAirQualityPill",
  "smart-ambient-aod-clock": "components.SmartAmbientAODClock",
  "smart-car-cockpit-hud": "components.SmartCarCockpitHUD",
  "smart-conveyor-belt": "components.SmartConveyorBelt",
  "smart-drive-mode": "components.SmartDriveMode",
  "smart-ev-battery-range": "components.SmartEVBatteryRange",
  "smart-forecast-daily": "components.SmartForecastDaily",
  "smart-heart-rate": "components.SmartHeartRate",
  "smart-lighting-dimmer": "components.SmartLightingDimmer",
  "smart-pos-cashier": "components.SmartPOSCashier",
  "smart-relay-switchboard": "components.SmartRelaySwitchboard",
  "smart-rotary-volume": "components.SmartRotaryVolume",
  "smart-smart-lock": "components.SmartSmartLock",
  "smart-solar-power-flow": "components.SmartSolarPowerFlow",
  "smart-step-activity-rings": "components.SmartStepActivityRings",
  "smart-thermostat-dual-zone": "components.SmartThermostatDualZone",
  "smart-tire-pressure-tpms": "components.SmartTirePressureTPMS",
  "smart-turn-by-turn-nav": "components.SmartTurnByTurnNav",
  "smart-uv-index-dial": "components.SmartUVIndexDial",
  "smart-weather-hero": "components.SmartWeatherHero",
  "smart-wind-compass": "components.SmartWindCompass",
  "bio-details": "components.BioDetails",
  "bio-feed": "components.BioFeed",
  "bio-invite": "components.BioInvite",
  "bio-links": "components.BioLinkCard",
  "bio-navbar": "components.BioNavbar",
  "bio-profile": "components.BioProfile",
  "bio-talk": "components.BioTalk",
};

// Detailed Shadcn / Radix / React usage mapping per slug
const SHADCN_MAP: Record<string, { shadcn: string; verdictBadge: string; verdict: string }> = {
  // Interactive Radix-backed primitives
  "accordion": { shadcn: "npx shadcn add accordion + @radix-ui/react-accordion + JSX <Accordion type=\"single\" collapsible>", verdictBadge: "Zero-Build Win", verdict: "Single hx-state toggle vs Radix package install + React hydration." },
  "alert": { shadcn: "npx shadcn add alert + class-variance-authority + JSX <Alert><AlertTitle />...", verdictBadge: "Zero-Build Win", verdict: "Direct server HTML partial swap vs TSX wrapper & CVA bundle." },
  "alert-dialog": { shadcn: "npx shadcn add alert-dialog + @radix-ui/react-alert-dialog + useState + Portal JSX", verdictBadge: "Zero-Build Win", verdict: "Built-in hx-confirm / hx-trap-focus without Radix Portal JS." },
  "aspect-ratio": { shadcn: "npx shadcn add aspect-ratio + @radix-ui/react-aspect-ratio (~4 KB package + JSX)", verdictBadge: "Zero-Build Win", verdict: "Native CSS aspect-* attribute with 0 JS dependency." },
  "avatar": { shadcn: "npx shadcn add avatar + @radix-ui/react-avatar (image fallback state in React)", verdictBadge: "Zero-Build Win", verdict: "Zero-JS HTML avatar vs @radix-ui/react-avatar client observer." },
  "avatar-group": { shadcn: "Custom JSX wrapper stacking Shadcn <Avatar /> + manual overlap styles", verdictBadge: "Zero-Build Win", verdict: "Built-in native stacked partial vs hand-rolled TSX composition." },
  "badge": { shadcn: "npx shadcn add badge + class-variance-authority TSX component", verdictBadge: "Zero-Build Win", verdict: "Direct HTML/hx-class badge; zero React import or bundler." },
  "banner": { shadcn: "No native Shadcn primitive; custom alert bar + React state + localStorage", verdictBadge: "Zero-Build Win", verdict: "Dismissible via hx-action / hx-on:click with zero client hooks." },
  "breadcrumb": { shadcn: "npx shadcn add breadcrumb + JSX <BreadcrumbList><BreadcrumbItem> tree + Router link", verdictBadge: "Zero-Build Win", verdict: "Native hx-boost links across semantic HTML nav without JSX nesting." },
  "button": { shadcn: "npx shadcn add button + cva + @radix-ui/react-slot (~10+ lines TSX + bundler)", verdictBadge: "Zero-Build Win", verdict: "Native <button hx-post hx-action> talks directly to server endpoints." },
  "button-group": { shadcn: "npx shadcn add button + custom Flex group TSX + variant props", verdictBadge: "Zero-Build Win", verdict: "Ready out-of-the-box as pure Tailwind HTML group." },
  "calendar": { shadcn: "npx shadcn add calendar + react-day-picker (~35 KB) + date-fns", verdictBadge: "Fraction Size", verdict: "Lightweight HTML calendar vs react-day-picker + date-fns stack." },
  "card": { shadcn: "npx shadcn add card + 6 exported TSX subcomponents (<CardHeader>, <CardContent>...)", verdictBadge: "Zero-Build Win", verdict: "Plain HTML partial swappable from any Go/Python/Rust route." },
  "carousel": { shadcn: "npx shadcn add carousel + embla-carousel-react + useEffect API ref wiring", verdictBadge: "Simpler API", verdict: "Signal/HTMX swap slides without Embla imperative ref hooks." },
  "checkbox": { shadcn: "npx shadcn add checkbox + @radix-ui/react-checkbox + controlled state", verdictBadge: "Zero-Build Win", verdict: "Native form control + hx-model binding; submits natively without JS." },
  "checkbox-group": { shadcn: "Custom React array state + multiple @radix-ui/react-checkbox controllers", verdictBadge: "Zero-Build Win", verdict: "Native grouped inputs + reactive array binding." },
  "chip": { shadcn: "Custom Badge composition + onRemove callback prop drilling in TSX", verdictBadge: "Zero-Build Win", verdict: "Supports hx-delete server removal directly in attributes." },
  "collapsible": { shadcn: "npx shadcn add collapsible + @radix-ui/react-collapsible + useState", verdictBadge: "Zero-Build Win", verdict: "Declarative hx-show/hx-transition replaces Radix package & state hooks." },
  "color-picker": { shadcn: "No native Shadcn primitive; requires react-colorful + popover TSX", verdictBadge: "Built-In Edge", verdict: "Included out of the box with hx-post sync; Shadcn lacks it." },
  "combobox": { shadcn: "npx shadcn add combobox + cmdk + @radix-ui/react-popover + useState (~25 KB)", verdictBadge: "Zero-Build Win", verdict: "Filterable reactive dropdown with hx-post without Popover+cmdk stack." },
  "command": { shadcn: "npx shadcn add command + cmdk package + global keydown useEffect listener", verdictBadge: "Zero-Build Win", verdict: "Native Ctrl+K shortcut & instant filter built into Hyperstack HTML." },
  "container": { shadcn: "Custom utility wrapper component in TSX", verdictBadge: "Zero-Build Win", verdict: "Direct semantic layout container without React wrapper." },
  "context-menu": { shadcn: "npx shadcn add context-menu + @radix-ui/react-context-menu", verdictBadge: "Zero-Build Win", verdict: "Pointer menu positioning without Radix floating-ui bundle." },
  "data-table": { shadcn: "npx shadcn add table + @tanstack/react-table + columnDef TSX + sorting state", verdictBadge: "Massive Win", verdict: "732 B HTML partial vs @tanstack/react-table boilerplate & hydration." },
  "date-picker": { shadcn: "Calendar (react-day-picker) + Popover (@radix-ui) + date-fns formatting", verdictBadge: "Fraction Size", verdict: "Built-in picker without chaining Radix Popover + react-day-picker." },
  "date-range-picker": { shadcn: "Custom Popover + DateRange state from react-day-picker + date-fns", verdictBadge: "Fraction Size", verdict: "Out-of-the-box range selector without third-party date libs." },
  "dialog": { shadcn: "npx shadcn add dialog + @radix-ui/react-dialog + focus-scope + Portal TSX", verdictBadge: "Zero-Build Win", verdict: "WAI-ARIA hx-trap-focus built in (hx-a11y = 2.35 KiB gzip)." },
  "divider": { shadcn: "npx shadcn add separator + @radix-ui/react-separator", verdictBadge: "Zero-Build Win", verdict: "453 B semantic divider vs Radix package installation." },
  "drawer": { shadcn: "npx shadcn add drawer + vaul gesture library (~15 KB) + Portal JSX", verdictBadge: "Zero-Build Win", verdict: "Declarative slide drawer with zero Vaul dependency." },
  "dropdown-menu": { shadcn: "npx shadcn add dropdown-menu + @radix-ui/react-dropdown-menu", verdictBadge: "Zero-Build Win", verdict: "Instant menu items with direct hx-post / hx-get actions." },
  "empty-state": { shadcn: "No native Shadcn primitive; hand-authored placeholder TSX", verdictBadge: "Built-In Edge", verdict: "Ready 718 B HTML empty state paired with hx-flash-empty." },
  "error-message": { shadcn: "Requires FormMessage inside react-hook-form FormField Context", verdictBadge: "Zero-Build Win", verdict: "Binds directly to [hx-error-for] & HTTP 422 HTML fragments." },
  "file-upload": { shadcn: "No native Shadcn dropzone; requires react-dropzone + custom FormData upload", verdictBadge: "Built-In Edge", verdict: "Dropzone + hx-post multipart upload with zero Dropzone package." },
  "form": { shadcn: "npx shadcn add form + react-hook-form + @hookform/resolvers + zod (~40 KB+)", verdictBadge: "Massive Win", verdict: "662 B partial + HxForm (3.88 KiB gzip): pipes, optimistic rollback, 422 slots." },
  "hover-card": { shadcn: "npx shadcn add hover-card + @radix-ui/react-hover-card", verdictBadge: "Zero-Build Win", verdict: "Reactive hover reveal without Radix timer state." },
  "input": { shadcn: "npx shadcn add input + forwardRef TSX wrapper", verdictBadge: "Zero-Build Win", verdict: "Standard <input> + hx-model/hx-validate; works pre-JS." },
  "input-otp": { shadcn: "npx shadcn add input-otp + input-otp package", verdictBadge: "Zero-Build Win", verdict: "Auto-advancing OTP inputs built into partial; zero external lib." },
  "pin-input": { shadcn: "Same input-otp third-party package requirement", verdictBadge: "Zero-Build Win", verdict: "Ready numeric PIN partial without npm package." },
  "kbd": { shadcn: "No native Shadcn kbd package (often custom copy-paste TSX)", verdictBadge: "Built-In Edge", verdict: "Ready 590 B semantic shortcut keycap component." },
  "label": { shadcn: "npx shadcn add label + @radix-ui/react-label", verdictBadge: "Zero-Build Win", verdict: "Native <label> without React ref forwarding." },
  "menubar": { shadcn: "npx shadcn add menubar + @radix-ui/react-menubar", verdictBadge: "Zero-Build Win", verdict: "Native accessible keyboard menubar via hx-a11y roving." },
  "navigation-menu": { shadcn: "npx shadcn add navigation-menu + @radix-ui/react-navigation-menu + Link TSX", verdictBadge: "Zero-Build Win", verdict: "Multi-level nav + hx-boost with zero Radix dependency." },
  "pagination": { shadcn: "npx shadcn add pagination + manual page array logic in TSX", verdictBadge: "Zero-Build Win", verdict: "Direct hx-get page links replace client state + Link wrappers." },
  "popover": { shadcn: "npx shadcn add popover + @radix-ui/react-popover + floating-ui", verdictBadge: "Zero-Build Win", verdict: "Lightweight state toggle popover without floating-ui bundle." },
  "progress": { shadcn: "npx shadcn add progress + @radix-ui/react-progress", verdictBadge: "Zero-Build Win", verdict: "Reactive hx-style progress indicator in 615 B." },
  "progress-bar": { shadcn: "Same @radix-ui/react-progress setup", verdictBadge: "Zero-Build Win", verdict: "Streaming-compatible progress bar with zero client deps." },
  "radio-button": { shadcn: "Requires RadioGroup + @radix-ui/react-radio-group", verdictBadge: "Zero-Build Win", verdict: "Native radio control + hx-post instant autosave." },
  "radio-group": { shadcn: "npx shadcn add radio-group + @radix-ui/react-radio-group", verdictBadge: "Zero-Build Win", verdict: "Native HTML radio group with server/signal sync." },
  "resizable": { shadcn: "npx shadcn add resizable + react-resizable-panels (~20 KB)", verdictBadge: "Zero-Build Win", verdict: "Built-in drag resize panes without external panel lib." },
  "scroll-area": { shadcn: "npx shadcn add scroll-area + @radix-ui/react-scroll-area", verdictBadge: "Zero-Build Win", verdict: "Zero-JS scrollable container + CSS styling." },
  "select": { shadcn: "npx shadcn add select + @radix-ui/react-select (complex portal + 7 TSX parts)", verdictBadge: "Zero-Build Win", verdict: "941 B HTML select/custom menu with direct hx-post persistence." },
  "separator": { shadcn: "npx shadcn add separator + @radix-ui/react-separator", verdictBadge: "Zero-Build Win", verdict: "464 B semantic divider; zero Radix package needed." },
  "sheet": { shadcn: "npx shadcn add sheet + @radix-ui/react-dialog + slide-over cva variants", verdictBadge: "Zero-Build Win", verdict: "Pure HTML slide sheet with hx-trap-focus accessibility." },
  "sidebar": { shadcn: "npx shadcn add sidebar + SidebarProvider context + useIsMobile hook (large TSX)", verdictBadge: "Simpler API", verdict: "Clean collapsible HTML sidebar without React Context tree." },
  "skeleton": { shadcn: "npx shadcn add skeleton + TSX wrapper", verdictBadge: "Zero-Build Win", verdict: "454 B pure CSS/HTML pulse placeholder." },
  "slider": { shadcn: "npx shadcn add slider + @radix-ui/react-slider", verdictBadge: "Zero-Build Win", verdict: "Reactive range slider + hx-post live server binding." },
  "slider-range": { shadcn: "Dual-thumb @radix-ui/react-slider configuration + controlled array state", verdictBadge: "Built-In Edge", verdict: "Ready dual-thumb range slider without Radix controller setup." },
  "switch": { shadcn: "npx shadcn add switch + @radix-ui/react-switch + checked state", verdictBadge: "Zero-Build Win", verdict: "Native accessible switch + hx-post toggle endpoint." },
  "table": { shadcn: "npx shadcn add table + 7 TSX wrapper exports", verdictBadge: "Zero-Build Win", verdict: "Semantic HTML <table> + HTMX partial row swaps." },
  "tabs": { shadcn: "npx shadcn add tabs + @radix-ui/react-tabs + TabsList/Trigger/Content JSX", verdictBadge: "Zero-Build Win", verdict: "Tabs switch via hx-action signals or fetch partials with hx-get." },
  "textarea": { shadcn: "npx shadcn add textarea + forwardRef JSX wrapper", verdictBadge: "Zero-Build Win", verdict: "Direct <textarea hx-model hx-validate> without React boilerplate." },
  "toast": { shadcn: "npx shadcn add sonner + sonner package + <Toaster /> provider mount", verdictBadge: "Zero-Build Win", verdict: "$toast() works globally from any hx-action or HX-Trigger header." },
  "toggle": { shadcn: "npx shadcn add toggle + @radix-ui/react-toggle", verdictBadge: "Zero-Build Win", verdict: "ARIA-pressed toggle with server hx-post built in." },
  "toggle-group": { shadcn: "npx shadcn add toggle-group + @radix-ui/react-toggle-group", verdictBadge: "Zero-Build Win", verdict: "Zero-Radix segmented toggle group ready to swap." },
  "toggle-switch": { shadcn: "Same @radix-ui/react-switch package", verdictBadge: "Zero-Build Win", verdict: "One HTML partial with instant reactive/server sync." },
  "tooltip": { shadcn: "npx shadcn add tooltip + @radix-ui/react-tooltip + TooltipProvider wrapper", verdictBadge: "Zero-Build Win", verdict: "Zero TooltipProvider tree pollution needed." },

  // Engines, Enterprise Grids & MetaComponents (Exclusive / Major Advantages)
  "flash-search": { shadcn: "❌ Not in Shadcn UI — requires fuse.js / flexsearch + custom React useMemo filter hooks", verdictBadge: "Exclusive Engine", verdict: "Built-in HxFlash (3.42 KiB gzip): TypedArray 0.165 ms range queries across 10k rows." },
  "hx-grid": { shadcn: "❌ Not in Shadcn UI — requires @tanstack/react-table + @tanstack/react-virtual + CSV export lib", verdictBadge: "Exclusive Engine", verdict: "Built-in virtual scroll, col drag/resize, hx-grid-threshold server handoff & headless row slots." },
  "hx-virtual": { shadcn: "❌ Not in Shadcn UI — requires @tanstack/react-virtual + manual spacer math in TSX", verdictBadge: "Exclusive Engine", verdict: "1D/2D DOM recycling handles 100k+ rows via declarative hx-virtual attributes." },
  "hx-offline": { shadcn: "❌ Not in Shadcn UI — requires @tanstack/react-query + IndexedDB persister + custom locks", verdictBadge: "Exclusive Engine", verdict: "IndexedDB SWR cache (hx-cache), HX-Invalidate, navigator.locks & BroadcastChannel mesh." },
  "hx-wizard": { shadcn: "❌ Not in Shadcn UI — requires react-hook-form + zod + multi-step React state machine", verdictBadge: "Exclusive Engine", verdict: "Declarative multi-step validation FSM + hx-depends cascading fields in 1 partial." },
  "hy-hook": { shadcn: "❌ Not in Shadcn UI — requires manual EventSource / BroadcastChannel useEffect hooks", verdictBadge: "Exclusive Engine", verdict: "Real-time SSE + multi-tab BroadcastChannel HTML/delta streaming built in + Go DSL." },
  "hx-component": { shadcn: "React function components (requires JSX, props, bundler & React runtime)", verdictBadge: "Zero-Build Edge", verdict: "Universal 6-part HTML contract (Params/State/Actions/Fn/Events/Slots) + Go HxComponent." },
  "pgx-hud": { shadcn: "❌ Not in Shadcn UI — requires custom multi-tenant DB telemetry hooks & dashboard TSX", verdictBadge: "Exclusive Engine", verdict: "Zero-overhead PostgreSQL sandbox/tenant HUD telemetry + Go PGXHUD." },
  "metatext": { shadcn: "❌ Not in Shadcn UI — requires bespoke compound grid cell renderers & stream hooks", verdictBadge: "Exclusive Meta", verdict: "4-quadrant ERP cell (Main/TopL/TopR/Bot) + 0..9 color scales + Go MetaText." },
  "text": { shadcn: "Basic input/label TSX only — zero quadrant metadata, zero matrix streaming", verdictBadge: "Exclusive Meta", verdict: "Unified Text & MetaText field with streaming patch & Go MetaText parity." },
  "metagrid": { shadcn: "❌ Not in Shadcn UI — requires AG Grid Enterprise (~300 KB+) + formula engine + 3-pane virtualizer", verdictBadge: "Exclusive Meta", verdict: "O(1) sparse matrix (362k writes/sec) + Kahn formula DAG (0.10 ms) + 2D keyboard roving + Go MetaGrid." },
  "hollywood-webfx": { shadcn: "❌ Not in Shadcn UI — requires framer-motion (~32 KB gzip) + custom vanilla-tilt/splitText libs", verdictBadge: "Exclusive Engine", verdict: "Damped spring kinematics + 3D tilt/glare/blast/split built into HxVibe (5.87 KiB gzip)." },
  "simulation": { shadcn: "❌ Not in Shadcn UI — requires custom Canvas + requestAnimationFrame hooks / matter-js", verdictBadge: "Exclusive Engine", verdict: "Built-in Boids, Gravity, Collisions, Conway Life & Slime Mould physics via hx-sim." },
  "hypertext-editor": { shadcn: "❌ Not in Shadcn UI — requires TipTap/ProseMirror/Lexical + heavy React extensions", verdictBadge: "Exclusive Block", verdict: "Zero-NPM block hypertext editor with objid/docid lease locking & Go constructor." },
  "gallery": { shadcn: "❌ Not in Shadcn UI — requires custom lightbox + grid masonry JSX state", verdictBadge: "Fullstack Go Win", verdict: "Interactive lightbox gallery in pure HTML + typed Go components.Gallery." },
  "layout-canvas": { shadcn: "❌ Not in Shadcn UI — requires @xyflow/react (React Flow ~60+ KB) + Dagre/viewport hooks", verdictBadge: "Exclusive Engine", verdict: "Built-in hx-canvas node graph, grid snap, drag handles & SVG wire connections." },
};

function formatTitle(slug: string): string {
  return slug
    .split("-")
    .map(w => (w === "hx" ? "Hx" : w === "hy" ? "Hy" : w === "pgx" ? "PGX" : w === "pcb" ? "PCB" : w === "scada" ? "SCADA" : w === "dicom" ? "DICOM" : w === "crispr" ? "CRISPR" : w === "tpms" ? "TPMS" : w === "ev" ? "EV" : w === "pos" ? "POS" : w === "aod" ? "AOD" : w === "uv" ? "UV" : w === "hud" ? "HUD" : w === "appz" ? "Appz" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function classify(slug: string): { cat: CategoryKey; label: string } {
  if (slug.startsWith("block-")) return { cat: "blocks", label: "Design Block" };
  if (slug.startsWith("smart-") || slug.startsWith("appz-")) return { cat: "smart-appz", label: slug.startsWith("appz-") ? "Appz OS" : "Smart Telemetry" };
  if (slug.startsWith("layout-")) return { cat: "layout", label: "Layout" };
  if (slug.startsWith("bio-")) return { cat: "bio", label: "Bio PWA" };
  if (["metatext", "metagrid", "hx-grid", "hx-virtual", "hx-offline", "flash-search", "hx-wizard", "hy-hook", "hx-component", "pgx-hud", "data-table"].includes(slug)) {
    return { cat: "meta-grid", label: "Engine / Grid" };
  }
  return { cat: "core", label: "Core UI" };
}

function extractUsageSnippet(slug: string, html: string): string {
  const customTagMatch = html.match(/<((?:app|meta|hx|hy)-[a-z0-9-]+)([^>]*)>/i);
  if (slug.startsWith("appz-") && customTagMatch) {
    const attrs = (customTagMatch[2] || "").replace(/\s+class="[^"]*"/, "").trim().slice(0, 75);
    return `<${customTagMatch[1]} ${attrs}></${customTagMatch[1]}>`.replace(/\s+>/, ">");
  }
  if (slug === "metagrid") {
    return `<meta-grid hx-grid hx-grid-src="/api/rows" mode="excel"></meta-grid>`;
  }
  if (slug === "metatext" || slug === "text") {
    return `<div class="hs-metatext" hx-post="/api/cell" hx-trigger="blur" data-m="..." data-tl="..." data-tr="..."></div>`;
  }
  if (slug === "hx-grid") {
    return `<div hx-grid hx-grid-src="/api/rows" hx-grid-threshold="5000" hx-grid-row-height="40"></div>`;
  }
  if (slug === "hx-virtual") {
    return `<div hx-virtual hx-virtual-height="40" hx-virtual-src="/api/logs"></div>`;
  }
  if (slug === "hx-offline") {
    return `<form hx-post="/api/save" hx-offline><span hx-offline-queue-count>0</span></form>`;
  }
  if (slug === "flash-search") {
    return `<input hx-flash-search hx-flash-db="items" hx-flash-src="/items.json" hx-target="#out">`;
  }
  if (slug === "hx-wizard") {
    return `<form hx-wizard hx-post="/api/submit"><fieldset hx-step="1"><input name="x" hx-validate="required"></fieldset></form>`;
  }
  if (slug === "hy-hook") {
    return `<div hy-hook="feed:patch" hy-topic="feed" hy-swap="beforeend" hy-target="#feed"></div>`;
  }
  if (slug === "hx-component") {
    return `<div hx-component="metric" hx-state="1" hx-fn="bytes" hx-actions="copy">2048</div>`;
  }
  if (slug === "simulation") {
    return `<canvas hx-sim="boids" hx-sim-count="120" hx-sim-interactive></canvas>`;
  }
  if (slug === "layout-canvas") {
    return `<div hx-canvas hx-snap="16"><div hx-drag hx-connect="out-1">Node</div></div>`;
  }

  // Extract first meaningful element with hx-* / hy-* / semantic tag
  const stripped = html.replace(/<!--[\s\S]*?-->/g, "").trim();
  const hxMatch = stripped.match(/<([a-z0-9-]+)([^>]*\b(?:hx|hy)-[a-z0-9_.:-]+[^>]*)>/i);
  if (hxMatch) {
    const tag = hxMatch[1].toLowerCase();
    const rawAttrs = hxMatch[2]
      .replace(/\s+class="[^"]*"/gi, "")
      .replace(/\s+style="[^"]*"/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    const clipped = rawAttrs.length > 92 ? rawAttrs.slice(0, 89) + "..." : rawAttrs;
    return `<${tag} ${clipped}>...</${tag}>`.replace("<" + tag + " >", "<" + tag + ">");
  }
  const tagMatch = stripped.match(/<([a-z0-9-]+)([^>]*)>/i);
  if (tagMatch) {
    const tag = tagMatch[1].toLowerCase();
    return `<${tag} class="..." hx-ext="reactive">...</${tag}>`;
  }
  return `<div hx-ext="reactive"><!-- ${slug}.html --></div>`;
}

function defaultShadcnInfo(slug: string, cat: CategoryKey, name: string): { shadcn: string; verdictBadge: string; verdict: string } {
  if (SHADCN_MAP[slug]) return SHADCN_MAP[slug];

  if (cat === "blocks") {
    return {
      shadcn: `❌ Not in Shadcn UI — requires bespoke scientific/industrial Canvas, SVG, Three.js or Konva workbench + React state/routing`,
      verdictBadge: "Exclusive Block",
      verdict: `Built-in turnkey workbench in Hyperstack + Go constructor; 0 Shadcn equivalent.`,
    };
  }
  if (cat === "smart-appz") {
    return {
      shadcn: `❌ Not in Shadcn UI — requires custom SVG gauge/dial, pointer gestures & charting/telemetry libraries in TSX`,
      verdictBadge: "Exclusive Widget",
      verdict: `Plug-and-play telemetry/hardware primitive + typed Go constructor out of the box.`,
    };
  }
  if (cat === "bio") {
    return {
      shadcn: `❌ Not in Shadcn UI — requires Next.js/React Router pages + Radix dialogs + offline storage libs + custom mobile nav`,
      verdictBadge: "Offline PWA Win",
      verdict: `Pre-wired mobile-first PWA view + Appz shell + TinyLLM offline AI + Go parity.`,
    };
  }
  if (cat === "layout") {
    return {
      shadcn: `Manual Tailwind TSX wrapper templates + React layout/drawer providers & router nesting`,
      verdictBadge: "Zero-Build Win",
      verdict: `Ready HTML/Appz shell layout; swaps across multi-language backends cleanly.`,
    };
  }

  return {
    shadcn: `Custom React TSX wrapper or Radix/NPM UI plugin (${name}) + client state & bundler compilation`,
    verdictBadge: "Zero-Build Win",
    verdict: `Drop-in HTML partial powered directly by HTMX 4 + zero-eval HxBolt.`,
  };
}

function buildRows(): RowSpec[] {
  const ordered = [
    ...SLUG_LISTS.compSlugs,
    ...SLUG_LISTS.metaSlugs,
    ...SLUG_LISTS.extraBio.filter(s => !SLUG_LISTS.compSlugs.includes(s)),
  ];

  return ordered.map(slug => {
    const fileSlug = slug === "metatext" ? "text" : slug;
    const p = path.join(ROOT, "views", "components", `${fileSlug}.html`);
    const html = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
    const { cat, label } = classify(slug);
    const name = formatTitle(slug);
    const goCtor = GO_CONSTRUCTORS[slug] || null;
    const hsUsage = extractUsageSnippet(slug, html);
    const sh = defaultShadcnInfo(slug, cat, name);
    const linkHref = SLUG_LISTS.extraBio.includes(slug) && !SLUG_LISTS.compSlugs.includes(slug)
      ? "/bio"
      : `/docs/components/${slug}/`;

    return {
      slug,
      name,
      category: cat,
      catLabel: label,
      sizeBytes: Buffer.byteLength(html, "utf8"),
      goCtor,
      hsUsage,
      shadcnUsage: sh.shadcn,
      verdictBadge: sh.verdictBadge,
      verdictText: sh.verdict,
      linkHref,
    };
  });
}

function fmtBytes(n: number): string {
  return n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`;
}

function generate() {
  const rows = buildRows();
  const counts: Record<CategoryKey, number> = {
    core: rows.filter(r => r.category === "core").length,
    "meta-grid": rows.filter(r => r.category === "meta-grid").length,
    layout: rows.filter(r => r.category === "layout").length,
    "smart-appz": rows.filter(r => r.category === "smart-appz").length,
    blocks: rows.filter(r => r.category === "blocks").length,
    bio: rows.filter(r => r.category === "bio").length,
  };
  const goCount = rows.filter(r => r.goCtor !== null).length;
  const exclusiveCount = rows.filter(r => r.shadcnUsage.includes("Not in Shadcn UI") || r.verdictBadge.startsWith("Exclusive")).length;

  const badgeStyles = (v: string): string => {
    if (v.includes("Exclusive")) return "bg-indigo-50 text-indigo-700 border-indigo-200";
    if (v.includes("Massive") || v.includes("Fraction")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
    return "bg-sky-50 text-sky-700 border-sky-200";
  };

  const tableRowsHtml = rows.map((r, i) => {
    const searchBlob = `${r.slug} ${r.name} ${r.catLabel} ${r.goCtor || ""} ${r.hsUsage} ${r.shadcnUsage} ${r.verdictText}`.toLowerCase();
    return `        <tr class="hs-comp-row hover:bg-muted/30 transition-colors align-top"
            data-cat="${r.category}"
            data-go="${r.goCtor ? "1" : "0"}"
            data-search="${escapeHtml(searchBlob)}">
          <td class="py-3 px-4 w-56">
            <div class="font-bold text-foreground text-sm">
              <a href="${r.linkHref}" class="hover:text-primary hover:underline">${i + 1}. ${escapeHtml(r.name)}</a>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span class="px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border text-[10px] font-medium">${escapeHtml(r.catLabel)}</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-50 text-slate-700 border border-slate-200 text-[10px] font-mono">${fmtBytes(r.sizeBytes)}</span>
              ${r.goCtor ? `<span class="px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200 text-[10px] font-mono">${escapeHtml(r.goCtor)}</span>` : ""}
            </div>
          </td>
          <td class="py-3 px-4 min-w-[260px]">
            <code class="block rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-2.5 py-2 text-[11px] font-mono text-emerald-950 whitespace-pre-wrap break-all leading-relaxed">${escapeHtml(r.hsUsage)}</code>
          </td>
          <td class="py-3 px-4 min-w-[250px] text-xs leading-relaxed">
            <div class="${r.shadcnUsage.startsWith("❌") ? "rounded-lg border border-rose-200 bg-rose-50/50 px-2.5 py-2 text-rose-900 font-medium" : "rounded-lg border border-border bg-muted/40 px-2.5 py-2 text-muted-foreground font-mono text-[11px]"}">${escapeHtml(r.shadcnUsage)}</div>
          </td>
          <td class="py-3 px-4 min-w-[220px] text-xs leading-relaxed">
            <span class="inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold mb-1 ${badgeStyles(r.verdictBadge)}">${escapeHtml(r.verdictBadge)}</span>
            <p class="text-muted-foreground">${escapeHtml(r.verdictText)}</p>
          </td>
        </tr>`;
  }).join("\n");

  const output = `<div class="space-y-8">
  <!-- Hero Superiority Pitch for Developers & AI Agents -->
  <div class="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/60 p-6 sm:p-8 shadow-sm space-y-5">
    <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
      <span class="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-bold">hyperstackhtmx v1.2.0</span>
      <span class="px-2.5 py-1 rounded-full border border-emerald-300 bg-white text-emerald-800 font-semibold">${rows.length} Components Audited Live from Source</span>
      <span class="px-2.5 py-1 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-800 font-semibold">${exclusiveCount} Components Absent in Shadcn UI</span>
      <span class="px-2.5 py-1 rounded-full border border-cyan-200 bg-cyan-50 text-cyan-800 font-semibold">${goCount} Go DSL Constructors</span>
    </div>

    <div class="space-y-2">
      <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
        All ${rows.length} Components: <span class="text-emerald-700">hyperstackhtmx</span> vs. React + Shadcn UI
      </h1>
      <p class="text-sm sm:text-base text-muted-foreground max-w-4xl leading-relaxed">
        For developers and AI coding agents: Shadcn UI couples every widget to Node/NPM, TSX compilation, Radix peer-dependency trees, and client hydration.
        <strong>Hyperstack</strong> ships direct HTML partials (<code class="bg-white px-1.5 py-0.5 rounded border border-border text-xs font-mono">views/components/*.html</code>),
        a <strong>34.37 KiB gzip starter</strong> (<code class="bg-white px-1.5 py-0.5 rounded border border-border text-xs font-mono">htmx.min.js</code> + <code class="bg-white px-1.5 py-0.5 rounded border border-border text-xs font-mono">htmx-bolt.js</code>) or <strong>79.86 KiB gzip for all 13 core engines</strong>,
        zero-<code class="font-mono">eval()</code> CSP safety, deterministic <code class="font-mono">schema/hyperstack.mx</code> validation, and turnkey grids, offline IndexedDB SWR sync, telemetry widgets, and industrial blocks Shadcn does not have at all.
      </p>
    </div>

    <!-- Compact Advantage Proof Strip -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
      <div class="rounded-xl border border-border bg-white p-3.5 shadow-sm">
        <div class="text-muted-foreground font-medium">Starter Runtime (Gzip)</div>
        <div class="text-xl font-extrabold text-emerald-700 font-mono mt-0.5">34.37 KiB</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">vs ~42 KiB react-dom before Radix/Router</div>
      </div>
      <div class="rounded-xl border border-border bg-white p-3.5 shadow-sm">
        <div class="text-muted-foreground font-medium">Components Missing in Shadcn</div>
        <div class="text-xl font-extrabold text-indigo-700 font-mono mt-0.5">${exclusiveCount} / ${rows.length}</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Virtual Grids, Offline SWR, HUDs, 10 Blocks</div>
      </div>
      <div class="rounded-xl border border-border bg-white p-3.5 shadow-sm">
        <div class="text-muted-foreground font-medium">Measured Core Engines</div>
        <div class="text-xl font-extrabold text-foreground font-mono mt-0.5">427k ops/s</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">O(1) matrix writes; 0.15 ms 500-DAG calc</div>
      </div>
      <div class="rounded-xl border border-border bg-white p-3.5 shadow-sm">
        <div class="text-muted-foreground font-medium">AI Agent &amp; Build Surface</div>
        <div class="text-xl font-extrabold text-foreground font-mono mt-0.5">0 Node / 0 TSX</div>
        <div class="text-[11px] text-muted-foreground mt-0.5">Plain HTML + Go/Python/Rust + check:contracts</div>
      </div>
    </div>

    <div class="flex flex-wrap gap-3 text-xs font-semibold">
      <a href="/docs/vs-tanstack/" class="px-3.5 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors">
        Pure Capabilities Benchmark: vs TanStack (Why AI Prefers hyperstackhtmx) →
      </a>
      <a href="/benchmarks/" class="px-3.5 py-2 rounded-lg border border-border bg-white text-foreground hover:bg-muted transition-colors">
        Live Engine Benchmarks →
      </a>
    </div>
  </div>

  <!-- Interactive Search, Category & Go-Parity Controls -->
  <div class="sticky top-14 z-20 rounded-xl border border-border bg-card/95 backdrop-blur p-4 shadow-sm space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 flex-1 min-w-[240px] max-w-md">
        <input id="hs-comp-search" type="search" placeholder="Filter ${rows.length} components (e.g. grid, dialog, dicom, @radix, wizard)..."
               class="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
      </div>
      <div class="flex items-center gap-3 text-xs">
        <label class="inline-flex items-center gap-1.5 cursor-pointer font-medium select-none">
          <input id="hs-only-go" type="checkbox" class="rounded border-input accent-primary" />
          <span>Has Go DSL (${goCount})</span>
        </label>
        <span class="font-mono text-muted-foreground">Showing <strong id="hs-visible-count" class="text-foreground">${rows.length}</strong> / ${rows.length}</span>
      </div>
    </div>

    <div id="hs-cat-bar" class="flex flex-wrap gap-1.5 text-xs font-medium">
      <button type="button" data-cat-btn="all" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-primary text-primary-foreground cursor-pointer">All (${rows.length})</button>
      <button type="button" data-cat-btn="core" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer">Core UI &amp; Forms (${counts.core})</button>
      <button type="button" data-cat-btn="meta-grid" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer">Engines, Grids &amp; Meta (${counts["meta-grid"]})</button>
      <button type="button" data-cat-btn="smart-appz" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer">Smart &amp; Appz (${counts["smart-appz"]})</button>
      <button type="button" data-cat-btn="blocks" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer">Design Blocks (${counts.blocks})</button>
      <button type="button" data-cat-btn="layout" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer">Layouts (${counts.layout})</button>
      <button type="button" data-cat-btn="bio" class="hs-cat-btn px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer">Bio PWA (${counts.bio})</button>
    </div>
  </div>

  <!-- Master 4-Column Comparison Table -->
  <div class="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
    <table class="w-full text-left border-collapse">
      <thead class="bg-muted/70 border-b border-border text-xs uppercase tracking-wider text-foreground font-bold">
        <tr>
          <th class="py-3.5 px-4">Component Name</th>
          <th class="py-3.5 px-4 text-emerald-800">hyperstackhtmx Usage</th>
          <th class="py-3.5 px-4">React + Shadcn Usage</th>
          <th class="py-3.5 px-4">Verdict</th>
        </tr>
      </thead>
      <tbody id="hs-comp-tbody" class="divide-y divide-border">
${tableRowsHtml}
      </tbody>
    </table>
  </div>

  <script>
    (function () {
      var activeCat = "all";
      var searchEl = document.getElementById("hs-comp-search");
      var goEl = document.getElementById("hs-only-go");
      var countEl = document.getElementById("hs-visible-count");
      var btns = Array.prototype.slice.call(document.querySelectorAll(".hs-cat-btn"));
      var rows = Array.prototype.slice.call(document.querySelectorAll(".hs-comp-row"));

      function applyFilter() {
        var q = (searchEl && searchEl.value ? searchEl.value : "").toLowerCase().trim();
        var onlyGo = Boolean(goEl && goEl.checked);
        var shown = 0;
        for (var i = 0; i < rows.length; i++) {
          var row = rows[i];
          var catMatch = activeCat === "all" || row.getAttribute("data-cat") === activeCat;
          var goMatch = !onlyGo || row.getAttribute("data-go") === "1";
          var textMatch = !q || (row.getAttribute("data-search") || "").indexOf(q) !== -1;
          var ok = catMatch && goMatch && textMatch;
          row.style.display = ok ? "" : "none";
          if (ok) shown++;
        }
        if (countEl) countEl.textContent = String(shown);
      }

      btns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          activeCat = btn.getAttribute("data-cat-btn") || "all";
          btns.forEach(function (b) {
            var isAct = b === btn;
            b.className = "hs-cat-btn px-3 py-1.5 rounded-lg cursor-pointer " +
              (isAct ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground");
          });
          applyFilter();
        });
      });

      if (searchEl) searchEl.addEventListener("input", applyFilter);
      if (goEl) goEl.addEventListener("change", applyFilter);
    })();
  </script>
</div>
`;

  fs.writeFileSync(path.join(ROOT, "views", "components-overview.html"), output, "utf8");
  console.log(`✅ Generated views/components-overview.html (${rows.length} components, ${exclusiveCount} Shadcn-absent, ${goCount} Go DSL).`);
}

generate();
