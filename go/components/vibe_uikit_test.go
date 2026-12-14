package components

import (
	"strings"
	"testing"
)

func TestVibeAppShellUsesHTMX4AndLocalStyles(t *testing.T) {
	shell := VibeAppShell(VibeShellProps{
		Title:    "Hospital Call",
		Theme:    "dark",
		ViewMode: "Mob-P",
		Mode:     "mobile",
		Aurora:   true,
		Body:     Raw(`<div id="main-content">Ready</div>`),
	}).Render()

	if !strings.Contains(shell, `/vendor/htmx.min.js`) {
		t.Fatalf("expected vendored HTMX 4 script, got: %s", shell)
	}
	if !strings.Contains(shell, `/htmx-vibe.js`) || !strings.Contains(shell, `/styles.css`) {
		t.Fatalf("expected htmx-vibe.js and styles.css")
	}
	if strings.Contains(shell, `unpkg.com`) {
		t.Fatalf("must not reference external unpkg CDN")
	}
	if !strings.Contains(shell, `vss-aurora-fixed`) || !strings.Contains(shell, `data-theme="dark"`) {
		t.Fatalf("expected aurora backdrop and dark theme attribute")
	}
}

func TestVibeTileGridAndSurfacesRender(t *testing.T) {
	grid := VibeTileGrid([]VibeTileItem{
		{
			ID:       "code_blue",
			Prefix:   "Code",
			Label:    "Blue",
			Color:    "#1d4ed8",
			IconSVG:  `<path d="M12 2L2 22h20z"/>`,
			HxGet:    "/api/codes/code_blue/dialog",
			HxTarget: "#sheet",
		},
	}, 3).Render()

	if !strings.Contains(grid, `vss-tile`) || !strings.Contains(grid, `hx-vibe="spotlight tilt ripple"`) {
		t.Fatalf("expected vss-tile and vss pointer shader attrs: %s", grid)
	}
	if !strings.Contains(grid, `--c:#1d4ed8`) {
		t.Fatalf("expected semantic accent color var: %s", grid)
	}

	card := VibeSurfaceCard(VibeSurfaceCardProps{
		Surface:       SurfaceNeo,
		AccentColor:   "#b91c1c",
		ShowAccentBar: true,
		Spotlight:     true,
		Body:          Raw(`<p>ICU Alert</p>`),
	}).Render()
	if !strings.Contains(card, `vss-neo`) || !strings.Contains(card, `vss-call-accent`) {
		t.Fatalf("expected neo + call-accent classes: %s", card)
	}

	tabs := VibePillTabs([]VibeTabItem{
		{Label: "Calls", Active: true, HxGet: "/calls"},
		{Label: "Admin", HxGet: "/admin"},
	}).Render()
	if !strings.Contains(tabs, `vss-pill-tabs`) || !strings.Contains(tabs, `aria-pressed="true"`) {
		t.Fatalf("expected vss-pill-tabs markup: %s", tabs)
	}

	overlay := VibePulseOverlay(VibePulseOverlayProps{
		ID:          "ring",
		Active:      true,
		Color:       "#b91c1c",
		Title:       "Code red",
		Subtitle:    "ER Bay 2",
		Attribution: "from Nurse Station",
	}).Render()
	if !strings.Contains(overlay, `vss-ring-overlay on`) || !strings.Contains(overlay, `vss-pr`) {
		t.Fatalf("expected pulsing radar overlay: %s", overlay)
	}
}
