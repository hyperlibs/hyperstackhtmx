package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed public views schema
var embeddedAssets embed.FS

func readAsset(relSlashPath string) ([]byte, error) {
	clean := strings.TrimPrefix(path.Clean("/"+relSlashPath), "/")
	if os.Getenv("HYPERSTACK_LIVE_DISK") == "1" {
		if data, err := os.ReadFile(filepath.FromSlash(clean)); err == nil {
			return data, nil
		}
	}
	if data, err := embeddedAssets.ReadFile(clean); err == nil {
		return data, nil
	}
	return os.ReadFile(filepath.FromSlash(clean))
}

func serveAsset(w http.ResponseWriter, relSlashPath string, contentType string) bool {
	data, err := readAsset(relSlashPath)
	if err != nil {
		return false
	}
	if contentType == "" {
		contentType = mime.TypeByExtension(path.Ext(relSlashPath))
	}
	if contentType != "" {
		w.Header().Set("Content-Type", contentType)
	}
	_, _ = w.Write(data)
	return true
}

type GoDiagEvent struct {
	ID        string `json:"id"`
	Timestamp string `json:"timestamp"`
	TimeMs    int64  `json:"timeMs"`
	Code      string `json:"code"`
	Category  string `json:"category"`
	Severity  string `json:"severity"`
	URL       string `json:"url"`
	Culprit   string `json:"culprit"`
	Target    string `json:"target,omitempty"`
	Message   string `json:"message"`
	Status    int    `json:"status,omitempty"`
	FixHint   string `json:"fixHint"`
	Stack     string `json:"stack,omitempty"`
}

var (
	diagMu   sync.Mutex
	diagLogs []GoDiagEvent
)

func recordGoDiag(e GoDiagEvent) {
	diagMu.Lock()
	defer diagMu.Unlock()
	if e.ID == "" {
		e.ID = fmt.Sprintf("diag-%x", rand.Int63()&0xffffffff)
	}
	if e.Timestamp == "" {
		e.Timestamp = time.Now().Format("15:04:05")
	}
	if e.TimeMs == 0 {
		e.TimeMs = time.Now().UnixMilli()
	}
	if len(diagLogs) > 0 {
		top := diagLogs[0]
		if top.Code == e.Code && top.Culprit == e.Culprit && (e.TimeMs-top.TimeMs) < 1000 {
			return
		}
	}
	diagLogs = append([]GoDiagEvent{e}, diagLogs...)
	if len(diagLogs) > 200 {
		diagLogs = diagLogs[:200]
	}
}

var gettingStarted = []string{
	"introduction", "installation", "atomic-precision", "rosetta-stone", "common-ai-hallucinations", "directives-guide",
}

