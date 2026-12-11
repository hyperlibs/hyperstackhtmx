package hyperstack

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"
)

type sessionCtxKey struct{}

// Session holds authenticated identity, RBAC roles, and fine-grained permissions.
type Session struct {
	UserID      string
	Roles       []string
	Permissions []string
	Token       string
	Metadata    map[string]string
}

// HasRole reports whether the session holds at least one of the required roles.
func (s *Session) HasRole(roles ...string) bool {
	if s == nil {
		return false
	}
	for _, r := range roles {
		if slices.Contains(s.Roles, r) {
			return true
		}
	}
	return false
}

// HasPermission reports whether the session holds at least one required permission.
func (s *Session) HasPermission(perms ...string) bool {
	if s == nil {
		return false
	}
	for _, p := range perms {
		if slices.Contains(s.Permissions, p) {
			return true
		}
	}
	return false
}

// WithSession attaches s to the request context and writes HX-User-* and HX-Auth-* sync headers.
func (c *Context) WithSession(s *Session) {
	if s == nil {
		return
	}
	ctx := context.WithValue(c.Request.Context(), sessionCtxKey{}, s)
	c.Request = c.Request.WithContext(ctx)
	if len(s.Roles) > 0 {
		joined := strings.Join(s.Roles, ",")
		c.Response.Header().Set("HX-User-Roles", joined)
		c.Response.Header().Set("HX-Auth-Roles", joined)
	}
	if len(s.Permissions) > 0 {
		joined := strings.Join(s.Permissions, ",")
		c.Response.Header().Set("HX-User-Permissions", joined)
		c.Response.Header().Set("HX-Auth-Permissions", joined)
	}
}

// Session returns the authenticated Session attached by SessionAuthMiddleware, if any.
func (c *Context) Session() *Session {
	s, _ := c.Request.Context().Value(sessionCtxKey{}).(*Session)
	return s
}

// SessionAuthMiddleware resolves the active session per request and propagates RBAC headers to HxBolt.
func SessionAuthMiddleware(resolver func(*http.Request) (*Session, error)) Middleware {
	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			if resolver != nil {
				s, err := resolver(c.Request)
				if err != nil {
					http.Error(c.Response, "Unauthorized", http.StatusUnauthorized)
					return nil
				}
				if s != nil {
					c.WithSession(s)
				}
			}
			return next(c)
		}
	}
}

// RequireRole rejects requests whose session lacks any of the given RBAC roles.
func RequireRole(roles ...string) Middleware {
	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			s := c.Session()
			if s == nil || !s.HasRole(roles...) {
				c.Response.Header().Set("Content-Type", "text/html; charset=utf-8")
				c.Response.WriteHeader(http.StatusForbidden)
				_, _ = c.Response.Write([]byte(`<div role="alert" data-error="forbidden">Forbidden: required role missing</div>`))
				return nil
			}
			return next(c)
		}
	}
}

// RequirePermission rejects requests whose session lacks any of the given permissions.
func RequirePermission(perms ...string) Middleware {
	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			s := c.Session()
			if s == nil || !s.HasPermission(perms...) {
				c.Response.Header().Set("Content-Type", "text/html; charset=utf-8")
				c.Response.WriteHeader(http.StatusForbidden)
				_, _ = c.Response.Write([]byte(`<div role="alert" data-error="forbidden">Forbidden: required permission missing</div>`))
				return nil
			}
			return next(c)
		}
	}
}

// CSRFConfig tunes CSRFMiddleware cookie and header names.
type CSRFConfig struct {
	CookieName string
	HeaderName string
	Secure     bool
}

