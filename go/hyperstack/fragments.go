package hyperstack

import (
	"fmt"
	"html"
	"net/http"
	"sort"
	"strings"
)

// Partial wraps server HTML inside an explicit <hx-partial> boundary container.
func Partial(id, innerHTML string) string {
	return fmt.Sprintf(`<hx-partial id="%s">%s</hx-partial>`, html.EscapeString(id), innerHTML)
}

// OOBFragment wraps HTML in an element carrying HTMX out-of-band swap instructions.
func OOBFragment(id, swapStrategy, innerHTML string) string {
	if swapStrategy == "" {
		swapStrategy = "outerHTML"
	}
	return fmt.Sprintf(`<div id="%s" hx-swap-oob="%s">%s</div>`,
		html.EscapeString(id), html.EscapeString(swapStrategy), innerHTML)
}

// Invalidate emits the HX-Invalidate header to evict tagged entries in htmx-offline.ts SWR cache.
func (c *Context) Invalidate(tags ...string) {
	cleaned := make([]string, 0, len(tags))
	for _, t := range tags {
		if s := strings.TrimSpace(t); s != "" {
			cleaned = append(cleaned, s)
		}
	}
	if len(cleaned) == 0 {
		return
	}
	existing := c.Response.Header().Get("HX-Invalidate")
	joined := strings.Join(cleaned, ",")
	if existing != "" {
		joined = existing + "," + joined
	}
	c.Response.Header().Set("HX-Invalidate", joined)
}

// Redirect issues HX-Redirect for HTMX requests or HTTP 303 See Other for full navigations.
func (c *Context) Redirect(targetURL string) error {
	if c.IsHtmx() {
		c.Response.Header().Set("HX-Redirect", targetURL)
		c.Response.WriteHeader(http.StatusOK)
		return nil
	}
	http.Redirect(c.Response, c.Request, targetURL, http.StatusSeeOther)
	return nil
}

// ValidationError writes HTTP 422 HTML error fragments keyed by [data-error-for] for htmx-form.ts.
func (c *Context) ValidationError(fieldErrors map[string]string, summary ...string) error {
	keys := make([]string, 0, len(fieldErrors))
	for k := range fieldErrors {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	var sb strings.Builder
	sb.WriteString(`<div class="hx-validation-errors" role="alert">`)
	if len(summary) > 0 && summary[0] != "" {
		sb.WriteString(`<p data-error-summary="true">`)
		sb.WriteString(html.EscapeString(summary[0]))
		sb.WriteString(`</p>`)
	}
	for _, field := range keys {
		msg := fieldErrors[field]
		sb.WriteString(fmt.Sprintf(
			`<span hx-error-for="%s" data-error-for="%s" class="text-xs text-red-600">%s</span>`,
			html.EscapeString(field), html.EscapeString(field), html.EscapeString(msg),
		))
	}
	sb.WriteString(`</div>`)

	c.Response.Header().Set("Content-Type", "text/html; charset=utf-8")
	c.Response.WriteHeader(http.StatusUnprocessableEntity)
	_, err := fmt.Fprint(c.Response, sb.String())
	return err
}

func escapeMxCell(raw string) string {
	s := strings.ReplaceAll(raw, `\`, `\\`)
	s = strings.ReplaceAll(s, "|", `\|`)
	s = strings.ReplaceAll(s, "\r\n", `\n`)
	s = strings.ReplaceAll(s, "\n", `\n`)
	return s
}

// FormatMxResponse formats structured metadata and single-line pipe rows per HMLR .mx grammar.
func FormatMxResponse(meta map[string]string, tableHeading string, headers []string, rows [][]string) string {
	var sb strings.Builder
	if len(meta) > 0 {
		sb.WriteString("@meta\n")
		keys := make([]string, 0, len(meta))
		for k := range meta {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			sb.WriteString(fmt.Sprintf("  %s: %s\n", k, escapeMxCell(meta[k])))
		}
		sb.WriteString("\n")
	}
	if len(headers) > 0 {
		if tableHeading != "" {
			sb.WriteString("## " + tableHeading + "\n")
		}
		sb.WriteString("| " + strings.Join(headers, " | ") + " |\n")
		for _, row := range rows {
			escaped := make([]string, len(headers))
			for i := range headers {
				if i < len(row) {
					escaped[i] = escapeMxCell(row[i])
				}
			}
			sb.WriteString("| " + strings.Join(escaped, " | ") + " |\n")
		}
	}
	return sb.String()
}

// MX responds with text/mx content-type for .mx-native hypermedia APIs.
func (c *Context) MX(mxPayload string) error {
	c.Response.Header().Set("Content-Type", "text/mx; charset=utf-8")
	_, err := fmt.Fprint(c.Response, mxPayload)
	return err
}