var componentsList = []string{
	"accordion", "alert", "alert-dialog", "aspect-ratio", "avatar", "avatar-group", "badge", "banner",
	"breadcrumb", "button", "button-group", "calendar", "card", "carousel", "checkbox", "checkbox-group",
	"chip", "collapsible", "color-picker", "combobox", "command", "container", "context-menu", "data-table",
	"date-picker", "dialog", "divider", "drawer", "dropdown-menu", "empty-state", "error-message",
	"file-upload", "flash-search", "form", "gallery", "hover-card", "hypertext-editor", "icon", "image", "indicator", "input", "input-otp", "kbd", "label",
	"layout-block", "layout-canvas", "layout-grid", "layout-page", "layout-print", "layout-scaffold", "layout-web", "layout-mweb", "layout-mapp",
	"link", "list", "list-item", "loading-spinner", "masonry-grid", "menubar", "message-bubble",
	"navigation-menu", "notification", "number-input", "page-header", "pagination", "panel",
	"password-input", "pin-input", "popover", "profile-badge", "progress", "progress-bar", "pulse",
	"radio-button", "radio-group", "rating", "resizable", "ribbon", "scroll-area", "search-input",
	"select", "separator", "sheet", "sidebar", "skeleton", "slider", "slider-range", "snackbar", "splitter",
	"stat-card", "stepper", "submenu", "switch", "table", "tabs", "tag", "text", "textarea", "timeline",
	"time-picker", "toast", "toggle", "toggle-group", "toggle-switch", "toolbar", "tooltip", "tree-view", "user-card",
	"video-player", "watermark", "wizard", "hx-wizard", "date-range-picker", "hx-grid", "hx-virtual", "hx-offline", "hollywood-webfx",
	"block-pathology-lab", "block-radiology-dicom", "block-biology-atlas", "block-crispr-studio", "block-genomic-map",
	"block-civil-architect", "block-marine-navigation", "block-agriculture-precision", "block-energy-scada", "block-pcb-semiconductor",
	"appz-gauge", "appz-keypad", "appz-statusbar", "appz-swipeout", "appz-thermostat", "simulation", "sortable-item",
	"smart-air-quality-pill", "smart-ambient-aod-clock", "smart-car-cockpit-hud", "smart-conveyor-belt",
	"smart-drive-mode", "smart-ev-battery-range", "smart-forecast-daily", "smart-heart-rate",
	"smart-lighting-dimmer", "smart-pos-cashier", "smart-relay-switchboard", "smart-rotary-volume",
	"smart-smart-lock", "smart-solar-power-flow", "smart-step-activity-rings", "smart-thermostat-dual-zone",
	"smart-tire-pressure-tpms", "smart-turn-by-turn-nav", "smart-uv-index-dial", "smart-weather-hero",
	"smart-wind-compass",
	"hy-hook",
	"hx-component",
	"pgx-hud",
	"bio-details",
	"bio-feed",
	"bio-invite",
	"bio-links",
	"bio-navbar",
	"bio-profile",
	"bio-talk",
	"metatext",
	"metagrid",
}

func formatName(slug string) string {
	parts := strings.Split(slug, "-")
	for i, p := range parts {
		if len(p) > 0 {
			parts[i] = strings.ToUpper(p[:1]) + p[1:]
		}
	}
	return strings.Join(parts, " ")
}

func buildSidebar(active string) string {
	var sb strings.Builder
	ovActive := "text-foreground font-medium hover:bg-accent/50"
	if active == "__overview__" {
		ovActive = "bg-accent font-semibold text-accent-foreground"
	}
	tsActive := "text-foreground font-medium hover:bg-accent/50"
	if active == "__vs_tanstack__" {
		tsActive = "bg-accent font-semibold text-accent-foreground"
	}
	hfActive := "text-foreground font-medium hover:bg-accent/50"
	if active == "__hyperformats__" {
		hfActive = "bg-accent font-semibold text-accent-foreground"
	}
	sb.WriteString(`<div class="mb-4 space-y-1">`)
	sb.WriteString(fmt.Sprintf(`<a href="/docs/components" class="block rounded-md px-3 py-1.5 text-sm %s transition-colors">Overview &amp; Benchmark (vs Shadcn)</a>`, ovActive))
	sb.WriteString(fmt.Sprintf(`<a href="/docs/vs-tanstack" class="block rounded-md px-3 py-1.5 text-sm %s transition-colors">Capabilities: vs TanStack</a>`, tsActive))
	sb.WriteString(fmt.Sprintf(`<a href="/docs/hyperformats" class="block rounded-md px-3 py-1.5 text-sm %s transition-colors">Hyperformats: .fx, .mx &amp; .vss</a>`, hfActive))
	sb.WriteString(`<a href="/vibe/uikit" class="block rounded-md px-3 py-1.5 text-sm text-indigo-600 font-semibold hover:bg-accent/50 transition-colors">✨ Vibe UIKit Studio</a>`)
	sb.WriteString(`</div>`)
	sb.WriteString(`<div class="mb-6"><h4 class="mb-2 px-3 text-sm font-semibold tracking-tight">Getting Started</h4><div class="space-y-1">`)
	for _, c := range gettingStarted {
		isActive := c == active
		activeClass := "text-muted-foreground hover:text-foreground hover:bg-accent/50"
		if isActive {
			activeClass = "bg-accent font-medium text-accent-foreground"
		}
		sb.WriteString(fmt.Sprintf(`<a href="/docs/components/%s" class="block rounded-md px-3 py-1.5 text-sm %s transition-colors">%s</a>`+"\n", c, activeClass, formatName(c)))
	}
	sb.WriteString(`</div></div><div><h4 class="mb-2 px-3 text-sm font-semibold tracking-tight">Components</h4><div class="space-y-1">`)
	for _, c := range componentsList {
		isActive := c == active
		activeClass := "text-muted-foreground hover:text-foreground hover:bg-accent/50"
		if isActive {
			activeClass = "bg-accent font-medium text-accent-foreground"
		}
		sb.WriteString(fmt.Sprintf(`<a href="/docs/components/%s" class="block rounded-md px-3 py-1.5 text-sm %s transition-colors">%s</a>`+"\n", c, activeClass, formatName(c)))
	}
	sb.WriteString(`</div></div>`)
	return sb.String()
}

