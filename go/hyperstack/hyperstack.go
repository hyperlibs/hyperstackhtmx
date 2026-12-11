package hyperstack

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Context wraps http.ResponseWriter and *http.Request with Hyperstack hypermedia utilities.
type Context struct {
	Response http.ResponseWriter
	Request  *http.Request
}

// HandlerFunc defines the signature for Hyperstack route handlers.
type HandlerFunc func(c *Context) error

// Middleware wraps a HandlerFunc cleanly.
type Middleware func(next HandlerFunc) HandlerFunc

// RouteSpec describes a registered route entry for manifest inspection and prefetching.
type RouteSpec struct {
	Method  string `json:"method"`
	Pattern string `json:"pattern"`
}

// App represents the lightweight Hyperstack Go web application.
type App struct {
	mux         *http.ServeMux
	routes      map[string]map[string]HandlerFunc
	routeList   []RouteSpec
	channels    map[string]*Channel
	middlewares []Middleware
	mu          sync.RWMutex
}

// New creates a new Hyperstack App instance.
func New() *App {
	return &App{
		mux:      http.NewServeMux(),
		routes:   make(map[string]map[string]HandlerFunc),
		channels: make(map[string]*Channel),
	}
}

// GET registers a GET route handler.
func (a *App) GET(pattern string, handler HandlerFunc) {
	a.register("GET", pattern, handler)
}

// POST registers a POST route handler.
func (a *App) POST(pattern string, handler HandlerFunc) {
	a.register("POST", pattern, handler)
}

// PUT registers a PUT route handler.
func (a *App) PUT(pattern string, handler HandlerFunc) {
	a.register("PUT", pattern, handler)
}

// Use registers one or more global middlewares executed in registration order.
func (a *App) Use(mw ...Middleware) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.middlewares = append(a.middlewares, mw...)
}

// DELETE registers a DELETE route handler.
func (a *App) DELETE(pattern string, handler HandlerFunc) {
	a.register("DELETE", pattern, handler)
}

// PATCH registers a PATCH route handler.
func (a *App) PATCH(pattern string, handler HandlerFunc) {
	a.register("PATCH", pattern, handler)
}

func normalizePattern(pattern string) string {
	if pattern != "/" && strings.HasSuffix(pattern, "/") {
		return strings.TrimRight(pattern, "/")
	}
	return pattern
}

func (a *App) register(method, pattern string, handler HandlerFunc) {
	norm := normalizePattern(pattern)
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.routes[norm] == nil {
		a.routes[norm] = make(map[string]HandlerFunc)
		a.mux.HandleFunc(norm, func(w http.ResponseWriter, r *http.Request) {
			a.mu.RLock()
			mHandlers := a.routes[norm]
			mws := append([]Middleware(nil), a.middlewares...)
			a.mu.RUnlock()
			if h, ok := mHandlers[r.Method]; ok {
				chain := h
				for i := len(mws) - 1; i >= 0; i-- {
					chain = mws[i](chain)
				}
				c := &Context{Response: w, Request: r}
				if err := chain(c); err != nil {
					http.Error(w, err.Error(), http.StatusInternalServerError)
				}
				return
			}
			http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		})
	}
	if _, existed := a.routes[norm][method]; !existed {
		a.routeList = append(a.routeList, RouteSpec{Method: method, Pattern: norm})
	}
	a.routes[norm][method] = handler
}

// ServeHTTP satisfies http.Handler and normalizes trailing slashes identically.
func (a *App) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL != nil && r.URL.Path != "/" && strings.HasSuffix(r.URL.Path, "/") {
		cloned := r.Clone(r.Context())
		u := *r.URL
		u.Path = normalizePattern(r.URL.Path)
		cloned.URL = &u
		a.mux.ServeHTTP(w, cloned)
		return
	}
	a.mux.ServeHTTP(w, r)
}

// Listen starts the HTTP server on the specified address.
func (a *App) Listen(addr string) error {
	fmt.Printf("🚀 Hyperstack Go Server listening on http://localhost%s\n", addr)
	return http.ListenAndServe(addr, a)
}

// --- Request Inspection Helpers ---

// IsHtmx returns true if the incoming request was sent by htmx.
func (c *Context) IsHtmx() bool {
	return c.Request.Header.Get("HX-Request") == "true"
}

