package hyperstack

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

type visitorCtxKey struct{}
type clientInfoCtxKey struct{}
type stickyNodeCtxKey struct{}
type consentCtxKey struct{}

// ClientInfo holds structured User-Agent + Sec-CH-UA client hint classification.
type ClientInfo struct {
	DeviceType string `json:"deviceType"` // mobile | tablet | desktop | tv | bot
	Browser    string `json:"browser"`
	OS         string `json:"os"`
	IsMobile   bool   `json:"isMobile"`
	IsBot      bool   `json:"isBot"`
	UserAgent  string `json:"userAgent,omitempty"`
}

// UserContext is the non-secret unified user/device snapshot exposed via HTTP/SSR metadata.
type UserContext struct {
	Authenticated  bool     `json:"authenticated"`
	UserID         string   `json:"userId,omitempty"`
	Roles          []string `json:"roles,omitempty"`
	Permissions    []string `json:"permissions,omitempty"`
	VisitorID      string   `json:"visitorId,omitempty"`
	StickyNode     string   `json:"stickyNode,omitempty"`
	DeviceType     string   `json:"deviceType"`
	Browser        string   `json:"browser"`
	OS             string   `json:"os"`
	IsMobile       bool     `json:"isMobile"`
	IsBot          bool     `json:"isBot"`
	ConsentGranted bool     `json:"consentGranted"`
}

// UserEvent captures a server-enriched analytics event from hx-track / sendBeacon / HxOffline replay.
type UserEvent struct {
	ID         string            `json:"id"`
	Name       string            `json:"name"`
	Path       string            `json:"path,omitempty"`
	Target     string            `json:"target,omitempty"`
	UserID     string            `json:"userId,omitempty"`
	VisitorID  string            `json:"visitorId,omitempty"`
	StickyNode string            `json:"stickyNode,omitempty"`
	DeviceType string            `json:"deviceType"`
	Browser    string            `json:"browser"`
	OS         string            `json:"os"`
	Viewport   string            `json:"viewport,omitempty"`
	Props      map[string]string `json:"props,omitempty"`
	Timestamp  time.Time         `json:"timestamp"`
}

// UsersStats aggregates in-memory telemetry counts from the bounded UsersHub buffer.
type UsersStats struct {
	TotalEvents     int            `json:"totalEvents"`
	UniqueVisitors  int            `json:"uniqueVisitors"`
	DeviceBreakdown map[string]int `json:"deviceBreakdown"`
	EventCounts     map[string]int `json:"eventCounts"`
	StickyNode      string         `json:"stickyNode,omitempty"`
}

// UsersConfig tunes visitor identity, UA parsing, signed sticky cookies, and analytics ingestion.
type UsersConfig struct {
	EndpointPrefix    string // Default: "/_hs"
	VisitorCookieName string // Default: "__hs_vid"
	StickyCookieName  string // Default: "__hs_node"
	ConsentCookieName string // Default: "__hs_consent"
	VisitorTTL        time.Duration
	StickyTTL         time.Duration
	StickyNodeID      string
	Secret            []byte
	Secure            bool
	SameSite          http.SameSite
	RespectDNT        bool
	MaxEvents         int
	RedactFields      []string
	OnEvent           func(UserEvent)
}

// UsersHub provides Go middleware, context resolution, signed sticky cookies, and analytics aggregation.
type UsersHub struct {
	cfg       UsersConfig
	redactSet map[string]struct{}
	mu        sync.RWMutex
	events    []UserEvent
}

