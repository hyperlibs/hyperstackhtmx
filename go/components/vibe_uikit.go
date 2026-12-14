package components

import (
	"fmt"
	"html"
	"strings"
)

// VibeSurface identifies a compiled .vss morphism surface preset.
type VibeSurface string

const (
	SurfaceFlat       VibeSurface = ""
	SurfaceGlass      VibeSurface = "vss-glass"
	SurfaceGlassHeavy VibeSurface = "vss-glass-heavy"
	SurfaceNeo        VibeSurface = "vss-neo"
	SurfaceNeoInset   VibeSurface = "vss-neo-inset"
	SurfaceClay       VibeSurface = "vss-clay"
	SurfaceObsidian   VibeSurface = "vss-obsidian"
	SurfaceTile       VibeSurface = "vss-tile"
)

// VibeShellProps configures an all-device hyperstackhtmx + .vss application shell.
type VibeShellProps struct {
	Title    string
	Theme    string // "dark" | "light" | "auto"
	ViewMode string // "Mob-P" | "Mob-H" | "Tab-P" | "Tab-H" | "OS-H" | "TV-H"
	Mode     string // "mobile" | "game" | "os" | "iot"
	Aurora   bool
	Head     Component
	Header   Component
	Body     Component
	NavBar   Component
	Overlays []Component
}

// VibeAppShell renders a zero-Node HTMX 4 + HxVibe + AppzOS shell wired to /styles.css (.vss).
func VibeAppShell(p VibeShellProps) Component {
	themeAttr := ""
	if p.Theme == "dark" || p.Theme == "light" {
		themeAttr = fmt.Sprintf(` data-theme="%s"`, p.Theme)
	}
	viewModeAttr := ""
	if p.ViewMode != "" {
		viewModeAttr = fmt.Sprintf(` view-mode="%s"`, html.EscapeString(p.ViewMode))
	}
	modeAttr := ""
	if p.Mode != "" {
		modeAttr = fmt.Sprintf(` mode="%s"`, html.EscapeString(p.Mode))
	}
	bodyClass := "min-h-dvh flex flex-col antialiased"
	if p.Aurora {
		bodyClass += " vss-canvas vss-aurora-fixed"
	}

	var overlays strings.Builder
	for _, ov := range p.Overlays {
		overlays.WriteString(ov.Render())
	}

	out := fmt.Sprintf(`<!DOCTYPE html>
<html lang="en"%s>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title>%s — hyperstackhtmx</title>
  <script src="/vendor/htmx.min.js"></script>
  <script src="/htmx-bolt.js"></script>
  <script src="/htmx-vibe.js"></script>
  <script src="/appz.js"></script>
  <link rel="stylesheet" href="/styles.css">
  %s
</head>
<body class="%s">
  <app-shellui%s%s class="flex-1 flex flex-col relative">
    %s
    <main class="flex-1 w-full">
      %s
    </main>
    %s
    %s
  </app-shellui>
</body>
</html>`,
		themeAttr,
		html.EscapeString(p.Title),
		p.Head.Render(),
		bodyClass,
		viewModeAttr,
		modeAttr,
		p.Header.Render(),
		p.Body.Render(),
		p.NavBar.Render(),
		overlays.String(),
	)
	return Component{html: out}
}

// VibeSurfaceCardProps renders a .vss morphism card with optional accent bar and pointer shader.
type VibeSurfaceCardProps struct {
	Surface       VibeSurface
	AccentColor   string
	ShowAccentBar bool
	Spotlight     bool
	Tilt          bool
	Ripple        bool
	Class         string
	Body          Component
}

// VibeSurfaceCard wraps children inside a Glass, Neo, Clay, or Obsidian surface.
func VibeSurfaceCard(p VibeSurfaceCardProps) Component {
	surface := p.Surface
	if surface == "" {
		surface = SurfaceGlass
	}
	classes := []string{string(surface), "p-4"}
	if p.ShowAccentBar {
		classes = append(classes, "vss-call-accent")
	}
	if p.Class != "" {
		classes = append(classes, p.Class)
	}

	var vibeTokens []string
	if p.Spotlight {
		vibeTokens = append(vibeTokens, "spotlight")
	}
	if p.Tilt {
		vibeTokens = append(vibeTokens, "tilt")
	}
	if p.Ripple {
		vibeTokens = append(vibeTokens, "ripple")
	}
	vibeAttr := ""
	if len(vibeTokens) > 0 {
		vibeAttr = fmt.Sprintf(` hx-vibe="%s"`, strings.Join(vibeTokens, " "))
	}

	styleAttr := ""
	if p.AccentColor != "" {
		c := html.EscapeString(p.AccentColor)
		styleAttr = fmt.Sprintf(` style="--c:%s;--vss-c:%s"`, c, c)
	}

	return Component{
		html: fmt.Sprintf(`<div class="%s"%s%s>%s</div>`, strings.Join(classes, " "), styleAttr, vibeAttr, p.Body.Render()),
	}
}

// VibeTileItem configures an interactive chromatic frosted action tile.
type VibeTileItem struct {
	ID       string
	Prefix   string
	Label    string
	Aria     string
	Color    string
	IconSVG  string
	Disabled bool
	HxGet    string
	HxPost   string
	HxTarget string
	HxSwap   string
	HxAction string
}

