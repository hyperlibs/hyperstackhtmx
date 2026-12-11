package hyperstack

import (
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
)

// PageShellFn wraps a rendered body partial inside a complete HTML document shell.
type PageShellFn func(title string, bodyHTML string) string

// RouterGroup scopes routes under a common URL prefix and isolated middleware chain.
type RouterGroup struct {
	app         *App
	prefix      string
	middlewares []Middleware
}

// Group creates a child RouterGroup inheriting this group's prefix and middlewares.
func (a *App) Group(prefix string, mws ...Middleware) *RouterGroup {
	return &RouterGroup{
		app:         a,
		prefix:      normalizeGroupPrefix(prefix),
		middlewares: append([]Middleware(nil), mws...),
	}
}

// Group nests a sub-group under g, inheriting g's prefix and middlewares cleanly.
func (g *RouterGroup) Group(prefix string, mws ...Middleware) *RouterGroup {
	combined := make([]Middleware, 0, len(g.middlewares)+len(mws))
	combined = append(combined, g.middlewares...)
	combined = append(combined, mws...)
	return &RouterGroup{
		app:         g.app,
		prefix:      joinRoutePattern(g.prefix, normalizeGroupPrefix(prefix)),
		middlewares: combined,
	}
}

// Use appends middlewares to this group's chain for subsequent route registrations.
func (g *RouterGroup) Use(mws ...Middleware) {
	g.middlewares = append(g.middlewares, mws...)
}

func (g *RouterGroup) register(method, subPattern string, handler HandlerFunc) {
	fullPattern := joinRoutePattern(g.prefix, subPattern)
	wrapped := handler
	for i := len(g.middlewares) - 1; i >= 0; i-- {
		mw := g.middlewares[i]
		if mw != nil {
			wrapped = mw(wrapped)
		}
	}
	g.app.register(method, fullPattern, wrapped)
}

// GET registers a GET handler inside the group.
func (g *RouterGroup) GET(pattern string, handler HandlerFunc) {
	g.register(http.MethodGet, pattern, handler)
}

// POST registers a POST handler inside the group.
func (g *RouterGroup) POST(pattern string, handler HandlerFunc) {
	g.register(http.MethodPost, pattern, handler)
}

// PUT registers a PUT handler inside the group.
func (g *RouterGroup) PUT(pattern string, handler HandlerFunc) {
	g.register(http.MethodPut, pattern, handler)
}

// PATCH registers a PATCH handler inside the group.
func (g *RouterGroup) PATCH(pattern string, handler HandlerFunc) {
	g.register(http.MethodPatch, pattern, handler)
}

// DELETE registers a DELETE handler inside the group.
func (g *RouterGroup) DELETE(pattern string, handler HandlerFunc) {
	g.register(http.MethodDelete, pattern, handler)
}