// NewUsersHub creates a UsersHub with safe defaults for CSPRNG keys and field redaction.
func NewUsersHub(cfg UsersConfig) *UsersHub {
	if cfg.EndpointPrefix == "" {
		cfg.EndpointPrefix = "/_hs"
	} else {
		cfg.EndpointPrefix = normalizeGroupPrefix(cfg.EndpointPrefix)
	}
	if cfg.VisitorCookieName == "" {
		cfg.VisitorCookieName = "__hs_vid"
	}
	if cfg.StickyCookieName == "" {
		cfg.StickyCookieName = "__hs_node"
	}
	if cfg.ConsentCookieName == "" {
		cfg.ConsentCookieName = "__hs_consent"
	}
	if cfg.VisitorTTL <= 0 {
		cfg.VisitorTTL = 180 * 24 * time.Hour
	}
	if cfg.StickyTTL <= 0 {
		cfg.StickyTTL = 6 * time.Hour
	}
	if cfg.SameSite == 0 {
		cfg.SameSite = http.SameSiteLaxMode
	}
	if len(cfg.Secret) == 0 {
		secret := make([]byte, 32)
		_, _ = rand.Read(secret)
		cfg.Secret = secret
	}
	if cfg.MaxEvents <= 0 {
		cfg.MaxEvents = 500
	}

	redact := make(map[string]struct{})
	defaults := []string{"password", "pass", "pwd", "token", "secret", "authorization", "cookie", "ssn", "cvv", "pin"}
	for _, k := range defaults {
		redact[k] = struct{}{}
	}
	for _, k := range cfg.RedactFields {
		if norm := strings.ToLower(strings.TrimSpace(k)); norm != "" {
			redact[norm] = struct{}{}
		}
	}

	return &UsersHub{
		cfg:       cfg,
		redactSet: redact,
	}
}

// ClassifyClient derives browser, OS, and device tier from Sec-CH-UA client hints and User-Agent.
func ClassifyClient(r *http.Request) ClientInfo {
	if r == nil {
		return ClientInfo{DeviceType: "desktop", Browser: "Other", OS: "Other"}
	}
	ua := r.Header.Get("User-Agent")
	uaLower := strings.ToLower(ua)
	chMobile := strings.TrimSpace(r.Header.Get("Sec-CH-UA-Mobile"))
	chPlatform := strings.ToLower(strings.Trim(r.Header.Get("Sec-CH-UA-Platform"), `" `))
	chUA := strings.ToLower(r.Header.Get("Sec-CH-UA"))

	isBot := strings.Contains(uaLower, "bot") || strings.Contains(uaLower, "crawler") ||
		strings.Contains(uaLower, "spider") || strings.Contains(uaLower, "headless")

	isTablet := strings.Contains(uaLower, "ipad") || strings.Contains(uaLower, "tablet")
	isTV := strings.Contains(uaLower, "smart-tv") || strings.Contains(uaLower, "appletv") || strings.Contains(uaLower, "googletv")
	isMobile := chMobile == "?1" || strings.Contains(uaLower, "mobile") || strings.Contains(uaLower, "iphone") ||
		(strings.Contains(uaLower, "android") && !strings.Contains(uaLower, "tablet"))

	deviceType := "desktop"
	switch {
	case isBot:
		deviceType = "bot"
	case isTV:
		deviceType = "tv"
	case isTablet:
		deviceType = "tablet"
	case isMobile:
		deviceType = "mobile"
	}

	browser := "Other"
	switch {
	case isBot:
		browser = "Bot"
	case strings.Contains(chUA, "microsoft edge") || strings.Contains(uaLower, "edg/"):
		browser = "Edge"
	case strings.Contains(chUA, "google chrome") || strings.Contains(chUA, "chromium") || strings.Contains(uaLower, "chrome/"):
		browser = "Chrome"
	case strings.Contains(uaLower, "firefox/"):
		browser = "Firefox"
	case strings.Contains(uaLower, "safari/"):
		browser = "Safari"
	}

	osName := "Other"
	switch {
	case chPlatform == "android" || strings.Contains(uaLower, "android"):
		osName = "Android"
	case chPlatform == "ios" || strings.Contains(uaLower, "iphone") || strings.Contains(uaLower, "ipad"):
		osName = "iOS"
	case chPlatform == "windows" || strings.Contains(uaLower, "windows"):
		osName = "Windows"
	case chPlatform == "macos" || strings.Contains(uaLower, "mac os x") || strings.Contains(uaLower, "macintosh"):
		osName = "macOS"
	case chPlatform == "linux" || strings.Contains(uaLower, "linux"):
		osName = "Linux"
	}

	return ClientInfo{
		DeviceType: deviceType,
		Browser:    browser,
		OS:         osName,
		IsMobile:   isMobile && !isTablet,
		IsBot:      isBot,
		UserAgent:  ua,
	}
}