// IsBoosted returns true if the request was triggered via hx-boost.
func (c *Context) IsBoosted() bool {
	return c.Request.Header.Get("HX-Boosted") == "true"
}

// Target returns the ID of the target element (HX-Target header).
func (c *Context) Target() string {
	return c.Request.Header.Get("HX-Target")
}

// Trigger returns the ID/name of the triggering element (HX-Trigger header).
func (c *Context) Trigger() string {
	return c.Request.Header.Get("HX-Trigger")
}

// Prompt returns user response string if triggered by hx-prompt.
func (c *Context) Prompt() string {
	return c.Request.Header.Get("HX-Prompt")
}

// --- Response Helpers ---

// SetTrigger sets the HX-Trigger header to fire a client-side event.
func (c *Context) SetTrigger(event string, payload any) *Context {
	if payload != nil {
		if b, err := json.Marshal(map[string]any{event: payload}); err == nil {
			c.Response.Header().Set("HX-Trigger", string(b))
			return c
		}
	}
	c.Response.Header().Set("HX-Trigger", event)
	return c
}

// SetRetarget overrides the target element ID on the client (HX-Retarget).
func (c *Context) SetRetarget(target string) *Context {
	c.Response.Header().Set("HX-Retarget", target)
	return c
}

// SetReswap overrides the swap strategy on the client (HX-Reswap).
func (c *Context) SetReswap(swap string) *Context {
	c.Response.Header().Set("HX-Reswap", swap)
	return c
}

// SetPushURL pushes a new URL into the browser history (HX-Push-Url).
func (c *Context) SetPushURL(url string) *Context {
	c.Response.Header().Set("HX-Push-Url", url)
	return c
}

// HTML writes a raw HTML string response.
func (c *Context) HTML(html string) error {
	c.Response.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, err := c.Response.Write([]byte(html))
	return err
}

// JSON writes a JSON response payload.
func (c *Context) JSON(data any) error {
	c.Response.Header().Set("Content-Type", "application/json; charset=utf-8")
	return json.NewEncoder(c.Response).Encode(data)
}

// Render renders a Renderable component.
type Renderable interface {
	Render() string
}

func (c *Context) Render(component Renderable) error {
	return c.HTML(component.Render())
}

// --- Concurrent Go Channel to SSE Streaming Bridge ---

// Channel represents an asynchronous Go message channel.
type Channel struct {
	Name      string
	listeners map[chan string]struct{}
	mu        sync.RWMutex
}

// GetChannel gets or creates a named broadcasting channel.
func (a *App) GetChannel(name string) *Channel {
	a.mu.Lock()
	defer a.mu.Unlock()
	if ch, ok := a.channels[name]; ok {
		return ch
	}
	ch := &Channel{
		Name:      name,
		listeners: make(map[chan string]struct{}),
	}
	a.channels[name] = ch
	return ch
}

// Broadcast sends HTML fragment or JSON payload to all active SSE subscribers.
func (ch *Channel) Broadcast(event, data string) {
	ch.mu.RLock()
	defer ch.mu.RUnlock()
	msg := fmt.Sprintf("event: %s\ndata: %s\n\n", event, strings.ReplaceAll(data, "\n", " "))
	for l := range ch.listeners {
		select {
		case l <- msg:
		default:
		}
	}
}

// StreamSSE streams channel events via Server-Sent Events (SSE).
func (ch *Channel) StreamSSE(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")

	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "Streaming unsupported", http.StatusInternalServerError)
		return
	}

	msgChan := make(chan string, 16)
	ch.mu.Lock()
	ch.listeners[msgChan] = struct{}{}
	ch.mu.Unlock()

	defer func() {
		ch.mu.Lock()
		delete(ch.listeners, msgChan)
		ch.mu.Unlock()
		close(msgChan)
	}()

	flusher.Flush()
	notify := r.Context().Done()

	for {
		select {
		case <-notify:
			return
		case msg := <-msgChan:
			fmt.Fprint(w, msg)
			flusher.Flush()
		case <-time.After(15 * time.Second):
			// Keep-alive heartbeat
			fmt.Fprint(w, ": ping\n\n")
			flusher.Flush()
		}
	}
}