// VibeTileGrid renders an adaptive 3-column chromatic glass tile grid with cursor shaders.
func VibeTileGrid(items []VibeTileItem, cols int) Component {
	if cols <= 0 {
		cols = 3
	}
	var sb strings.Builder
	sb.WriteString(fmt.Sprintf(`<div class="grid gap-3" style="grid-template-columns:repeat(%d,minmax(0,1fr));perspective:900px">`, cols))
	for _, it := range items {
		var attrs []string
		attrs = append(attrs, `type="button"`, `class="vss-tile aspect-square flex flex-col justify-end items-start p-3 text-left cursor-pointer"`)
		color := it.Color
		if color == "" {
			color = "#6366f1"
		}
		ec := html.EscapeString(color)
		attrs = append(attrs, fmt.Sprintf(`style="--c:%s;--vss-c:%s"`, ec, ec))
		attrs = append(attrs, `hx-vibe="spotlight tilt ripple"`)
		if it.Aria != "" {
			attrs = append(attrs, fmt.Sprintf(`aria-label="%s"`, html.EscapeString(it.Aria)))
		} else {
			attrs = append(attrs, fmt.Sprintf(`aria-label="%s %s"`, html.EscapeString(it.Prefix), html.EscapeString(it.Label)))
		}
		if it.Disabled {
			attrs = append(attrs, `disabled`)
		}
		if it.HxGet != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-get="%s"`, html.EscapeString(it.HxGet)))
		}
		if it.HxPost != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-post="%s"`, html.EscapeString(it.HxPost)))
		}
		if it.HxTarget != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-target="%s"`, html.EscapeString(it.HxTarget)))
		}
		if it.HxSwap != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-swap="%s"`, html.EscapeString(it.HxSwap)))
		}
		if it.HxAction != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-action="%s"`, html.EscapeString(it.HxAction)))
		}

		iconHTML := ""
		if it.IconSVG != "" {
			iconHTML = fmt.Sprintf(`<span class="vss-icon-badge mb-auto"><svg viewBox="0 0 24 24" class="w-4 h-4 fill-white" aria-hidden="true">%s</svg></span>`, it.IconSVG)
		}
		sb.WriteString(fmt.Sprintf(
			`<button %s>%s<small class="text-xs opacity-90 relative">%s</small><b class="text-base sm:text-lg leading-tight relative">%s</b></button>`,
			strings.Join(attrs, " "),
			iconHTML,
			html.EscapeString(it.Prefix),
			html.EscapeString(it.Label),
		))
	}
	sb.WriteString(`</div>`)
	return Component{html: sb.String()}
}

// VibeTabItem describes one pill tab button inside VibePillTabs.
type VibeTabItem struct {
	Label    string
	Active   bool
	HxGet    string
	HxTarget string
	HxAction string
}

// VibePillTabs renders a glassmorphic segmented pill switcher.
func VibePillTabs(tabs []VibeTabItem) Component {
	var sb strings.Builder
	sb.WriteString(`<nav class="vss-pill-tabs">`)
	for _, t := range tabs {
		pressed := "false"
		if t.Active {
			pressed = "true"
		}
		var attrs []string
		attrs = append(attrs, `type="button"`, `class="vss-tab text-xs font-medium"`, fmt.Sprintf(`aria-pressed="%s"`, pressed))
		if t.HxGet != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-get="%s"`, html.EscapeString(t.HxGet)))
		}
		if t.HxTarget != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-target="%s"`, html.EscapeString(t.HxTarget)))
		}
		if t.HxAction != "" {
			attrs = append(attrs, fmt.Sprintf(`hx-action="%s"`, html.EscapeString(t.HxAction)))
		}
		sb.WriteString(fmt.Sprintf(`<button %s>%s</button>`, strings.Join(attrs, " "), html.EscapeString(t.Label)))
	}
	sb.WriteString(`</nav>`)
	return Component{html: sb.String()}
}

// VibeSheetDialog renders a native <dialog> styled as a .vss spring bottom sheet.
func VibeSheetDialog(id string, body Component) Component {
	return Component{
		html: fmt.Sprintf(`<dialog id="%s" class="vss-sheet">%s</dialog>`, html.EscapeString(id), body.Render()),
	}
}

// VibePulseOverlayProps configures a full-screen radar alert overlay.
type VibePulseOverlayProps struct {
	ID          string
	Active      bool
	Color       string
	Title       string
	Subtitle    string
	Attribution string
	Actions     []Component
}

// VibePulseOverlay renders concentric radar pulse rings over a chromatic emergency card.
func VibePulseOverlay(p VibePulseOverlayProps) Component {
	id := p.ID
	if id == "" {
		id = "vibe-ring-overlay"
	}
	cls := "vss-ring-overlay"
	if p.Active {
		cls += " on"
	}
	color := p.Color
	if color == "" {
		color = "#1d4ed8"
	}
	var actions strings.Builder
	for _, a := range p.Actions {
		actions.WriteString(a.Render())
	}
	return Component{
		html: fmt.Sprintf(`<div id="%s" role="alertdialog" aria-live="assertive" class="%s" style="--c:%s;--vss-c:%s">
  <span class="vss-pr"></span><span class="vss-pr"></span><span class="vss-pr"></span>
  <div class="vss-ring-card">
    <div class="text-3xl font-bold">%s</div>
    <div class="text-2xl font-bold font-mono mt-1">%s</div>
    <div class="text-base opacity-85 mt-1">%s</div>
  </div>
  <div class="flex flex-col gap-2 w-full max-w-sm mt-3 relative">%s</div>
</div>`,
			html.EscapeString(id),
			cls,
			html.EscapeString(color),
			html.EscapeString(color),
			html.EscapeString(p.Title),
			html.EscapeString(p.Subtitle),
			html.EscapeString(p.Attribution),
			actions.String(),
		),
	}
}