func (h *UsersHub) signValue(val string) string {
	mac := hmac.New(sha256.New, h.cfg.Secret)
	_, _ = mac.Write([]byte(val))
	return val + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (h *UsersHub) verifyValue(raw string) (string, bool) {
	dot := strings.IndexByte(raw, '.')
	if dot <= 0 || dot >= len(raw)-1 {
		return "", false
	}
	val := raw[:dot]
	expected := h.signValue(val)
	if subtle.ConstantTimeCompare([]byte(raw), []byte(expected)) != 1 {
		return "", false
	}
	return val, true
}

// Middleware resolves/mints visitor identity, UA classification, consent state, and signed sticky node affinity.
func (h *UsersHub) Middleware() Middleware {
	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			r := c.Request
			consentGranted := true
			if ck, err := r.Cookie(h.cfg.ConsentCookieName); err == nil && strings.EqualFold(ck.Value, "denied") {
				consentGranted = false
			}
			if h.cfg.RespectDNT && r.Header.Get("DNT") == "1" {
				consentGranted = false
			}

			visitorID := ""
			if consentGranted {
				if ck, err := r.Cookie(h.cfg.VisitorCookieName); err == nil {
					if v, ok := h.verifyValue(ck.Value); ok {
						visitorID = v
					}
				}
				if visitorID == "" {
					visitorID = "vis_" + randomHex(12)
					http.SetCookie(c.Response, &http.Cookie{
						Name:     h.cfg.VisitorCookieName,
						Value:    h.signValue(visitorID),
						Path:     "/",
						MaxAge:   int(h.cfg.VisitorTTL.Seconds()),
						HttpOnly: true,
						Secure:   h.cfg.Secure,
						SameSite: h.cfg.SameSite,
					})
				}
				c.Response.Header().Set("HX-Visitor-ID", visitorID)
			}

			stickyNode := ""
			if ck, err := r.Cookie(h.cfg.StickyCookieName); err == nil {
				if node, ok := h.verifyValue(ck.Value); ok {
					stickyNode = node
				}
			}
			if stickyNode == "" && h.cfg.StickyNodeID != "" {
				stickyNode = h.cfg.StickyNodeID
				http.SetCookie(c.Response, &http.Cookie{
					Name:     h.cfg.StickyCookieName,
					Value:    h.signValue(stickyNode),
					Path:     "/",
					MaxAge:   int(h.cfg.StickyTTL.Seconds()),
					HttpOnly: true,
					Secure:   h.cfg.Secure,
					SameSite: h.cfg.SameSite,
				})
			}
			if stickyNode != "" {
				c.Response.Header().Set("HX-Sticky-Node", stickyNode)
			}

			info := ClassifyClient(r)
			c.Response.Header().Set("HX-Device-Class", info.DeviceType)

			ctx := r.Context()
			ctx = context.WithValue(ctx, visitorCtxKey{}, visitorID)
			ctx = context.WithValue(ctx, clientInfoCtxKey{}, info)
			ctx = context.WithValue(ctx, stickyNodeCtxKey{}, stickyNode)
			ctx = context.WithValue(ctx, consentCtxKey{}, consentGranted)
			c.Request = r.WithContext(ctx)

			return next(c)
		}
	}
}

// VisitorID returns the signed anonymous visitor identifier assigned by UsersHub, or "".
func (c *Context) VisitorID() string {
	v, _ := c.Request.Context().Value(visitorCtxKey{}).(string)
	return v
}

// ClientInfo returns structured browser/OS/device classification for the active request.
func (c *Context) ClientInfo() ClientInfo {
	if v, ok := c.Request.Context().Value(clientInfoCtxKey{}).(ClientInfo); ok {
		return v
	}
	return ClassifyClient(c.Request)
}

// StickyNode returns the HMAC-verified sticky server affinity node identifier, if set.
func (c *Context) StickyNode() string {
	v, _ := c.Request.Context().Value(stickyNodeCtxKey{}).(string)
	return v
}

// ConsentGranted reports whether telemetry tracking consent is allowed on this request.
func (c *Context) ConsentGranted() bool {
	if v, ok := c.Request.Context().Value(consentCtxKey{}).(bool); ok {
		return v
	}
	return true
}

