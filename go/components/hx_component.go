package components

import (
	"fmt"
	"strings"
)

// =============================================================================
// UNIVERSAL HX-COMPONENT CONTRACT & HXVIBE PRIMITIVES (BATCH 1)
// Standardizes all basic components around the 6-part contract:
//   Params, State (-1|0|1), Actions, Fn, Events, Slots + Vibe/Blips
// =============================================================================

type HxComponentSlots struct {
	Prefix string
	Suffix string
	Label  string
	Footer string
}

type HxComponentProps struct {
	Tag     string            // e.g. "div", "button", "span", "input" (default: "div")
	ID      string
	Class   string
	Params  map[string]string // Static parameters (rendered as attributes)
	State   string            // "-1", "0", "1", "busy", "readonly", "hidden"
	Actions string            // Space/pipe-separated: "copy", "download", "inplace", "toggle", "reorder"
	Fn      string            // "bytes", "date", "number", "rel-time", "mask:...", "keyfilter:...", "json"
	Events  map[string]string // e.g. {"select": "handleSelect()"}
	Slots   HxComponentSlots
	Vibe    string // "aura", "shine", "pageflip", "tilt"
	Blips   string // "Confirm delete?|Delete|Cancel" or "input:Enter note"
	Body    string
}

func HxComponent(p HxComponentProps) Component {
	tag := p.Tag
	if tag == "" {
		tag = "div"
	}
	var b strings.Builder
	b.WriteString("<" + tag + " hx-component")
	if p.ID != "" {
		b.WriteString(fmt.Sprintf(` id="%s"`, p.ID))
	}
	if p.Class != "" {
		b.WriteString(fmt.Sprintf(` class="%s"`, p.Class))
	}
	if p.State != "" {
		b.WriteString(fmt.Sprintf(` hx-state="%s"`, p.State))
	}
	if p.Actions != "" {
		b.WriteString(fmt.Sprintf(` hx-actions="%s"`, p.Actions))
	}
	if p.Fn != "" {
		b.WriteString(fmt.Sprintf(` hx-fn="%s"`, p.Fn))
	}
	if p.Vibe != "" {
		b.WriteString(fmt.Sprintf(` hx-vibe="%s"`, p.Vibe))
	}
	if p.Blips != "" {
		b.WriteString(fmt.Sprintf(` hx-blips="%s"`, p.Blips))
	}
	for k, v := range p.Params {
		b.WriteString(fmt.Sprintf(` %s="%s"`, k, v))
	}
	for evt, handler := range p.Events {
		b.WriteString(fmt.Sprintf(` hx-on:%s="%s"`, evt, handler))
	}
	if tag == "input" {
		b.WriteString(" />")
		return Component{html: b.String()}
	}
	b.WriteString(">")
	if p.Slots.Label != "" {
		b.WriteString(`<span data-slot="label" class="text-xs font-semibold mr-1.5">` + p.Slots.Label + `</span>`)
	}
	if p.Slots.Prefix != "" {
		b.WriteString(`<span data-slot="prefix" class="mr-1.5">` + p.Slots.Prefix + `</span>`)
	}
	b.WriteString(p.Body)
	if p.Slots.Suffix != "" {
		b.WriteString(`<span data-slot="suffix" class="ml-1.5">` + p.Slots.Suffix + `</span>`)
	}
	if p.Slots.Footer != "" {
		b.WriteString(`<div data-slot="footer" class="text-[11px] text-slate-500 mt-1">` + p.Slots.Footer + `</div>`)
	}
	b.WriteString("</" + tag + ">")
	return Component{html: b.String()}
}

type HxDockProps struct {
	ID    string
	Class string
	Items []string // HTML items (buttons/links/icons)
}

func HxDock(p HxDockProps) Component {
	return Component{html: fmt.Sprintf(`<hx-dock id="%s" class="%s">%s</hx-dock>`, p.ID, p.Class, strings.Join(p.Items, ""))}
}

type HxNumberTickerProps struct {
	ID       string
	From     float64
	To       float64
	Duration int
	Decimals int
	Prefix   string
	Suffix   string
	Class    string
}

func HxNumberTicker(p HxNumberTickerProps) Component {
	dur := p.Duration
	if dur == 0 {
		dur = 900
	}
	return Component{html: fmt.Sprintf(`<hx-number-ticker id="%s" from="%g" to="%g" duration="%d" decimals="%d" prefix="%s" suffix="%s" class="%s">%g</hx-number-ticker>`,
		p.ID, p.From, p.To, dur, p.Decimals, p.Prefix, p.Suffix, p.Class, p.To)}
}

type HxMarqueeProps struct {
	ID       string
	Duration int
	Class    string
	Content  string
}

func HxMarquee(p HxMarqueeProps) Component {
	dur := p.Duration
	if dur == 0 {
		dur = 16000
	}
	return Component{html: fmt.Sprintf(`<hx-marquee id="%s" duration="%d" class="%s"><div>%s%s</div></hx-marquee>`,
		p.ID, dur, p.Class, p.Content, p.Content)}
}

type HxBeamProps struct {
	ID    string
	From  string // CSS selector
	To    string // CSS selector
	Class string
}

func HxBeam(p HxBeamProps) Component {
	return Component{html: fmt.Sprintf(`<hx-beam id="%s" from="%s" to="%s" class="pointer-events-none absolute inset-0 %s"></hx-beam>`,
		p.ID, p.From, p.To, p.Class)}
}

type HxPartialProps struct {
	ID      string
	Class   string
	Content string
}

// HxPartial emits an <hx-partial> boundary container matching hyperstack.Partial.
func HxPartial(p HxPartialProps) Component {
	return Component{html: fmt.Sprintf(`<hx-partial id="%s" class="%s">%s</hx-partial>`,
		p.ID, p.Class, p.Content)}
}