func normalizeGroupPrefix(prefix string) string {
	p := strings.TrimSpace(prefix)
	if p == "" || p == "/" {
		return ""
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	return strings.TrimRight(p, "/")
}

func joinRoutePattern(prefix, sub string) string {
	s := strings.TrimSpace(sub)
	if prefix == "" {
		if s == "" {
			return "/"
		}
		if !strings.HasPrefix(s, "/") {
			s = "/" + s
		}
		return normalizePattern(s)
	}
	if s == "" || s == "/" {
		return prefix
	}
	if !strings.HasPrefix(s, "/") {
		s = "/" + s
	}
	return normalizePattern(prefix + s)
}

// Routes returns a sorted snapshot of all registered routes on the App.
func (a *App) Routes() []RouteSpec {
	a.mu.RLock()
	out := append([]RouteSpec(nil), a.routeList...)
	a.mu.RUnlock()
	sort.Slice(out, func(i, j int) bool {
		if out[i].Pattern == out[j].Pattern {
			return out[i].Method < out[j].Method
		}
		return out[i].Pattern < out[j].Pattern
	})
	return out
}

// MountRoutesManifest exposes registered routes as .mx (default) or JSON (?format=json).
func (a *App) MountRoutesManifest(pattern string) {
	if strings.TrimSpace(pattern) == "" {
		pattern = "/_hs/routes"
	}
	a.GET(pattern, func(c *Context) error {
		specs := a.Routes()
		if c.Query("format") == "json" || strings.Contains(c.Request.Header.Get("Accept"), "application/json") {
			return c.JSON(map[string]any{"routes": specs, "count": len(specs)})
		}
		rows := make([][]string, 0, len(specs))
		for _, spec := range specs {
			rows = append(rows, []string{spec.Method, spec.Pattern})
		}
		return c.MX(FormatMxResponse(
			map[string]string{"kind": "route-manifest", "count": fmt.Sprintf("%d", len(specs))},
			"Registered Hyperstack Go Routes",
			[]string{"method", "pattern"},
			rows,
		))
	})
}

// Param extracts a Go 1.22 ServeMux path parameter (e.g. "/orders/{id}").
func (c *Context) Param(name string) string {
	if c.Request == nil {
		return ""
	}
	return c.Request.PathValue(name)
}

// Query returns the named URL query parameter value or empty string.
func (c *Context) Query(name string) string {
	if c.Request == nil || c.Request.URL == nil {
		return ""
	}
	return c.Request.URL.Query().Get(name)
}

// BindForm reads either application/json or form-encoded/multipart payloads into a flat map.
func (c *Context) BindForm() (map[string]string, error) {
	out := make(map[string]string)
	if c.Request == nil {
		return out, nil
	}
	ct := strings.ToLower(c.Request.Header.Get("Content-Type"))
	if strings.Contains(ct, "application/json") && c.Request.Body != nil {
		raw, err := io.ReadAll(io.LimitReader(c.Request.Body, 1<<20))
		if err != nil {
			return out, err
		}
		if len(strings.TrimSpace(string(raw))) == 0 {
			return out, nil
		}
		var parsed map[string]any
		if err := json.Unmarshal(raw, &parsed); err != nil {
			return out, err
		}
		for k, v := range parsed {
			if v != nil {
				out[k] = fmt.Sprint(v)
			}
		}
		return out, nil
	}
	if err := c.Request.ParseForm(); err != nil {
		return out, err
	}
	for k, vals := range c.Request.Form {
		if len(vals) > 0 {
			out[k] = vals[0]
		}
	}
	return out, nil
}

// DefaultHTMLShell wraps a fragment in a clean Hyperstack HTMX 4 HTML document.
func DefaultHTMLShell(title, bodyHTML string) string {
	safeTitle := html.EscapeString(title)
	if safeTitle == "" {
		safeTitle = "Hyperstack App"
	}
	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>%s</title>
  <link rel="stylesheet" href="/styles.css">
  <script src="/vendor/htmx.min.js"></script>
  <script src="/htmx-bolt.js"></script>
  <script src="/htmx-form.js"></script>
</head>
<body class="bg-slate-50 text-slate-900 min-h-screen antialiased">
  <main id="hs-page-root">%s</main>
</body>
</html>`, safeTitle, bodyHTML)
}

// Page negotiates between an HTMX <hx-partial> fragment and a full HTML shell response.
func (c *Context) Page(partialID, title, bodyHTML string, shell PageShellFn) error {
	if c.IsHtmx() {
		return c.HTML(Partial(partialID, bodyHTML))
	}
	if shell == nil {
		shell = DefaultHTMLShell
	}
	return c.HTML(shell(title, bodyHTML))
}

// RequireAuth blocks unauthenticated callers and issues HX-Redirect (HTMX) or 303/401.
func RequireAuth(loginURL string) Middleware {
	targetBase := strings.TrimSpace(loginURL)
	if targetBase == "" {
		targetBase = "/auth/login"
	}
	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			if c.Session() != nil {
				return next(c)
			}
			if !c.IsHtmx() && strings.Contains(c.Request.Header.Get("Accept"), "application/json") {
				c.Response.WriteHeader(http.StatusUnauthorized)
				return c.JSON(map[string]string{"error": "unauthorized"})
			}
			dest := targetBase
			if c.Request != nil && c.Request.URL != nil {
				reqPath := c.Request.URL.RequestURI()
				if reqPath != "" && reqPath != targetBase && !strings.HasPrefix(reqPath, targetBase+"?") {
					sep := "?"
					if strings.Contains(dest, "?") {
						sep = "&"
					}
					dest = dest + sep + "next=" + url.QueryEscape(reqPath)
				}
			}
			return c.Redirect(dest)
		}
	}
}