func escapeHTML(s string) string {
	s = strings.ReplaceAll(s, "&", "&amp;")
	s = strings.ReplaceAll(s, "<", "&lt;")
	s = strings.ReplaceAll(s, ">", "&gt;")
	s = strings.ReplaceAll(s, "\"", "&quot;")
	return s
}

func buildComponentPage(slug string) string {
	isOverview := slug == "__overview__"
	isVsTanstack := slug == "__vs_tanstack__"
	isHyperformats := slug == "__hyperformats__"
	isWide := isOverview || isVsTanstack || isHyperformats
	name := formatName(slug)
	if isVsTanstack {
		name = "hyperstackhtmx vs TanStack Capabilities"
	} else if isHyperformats {
		name = "Hyperformats: .fx & .mx vs Legacy Formats"
	} else if isOverview {
		name = "Components Overview & Benchmark"
	}
	sidebar := buildSidebar(slug)
	assetPath := "views/components/" + slug + ".html"
	if isVsTanstack {
		assetPath = "views/vs-tanstack.html"
	} else if isHyperformats {
		assetPath = "views/hyperformats.html"
	} else if isOverview {
		assetPath = "views/components-overview.html"
	} else if slug == "metatext" {
		assetPath = "views/components/text.html"
	}
	sourceBytes, err := readAsset(assetPath)
	sourceHTML := "<!-- Component source not found -->"
	if err == nil {
		sourceHTML = string(sourceBytes)
	}

	bodyHTML := ""
	if isWide {
		bodyHTML = fmt.Sprintf(`<div class="flex-1 p-6 sm:p-8 max-w-7xl mx-auto w-full">%s</div>`, sourceHTML)
	} else {
		bodyHTML = fmt.Sprintf(`<div class="flex-1 p-8 max-w-5xl mx-auto w-full space-y-8">
        <div class="space-y-2">
          <h1 class="text-3xl font-extrabold tracking-tight">%s</h1>
          <p class="text-muted-foreground text-sm">Interactive native hypermedia component for Hyperstack.</p>
        </div>
        <div class="rounded-xl border border-border bg-card p-6 shadow-sm overflow-hidden">
          %s
        </div>
        <div class="space-y-3">
          <h2 class="text-lg font-bold tracking-tight">Source Code</h2>
          <div class="code-block"><code><pre class="whitespace-pre-wrap">%s</pre></code></div>
        </div>
      </div>`, name, sourceHTML, escapeHTML(sourceHTML))
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>%s — hyperstackhtmx (Go Engine)</title>
  <script src="/vendor/htmx.min.js"></script>
  <script src="/htmx-bolt.js"></script>
  <script src="/htmx-flash.js"></script>
  <script src="/htmx-form.js"></script>
  <script src="/htmx-vibe.js"></script>
  <script src="/htmx-a11y.js"></script>
  <script src="/htmx-virtual.js"></script>
  <script src="/htmx-grid.js"></script>
  <script src="/htmx-offline.js"></script>
  <script src="/htmx-devtools.js"></script>
  <script src="/htmx-canvas.js"></script>
  <link rel="stylesheet" href="/styles.css">
  <style>
    .code-block { background: #1e293b; color: #e2e8f0; border-radius: 0.5rem; padding: 1rem; overflow-x: auto; font-size: 0.8rem; line-height: 1.6; }
    .code-block code { font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace; }
  </style>
</head>
<body class="bg-background text-foreground antialiased min-h-screen">
  <div class="flex min-h-screen">
    <aside id="doc-sidebar" class="hidden lg:flex w-60 flex-col border-r border-border bg-card overflow-y-auto sticky top-0 h-screen">
      <div class="flex h-14 items-center border-b border-border px-4">
        <a href="/" class="flex items-center gap-2">
          <svg class="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>
          <span class="font-bold text-lg tracking-tight">hyperstackhtmx</span>
        </a>
      </div>
      <div class="flex-1 p-3 overflow-y-auto">%s</div>
    </aside>
    <main class="flex-1 flex flex-col min-w-0">
      <header class="h-14 border-b border-border flex items-center justify-between px-6 bg-card sticky top-0 z-30">
        <div class="flex items-center gap-4">
          <h1 class="font-semibold text-base">%s</h1>
          <a href="/demo" class="text-xs bg-primary/10 text-primary font-medium px-2.5 py-1 rounded-full hover:bg-primary/20 transition-colors">Live Demos Hub</a>
        </div>
        <a href="https://github.com/hyperlibs/hyperstackhtmx" target="_blank" class="text-xs text-muted-foreground hover:text-foreground">GitHub ↗</a>
      </header>
      %s
    </main>
  </div>
</body>
</html>`, name, sidebar, name, bodyHTML)
}

type Invoice struct {
	ID       string `json:"id"`
	Customer string `json:"customer"`
	Amount   string `json:"amount"`
	Status   string `json:"status"`
	Date     string `json:"date"`
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}

	customers := []string{"Acme Corp", "Globex LLC", "Initech", "Umbrella Co", "Stark Industries", "Wayne Enterprises", "Cyberdyne", "Soylent Corp"}
	statuses := []string{"Paid", "Pending", "Overdue", "Draft", "Processing"}

	mux := http.NewServeMux()

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		p := r.URL.Path
		if len(p) > 1 && strings.HasSuffix(p, "/") {
			p = strings.TrimSuffix(p, "/")
		}

		if p == "" || p == "/" || p == "/index.html" {
			serveAsset(w, "views/landing.html", "text/html; charset=utf-8")
			return
		}

		if p == "/demo" || p == "/demos" {
			serveAsset(w, "views/demos-hub.html", "text/html; charset=utf-8")
			return
		}

		if p == "/benchmarks" || p == "/docs/benchmarks" {
			serveAsset(w, "views/benchmarks.html", "text/html; charset=utf-8")
			return
		}

		if p == "/app/tailadmin" || p == "/demo/tailadmin" {
			serveAsset(w, "views/app-tailadmin.html", "text/html; charset=utf-8")
			return
		}

		if p == "/app/erp" || p == "/demo/erp" {
			serveAsset(w, "views/app-erp.html", "text/html; charset=utf-8")
			return
		}

		if p == "/app/hypersheet" || p == "/demo/hypersheet" {
			serveAsset(w, "views/app-hypersheet.html", "text/html; charset=utf-8")
			return
		}

		if p == "/app/universe" || p == "/demo/universe" || p == "/cosmos" {
			serveAsset(w, "views/app-universe.html", "text/html; charset=utf-8")
			return
		}

		if p == "/app/mobile" || p == "/demo/mobile" || p == "/mobile" || p == "/appz" {
			serveAsset(w, "views/app-mobile.html", "text/html; charset=utf-8")
			return
		}

		// Distinct URLs for Bio App, Tabs & Deep-link Control
		if p == "/bio" || p == "/demo/bio" || p == "/app/bio" || p == "/app-bio" || strings.HasPrefix(p, "/bio/") || strings.HasPrefix(p, "/demo/bio/") {
			serveAsset(w, "views/app-bio.html", "text/html; charset=utf-8")
			return
		}

		// Telemetry & Continuous Updates Diag API
		if p == "/api/bio/diag" || p == "/bio/diag" {
			w.Header().Set("Content-Type", "application/json")
			diag := map[string]interface{}{
				"status":    "online",
				"service":   "Hyperstack Bio",
				"timestamp": time.Now().UnixMilli(),
				"distinct_urls": map[string]string{
					"profile":   "/bio/details",
					"links":     "/bio/links",
					"feed":      "/bio/feed",
					"talk":      "/bio/talk",
					"talkback":  "/bio/talk/back",
					"invite":    "/bio/invite",
					"diag":      "/api/bio/diag",
					"qa":        "/api/bio/qa",
					"links_api": "/api/bio/links",
				},
				"diagnostics": map[string]interface{}{
					"rate_limit_seconds": 60,
					"starter_credits":    3,
					"preloaded_qa_count": 7,
					"zero_scrollbars":    true,
					"flutter_shell":      true,
					"font_scaling":       "2x",
				},
			}
			json.NewEncoder(w).Encode(diag)
			return
		}

		// Live Contextual QA Store for Continuous Updates
		if p == "/api/bio/qa" {
			w.Header().Set("Content-Type", "application/json")
			qaList := []map[string]interface{}{
				{"id": "qa-preload-1", "question": "Where are you now? 📍", "asker": "@sarah", "status": "answered"},
				{"id": "qa-preload-2", "question": "What is your morning coffee routine? ☕️", "asker": "@marcus", "status": "answered"},
				{"id": "qa-preload-3", "question": "Do you have a girlfriend? 👀", "asker": "@priya", "status": "answered"},
				{"id": "qa-preload-4", "question": "Top projects you are shipping? 🚀", "asker": "@dev_alex", "status": "answered"},
				{"id": "qa-preload-5", "question": "What mechanical keyboard switches do you use? ⌨️", "asker": "@keeb_fan", "status": "answered"},
				{"id": "qa-preload-6", "question": "Favorite tech stack for 2026? 💻", "asker": "@persong", "status": "answered"},
				{"id": "qa-preload-7", "question": "Are you free for speaking at the systems conference? 🎤", "asker": "@organizer", "status": "answered"},
			}
			json.NewEncoder(w).Encode(qaList)
			return
		}

		if p == "/api/bio/links" {
			w.Header().Set("Content-Type", "application/json")
			links := []map[string]interface{}{
				{"id": "hyperstack", "title": "hyperstackhtmx Framework", "url": "https://github.com/hyperlibs/hyperstackhtmx", "category": "projects", "stars": 8420},
				{"id": "hypersheet", "title": "Hypersheet Live Cloud", "url": "/demo/hypersheet", "category": "projects", "rows": 100000},
				{"id": "appzos", "title": "AppzOS Mobile Platform", "url": "/demo/mobile", "category": "projects", "modes": 8},
			}
			json.NewEncoder(w).Encode(links)
			return
		}

		if p == "/app/dicom" || p == "/demo/dicom" || p == "/dicom" {
			serveAsset(w, "views/app-dicom.html", "text/html; charset=utf-8")
			return
		}

		if p == "/vibe/uikit" || p == "/uikit" {
			serveAsset(w, "views/vibe-uikit.html", "text/html; charset=utf-8")
			return
		}

		if p == "/styles.css" {
			serveAsset(w, "public/styles/output.css", "text/css; charset=utf-8")
			return
		}

		if p == "/api/pgx/status" {
			if r.Header.Get("HX-Request") == "true" {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				fmt.Fprint(w, `<div id="pgx-status-pill" class="inline-flex items-center gap-2 text-xs font-mono text-emerald-400">PGX Preview Mock • 136 MB RSS • 1,003 DBs • Mint P50: 6.2ms</div>`)
				return
			}
			status := map[string]interface{}{
				"memory": map[string]interface{}{
					"rss_bytes":          142606336,
					"session_limit_mb":   256,
					"database_limit_mb":  512,
					"runtime_limit_mb":   3072,
				},
				"connections": 42,
				"databases": map[string]interface{}{
					"total":     1003,
					"ephemeral": 998,
					"spares":    8,
					"pinned":    2,
				},
				"janitor": map[string]interface{}{
					"prefix":        "tdb_",
					"pool_size":     8,
					"pending_mints": 0,
				},
			}
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(status)
			return
		}

		if p == "/api/diag/log" && r.Method == "POST" {
			var evt GoDiagEvent
			if err := json.NewDecoder(r.Body).Decode(&evt); err == nil {
				recordGoDiag(evt)
				w.Header().Set("Content-Type", "application/json")
				diagMu.Lock()
				count := len(diagLogs)
				diagMu.Unlock()
				json.NewEncoder(w).Encode(map[string]interface{}{"ok": true, "count": count})
			} else {
				w.WriteHeader(http.StatusBadRequest)
				json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			}
			return
		}

		if p == "/api/diag/logs" {
			diagMu.Lock()
			logsCopy := make([]GoDiagEvent, len(diagLogs))
			copy(logsCopy, diagLogs)
			diagMu.Unlock()

			errors, warnings, routes404, cssAssets, htmxSwaps := 0, 0, 0, 0, 0
			for _, e := range logsCopy {
				if e.Severity == "CRITICAL" || e.Severity == "ERROR" {
					errors++
				}
				if e.Severity == "WARNING" {
					warnings++
				}
				if e.Category == "404_ROUTE" || strings.Contains(e.Code, "404") {
					routes404++
				}
				if e.Category == "CSS_ASSET" {
					cssAssets++
				}
				if e.Category == "HTMX_SWAP" {
					htmxSwaps++
				}
			}
			health := "100%"
			if len(logsCopy) > 0 {
				score := 100 - (errors * 5)
				if score < 0 {
					score = 0
				}
				health = fmt.Sprintf("%d%%", score)
			}

			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]interface{}{
				"logs": logsCopy,
				"stats": map[string]interface{}{
					"total":      len(logsCopy),
					"errors":     errors,
					"warnings":   warnings,
					"routes404":  routes404,
					"cssAssets":  cssAssets,
					"htmxSwaps":  htmxSwaps,
					"health":     health,
				},
			})
			return
		}

		if p == "/api/diag/clear" && (r.Method == "POST" || r.Method == "DELETE") {
			diagMu.Lock()
			diagLogs = nil
			diagMu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]interface{}{"ok": true, "count": 0})
			return
		}

		if p == "/api/diag/simulate" && r.Method == "POST" {
			var body map[string]string
			json.NewDecoder(r.Body).Decode(&body)
			simType := body["type"]
			if simType == "" {
				simType = "404"
			}
			evt := GoDiagEvent{
				Code:     "SERVER_404_SIMULATED",
				Category: "404_ROUTE",
				Severity: "ERROR",
				URL:      "/demo/missing-page-simulation",
				Culprit:  "/demo/missing-page-simulation",
				Status:   404,
				Message:  "Simulated 404: Route /demo/missing-page-simulation was requested",
				FixHint:  "Create route handler in server.go / server.ts.",
			}
			if simType == "css" {
				evt = GoDiagEvent{
					Code:     "CSS_ASSET_404_SIMULATED",
					Category: "CSS_ASSET",
					Severity: "ERROR",
					URL:      "/demo/tailadmin",
					Culprit:  "/css/missing-theme.css",
					Message:  "Simulated CSS load error: /css/missing-theme.css not found",
					FixHint:  "Verify stylesheet path or compile with bun run build:css.",
				}
			} else if simType == "swap" {
				evt = GoDiagEvent{
					Code:     "HTMX_SWAP_ERROR_SIMULATED",
					Category: "HTMX_SWAP",
					Severity: "ERROR",
					URL:      "/demo/tailadmin",
					Culprit:  "/api/ward/telemetry",
					Target:   "#ward-stream",
					Status:   500,
					Message:  "Simulated HTMX Swap Failure: 500 Internal Server Error",
					FixHint:  "Inspect backend stack trace and ensure valid HTML response.",
				}
			} else if simType == "js" {
				evt = GoDiagEvent{
					Code:     "RUNTIME_EXCEPTION_SIMULATED",
					Category: "RUNTIME_JS",
					Severity: "CRITICAL",
					URL:      "/demo/tailadmin",
					Culprit:  "admin-analytics.ts:142",
					Message:  "TypeError: Simulated null pointer dereference in analytics feed",
					FixHint:  "Add optional chaining before accessing properties on stream.",
				}
			}
			recordGoDiag(evt)
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]interface{}{"ok": true, "entry": evt})
			return
		}

		if p == "/api/erp-invoices.json" {
			countStr := r.URL.Query().Get("count")
			count := 10000
			if c, err := strconv.Atoi(countStr); err == nil && c > 0 {
				count = c
			}

			invoices := make([]Invoice, count)
			now := time.Now()
			for i := 0; i < count; i++ {
				invoices[i] = Invoice{
					ID:       fmt.Sprintf("INV-%d", 100000+i),
					Customer: customers[i%len(customers)],
					Amount:   fmt.Sprintf("%.2f", 100.0+rand.Float64()*4900.0),
					Status:   statuses[i%len(statuses)],
					Date:     now.Add(-time.Duration(i) * 24 * time.Hour).Format("2006-01-02"),
				}
			}
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(invoices)
			return
		}

		// Component docs overview, TanStack comparison & individual slugs
		if p == "/docs/hyperformats" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprint(w, buildComponentPage("__hyperformats__"))
			return
		}
		if p == "/docs/vs-tanstack" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprint(w, buildComponentPage("__vs_tanstack__"))
			return
		}
		if p == "/docs/components" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprint(w, buildComponentPage("__overview__"))
			return
		}
		if strings.HasPrefix(p, "/docs/components/") {
			slug := strings.TrimPrefix(p, "/docs/components/")
			for _, item := range append(componentsList, gettingStarted...) {
				if item == slug {
					w.Header().Set("Content-Type", "text/html; charset=utf-8")
					fmt.Fprint(w, buildComponentPage(slug))
					return
				}
			}
		}

		if p == "/docs" || p == "/docs/1.0" || p == "/docs/release-1.0" {
			serveAsset(w, "public/docs/index.html", "text/html; charset=utf-8")
			return
		}

		if p == "/schema/hyperstack.mx" {
			serveAsset(w, "schema/hyperstack.mx", "text/plain; charset=utf-8")
			return
		}
		if p == "/schema/hyperstack.json" {
			serveAsset(w, "schema/hyperstack.json", "application/json; charset=utf-8")
			return
		}

		// Embedded / Public files (Zero-dependency //go:embed binary serving)
		publicRel := "public" + path.Clean("/"+p)
		if data, err := readAsset(publicRel); err == nil {
			if p == "/sw.js" {
				w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
				w.Header().Set("Service-Worker-Allowed", "/")
			} else if strings.HasPrefix(p, "/vendor/") {
				w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
			} else {
				w.Header().Set("Cache-Control", "public, max-age=3600")
			}
			if ct := mime.TypeByExtension(path.Ext(p)); ct != "" {
				w.Header().Set("Content-Type", ct)
			} else if strings.HasSuffix(p, ".mx") {
				w.Header().Set("Content-Type", "text/mx; charset=utf-8")
			} else if strings.HasSuffix(p, ".vss") || strings.HasSuffix(p, ".fx") {
				w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			}
			_, _ = w.Write(data)
			return
		}

		recordGoDiag(GoDiagEvent{
			Code:     "SERVER_404_NOT_FOUND",
			Category: "404_ROUTE",
			Severity: "ERROR",
			URL:      p,
			Culprit:  p,
			Status:   404,
			Message:  fmt.Sprintf("HTTP 404 Not Found: %s", p),
			FixHint:  "Ensure route is mapped in server.go / server.ts or file is placed in public/.",
		})
		http.NotFound(w, r)
	})

	log.Printf("🚀 Hyperstack Pure Go Server running at http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