// CSRFMiddleware enforces double-submit cookie CSRF validation on mutating requests.
func CSRFMiddleware(cfgs ...CSRFConfig) Middleware {
	cfg := CSRFConfig{CookieName: "__hs_csrf", HeaderName: "X-CSRF-Token"}
	if len(cfgs) > 0 {
		if cfgs[0].CookieName != "" {
			cfg.CookieName = cfgs[0].CookieName
		}
		if cfgs[0].HeaderName != "" {
			cfg.HeaderName = cfgs[0].HeaderName
		}
		cfg.Secure = cfgs[0].Secure
	}

	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			var cookieVal string
			if ck, err := c.Request.Cookie(cfg.CookieName); err == nil {
				cookieVal = ck.Value
			}

			switch c.Request.Method {
			case http.MethodGet, http.MethodHead, http.MethodOptions:
				if cookieVal == "" {
					buf := make([]byte, 16)
					_, _ = rand.Read(buf)
					cookieVal = hex.EncodeToString(buf)
					http.SetCookie(c.Response, &http.Cookie{
						Name:     cfg.CookieName,
						Value:    cookieVal,
						Path:     "/",
						SameSite: http.SameSiteLaxMode,
						Secure:   cfg.Secure,
					})
				}
				return next(c)
			}

			sent := c.Request.Header.Get(cfg.HeaderName)
			if sent == "" {
				sent = c.Request.FormValue("_csrf")
			}
			if cookieVal == "" || sent == "" || subtle.ConstantTimeCompare([]byte(cookieVal), []byte(sent)) != 1 {
				http.Error(c.Response, "CSRF token mismatch", http.StatusForbidden)
				return nil
			}
			return next(c)
		}
	}
}

type cachedIdempotentResp struct {
	status    int
	headers   http.Header
	body      []byte
	expiresAt time.Time
}

type respRecorder struct {
	header http.Header
	status int
	buf    bytes.Buffer
}

func (r *respRecorder) Header() http.Header         { return r.header }
func (r *respRecorder) Write(p []byte) (int, error) { return r.buf.Write(p) }
func (r *respRecorder) WriteHeader(code int)        { r.status = code }

// IdempotencyMiddleware deduplicates mutating replays bearing the same Idempotency-Key header.
// Pairs directly with htmx-offline.ts background queue replays on reconnect.
func IdempotencyMiddleware(ttl time.Duration) Middleware {
	if ttl <= 0 {
		ttl = 5 * time.Minute
	}
	var mu sync.Mutex
	store := make(map[string]cachedIdempotentResp)

	return func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			key := c.Request.Header.Get("Idempotency-Key")
			if key == "" || c.Request.Method == http.MethodGet || c.Request.Method == http.MethodHead {
				return next(c)
			}
			cacheKey := c.Request.Method + ":" + c.Request.URL.Path + ":" + key
			now := time.Now()

			mu.Lock()
			if entry, ok := store[cacheKey]; ok && now.Before(entry.expiresAt) {
				mu.Unlock()
				for k, vals := range entry.headers {
					for _, v := range vals {
						c.Response.Header().Add(k, v)
					}
				}
				c.Response.Header().Set("HX-Idempotency-Replay", "true")
				c.Response.WriteHeader(entry.status)
				_, _ = c.Response.Write(entry.body)
				return nil
			}
			mu.Unlock()

			rec := &respRecorder{header: make(http.Header), status: http.StatusOK}
			orig := c.Response
			c.Response = rec
			err := next(c)
			c.Response = orig
			if err != nil {
				return err
			}

			body := append([]byte(nil), rec.buf.Bytes()...)
			hdrClone := rec.header.Clone()
			if rec.status < 500 {
				mu.Lock()
				for k, v := range store {
					if now.After(v.expiresAt) {
						delete(store, k)
					}
				}
				store[cacheKey] = cachedIdempotentResp{
					status:    rec.status,
					headers:   hdrClone,
					body:      body,
					expiresAt: now.Add(ttl),
				}
				mu.Unlock()
			}

			for k, vals := range rec.header {
				for _, v := range vals {
					orig.Header().Add(k, v)
				}
			}
			orig.WriteHeader(rec.status)
			_, _ = orig.Write(body)
			return nil
		}
	}
}