// UserContext builds the unified non-secret UserContext snapshot for SSR and JSON hydration.
func (c *Context) UserContext() UserContext {
	info := c.ClientInfo()
	uc := UserContext{
		VisitorID:      c.VisitorID(),
		StickyNode:     c.StickyNode(),
		DeviceType:     info.DeviceType,
		Browser:        info.Browser,
		OS:             info.OS,
		IsMobile:       info.IsMobile,
		IsBot:          info.IsBot,
		ConsentGranted: c.ConsentGranted(),
	}
	if s := c.Session(); s != nil {
		uc.Authenticated = true
		uc.UserID = s.UserID
		uc.Roles = append([]string(nil), s.Roles...)
		uc.Permissions = append([]string(nil), s.Permissions...)
	}
	return uc
}

// UserContextMeta emits a CSP-safe <meta name="hx-user-context"> element for SSR layouts.
func (c *Context) UserContextMeta() string {
	b, _ := json.Marshal(c.UserContext())
	return fmt.Sprintf(`<meta name="hx-user-context" content='%s'>`, html.EscapeString(string(b)))
}

func (h *UsersHub) sanitizeProps(raw map[string]any) map[string]string {
	if len(raw) == 0 {
		return nil
	}
	clean := make(map[string]string, len(raw))
	for k, v := range raw {
		if v == nil {
			continue
		}
		if _, blocked := h.redactSet[strings.ToLower(strings.TrimSpace(k))]; blocked {
			clean[k] = "[REDACTED]"
		} else {
			clean[k] = fmt.Sprint(v)
		}
	}
	return clean
}

// RecordEvent appends a server-enriched telemetry event into the bounded hub ring buffer.
func (h *UsersHub) RecordEvent(ev UserEvent) {
	if ev.ID == "" {
		ev.ID = "ev_" + randomHex(8)
	}
	if ev.Timestamp.IsZero() {
		ev.Timestamp = time.Now().UTC()
	}
	h.mu.Lock()
	h.events = append(h.events, ev)
	if len(h.events) > h.cfg.MaxEvents {
		h.events = h.events[len(h.events)-h.cfg.MaxEvents:]
	}
	h.mu.Unlock()

	if h.cfg.OnEvent != nil {
		h.cfg.OnEvent(ev)
	}
}

// Stats returns an aggregated snapshot across recorded telemetry events.
func (h *UsersHub) Stats() UsersStats {
	h.mu.RLock()
	snapshot := append([]UserEvent(nil), h.events...)
	h.mu.RUnlock()

	visitors := make(map[string]struct{})
	devices := make(map[string]int)
	events := make(map[string]int)
	for _, ev := range snapshot {
		if ev.VisitorID != "" {
			visitors[ev.VisitorID] = struct{}{}
		} else if ev.UserID != "" {
			visitors["uid:"+ev.UserID] = struct{}{}
		}
		if ev.DeviceType != "" {
			devices[ev.DeviceType]++
		}
		if ev.Name != "" {
			events[ev.Name]++
		}
	}

	return UsersStats{
		TotalEvents:     len(snapshot),
		UniqueVisitors:  len(visitors),
		DeviceBreakdown: devices,
		EventCounts:     events,
		StickyNode:      h.cfg.StickyNodeID,
	}
}

type incomingEvent struct {
	Name     string         `json:"name"`
	Path     string         `json:"path"`
	Target   string         `json:"target"`
	Viewport string         `json:"viewport"`
	Props    map[string]any `json:"props"`
}

type incomingEventEnvelope struct {
	Events []incomingEvent `json:"events"`
	Name   string          `json:"name"`
	Path   string          `json:"path"`
	Target string          `json:"target"`
	Props  map[string]any  `json:"props"`
}

