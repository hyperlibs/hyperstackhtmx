package components

import (
	"strings"
	"testing"
)

func TestHxComponentUniversalContract(t *testing.T) {
	out := HxComponent(HxComponentProps{
		Tag:     "button",
		ID:      "del-btn",
		State:   "0",
		Actions: "toggle|copy",
		Fn:      "bytes",
		Vibe:    "shine",
		Blips:   "Confirm?|Yes|No",
		Params:  map[string]string{"val": "1048576"},
		Slots:   HxComponentSlots{Prefix: "⚡"},
		Body:    "1048576",
	}).Render()

	for _, want := range []string{`hx-component`, `hx-state="0"`, `hx-actions="toggle|copy"`, `hx-fn="bytes"`, `hx-vibe="shine"`, `hx-blips="Confirm?|Yes|No"`, `data-slot="prefix"`} {
		if !strings.Contains(out, want) {
			t.Errorf("expected %s in %s", want, out)
		}
	}
}

func TestHxVibeBatch1Primitives(t *testing.T) {
	dock := HxDock(HxDockProps{ID: "d1", Items: []string{"<button>A</button>"}}).Render()
	if !strings.Contains(dock, `<hx-dock id="d1"`) {
		t.Errorf("invalid HxDock: %s", dock)
	}
	tick := HxNumberTicker(HxNumberTickerProps{ID: "t1", To: 1250, Prefix: "$"}).Render()
	if !strings.Contains(tick, `<hx-number-ticker id="t1"`) || !strings.Contains(tick, `to="1250"`) {
		t.Errorf("invalid HxNumberTicker: %s", tick)
	}
	marq := HxMarquee(HxMarqueeProps{ID: "m1", Content: "<span>Item</span>"}).Render()
	if !strings.Contains(marq, `<hx-marquee id="m1"`) {
		t.Errorf("invalid HxMarquee: %s", marq)
	}
	beam := HxBeam(HxBeamProps{ID: "b1", From: "#a", To: "#b"}).Render()
	if !strings.Contains(beam, `<hx-beam id="b1" from="#a" to="#b"`) {
		t.Errorf("invalid HxBeam: %s", beam)
	}
}