// MountUsers installs UsersHub middleware and mounts /_hs/users/context, /_hs/events,
// /_hs/analytics/summary, and /_hs/users/consent.
func (a *App) MountUsers(cfg UsersConfig) *UsersHub {
	hub := NewUsersHub(cfg)
	a.Use(hub.Middleware())

	g := a.Group(hub.cfg.EndpointPrefix)
	g.GET("/users/context", func(c *Context) error {
		uc := c.UserContext()
		if strings.Contains(c.Request.Header.Get("Accept"), "application/json") || !c.IsHtmx() {
			return c.JSON(uc)
		}
		return c.HTML(Partial("hs-users-context", fmt.Sprintf(
			`<div class="inline-flex items-center gap-2 text-xs text-slate-700" data-device="%s" data-node="%s"><span class="font-mono">%s</span><span>(%s / %s)</span></div>`,
			html.EscapeString(uc.DeviceType), html.EscapeString(uc.StickyNode),
			html.EscapeString(func() string {
				if uc.Authenticated {
					return uc.UserID
				}
				return uc.VisitorID
			}()),
			html.EscapeString(uc.Browser), html.EscapeString(uc.OS),
		)))
	})

	g.POST("/events", func(c *Context) error {
		if !c.ConsentGranted() {
			c.Response.WriteHeader(http.StatusNoContent)
			return nil
		}
		raw, err := io.ReadAll(io.LimitReader(c.Request.Body, 512<<10))
		if err != nil {
			http.Error(c.Response, "Bad Request", http.StatusBadRequest)
			return nil
		}
		var env incomingEventEnvelope
		if len(strings.TrimSpace(string(raw))) > 0 {
			if err := json.Unmarshal(raw, &env); err != nil {
				http.Error(c.Response, "Invalid event JSON", http.StatusBadRequest)
				return nil
			}
		}

		items := env.Events
		if len(items) == 0 && env.Name != "" {
			items = []incomingEvent{{
				Name:   env.Name,
				Path:   env.Path,
				Target: env.Target,
				Props:  env.Props,
			}}
		}

		info := c.ClientInfo()
		uid := ""
		if s := c.Session(); s != nil {
			uid = s.UserID
		}
		accepted := 0
		for _, item := range items {
			name := strings.TrimSpace(item.Name)
			if name == "" {
				continue
			}
			hub.RecordEvent(UserEvent{
				Name:       name,
				Path:       item.Path,
				Target:     item.Target,
				UserID:     uid,
				VisitorID:  c.VisitorID(),
				StickyNode: c.StickyNode(),
				DeviceType: info.DeviceType,
				Browser:    info.Browser,
				OS:         info.OS,
				Viewport:   item.Viewport,
				Props:      hub.sanitizeProps(item.Props),
			})
			accepted++
		}

		c.Response.WriteHeader(http.StatusAccepted)
		return c.JSON(map[string]any{"accepted": accepted})
	})

	g.GET("/analytics/summary", func(c *Context) error {
		stats := hub.Stats()
		if strings.Contains(c.Request.Header.Get("Accept"), "application/json") && !c.IsHtmx() {
			return c.JSON(stats)
		}
		keys := make([]string, 0, len(stats.EventCounts))
		for k := range stats.EventCounts {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		var rows strings.Builder
		for _, k := range keys {
			rows.WriteString(fmt.Sprintf(`<li class="flex justify-between text-xs py-1 border-b border-slate-100"><span class="font-mono">%s</span><span class="font-semibold">%d</span></li>`,
				html.EscapeString(k), stats.EventCounts[k]))
		}
		return c.HTML(Partial("hs-users-summary", fmt.Sprintf(
			`<div class="p-4 rounded-xl border border-slate-200 bg-white space-y-2"><div class="flex items-center justify-between text-xs font-semibold text-slate-800"><span>hx-users Telemetry</span><span class="font-mono text-slate-500">%d events · %d visitors</span></div><ul>%s</ul></div>`,
			stats.TotalEvents, stats.UniqueVisitors, rows.String(),
		)))
	})

	g.POST("/users/consent", func(c *Context) error {
		form, _ := c.BindForm()
		status := strings.ToLower(strings.TrimSpace(form["consent"]))
		if status != "denied" {
			status = "granted"
		}
		http.SetCookie(c.Response, &http.Cookie{
			Name:     hub.cfg.ConsentCookieName,
			Value:    status,
			Path:     "/",
			MaxAge:   int(hub.cfg.VisitorTTL.Seconds()),
			HttpOnly: true,
			Secure:   hub.cfg.Secure,
			SameSite: hub.cfg.SameSite,
		})
		if status == "denied" {
			http.SetCookie(c.Response, &http.Cookie{
				Name:     hub.cfg.VisitorCookieName,
				Value:    "",
				Path:     "/",
				MaxAge:   -1,
				HttpOnly: true,
				Secure:   hub.cfg.Secure,
				SameSite: hub.cfg.SameSite,
			})
		}
		return c.HTML(Partial("hs-users-consent", fmt.Sprintf(`<span data-consent="%s" class="text-xs font-mono">Consent: %s</span>`, status, status)))
	})

	return hub
}
