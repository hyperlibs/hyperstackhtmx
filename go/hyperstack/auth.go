package hyperstack

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"net/http"
	"strings"
	"sync"
	"time"
)

// SessionStore backs revocable server-side sessions (optional; nil uses signed stateless cookies).
type SessionStore interface {
	Get(ctx context.Context, id string) (*Session, error)
	Put(ctx context.Context, id string, sess *Session, ttl time.Duration) error
	Delete(ctx context.Context, id string) error
}

type memSessionEntry struct {
	sess      *Session
	expiresAt time.Time
}

// MemorySessionStore is a concurrency-safe in-memory SessionStore suitable for single-node apps & tests.
type MemorySessionStore struct {
	mu      sync.RWMutex
	entries map[string]memSessionEntry
}

// NewMemorySessionStore allocates a ready-to-use in-memory SessionStore.
func NewMemorySessionStore() *MemorySessionStore {
	return &MemorySessionStore{entries: make(map[string]memSessionEntry)}
}

func (m *MemorySessionStore) Get(_ context.Context, id string) (*Session, error) {
	m.mu.RLock()
	entry, ok := m.entries[id]
	m.mu.RUnlock()
	if !ok || time.Now().After(entry.expiresAt) {
		return nil, nil
	}
	return entry.sess, nil
}

func (m *MemorySessionStore) Put(_ context.Context, id string, sess *Session, ttl time.Duration) error {
	clone := &Session{
		UserID:      sess.UserID,
		Roles:       append([]string(nil), sess.Roles...),
		Permissions: append([]string(nil), sess.Permissions...),
		Token:       sess.Token,
	}
	if len(sess.Metadata) > 0 {
		clone.Metadata = make(map[string]string, len(sess.Metadata))
		for k, v := range sess.Metadata {
			clone.Metadata[k] = v
		}
	}
	m.mu.Lock()
	m.entries[id] = memSessionEntry{sess: clone, expiresAt: time.Now().Add(ttl)}
	m.mu.Unlock()
	return nil
}

func (m *MemorySessionStore) Delete(_ context.Context, id string) error {
	m.mu.Lock()
	delete(m.entries, id)
	m.mu.Unlock()
	return nil
}

// SessionConfig configures signed HttpOnly cookie sessions.
type SessionConfig struct {
	CookieName string
	Secret     []byte
	TTL        time.Duration
	Secure     bool
	SameSite   http.SameSite
	Store      SessionStore
}

type signedTokenPayload struct {
	SessionID   string            `json:"sid,omitempty"`
	UserID      string            `json:"uid,omitempty"`
	Roles       []string          `json:"roles,omitempty"`
	Permissions []string          `json:"perms,omitempty"`
	Metadata    map[string]string `json:"meta,omitempty"`
	ExpiresAt   int64             `json:"exp"`
}

// SessionManager signs, verifies, mints, and revokes Hyperstack session cookies.
type SessionManager struct {
	cfg SessionConfig
}

// NewSessionManager initializes a SessionManager with CSPRNG fallback keys when Secret is empty.
func NewSessionManager(cfg SessionConfig) *SessionManager {
	if cfg.CookieName == "" {
		cfg.CookieName = "__hs_session"
	}
	if cfg.TTL <= 0 {
		cfg.TTL = 24 * time.Hour
	}
	if cfg.SameSite == 0 {
		cfg.SameSite = http.SameSiteLaxMode
	}
	if len(cfg.Secret) == 0 {
		secret := make([]byte, 32)
		_, _ = rand.Read(secret)
		cfg.Secret = secret
	}
	return &SessionManager{cfg: cfg}
}

func randomHex(nBytes int) string {
	buf := make([]byte, nBytes)
	_, _ = rand.Read(buf)
	return hex.EncodeToString(buf)
}

func (m *SessionManager) sign(payloadB64 string) string {
	mac := hmac.New(sha256.New, m.cfg.Secret)
	_, _ = mac.Write([]byte(payloadB64))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (m *SessionManager) verify(raw string) ([]byte, error) {
	dot := strings.IndexByte(raw, '.')
	if dot <= 0 || dot >= len(raw)-1 {
		return nil, errors.New("malformed signed token")
	}
	payloadB64 := raw[:dot]
	sigB64 := raw[dot+1:]
	expectedSig := m.sign(payloadB64)
	if subtle.ConstantTimeCompare([]byte(sigB64), []byte(expectedSig)) != 1 {
		return nil, errors.New("invalid token signature")
	}
	return base64.RawURLEncoding.DecodeString(payloadB64)
}

// EncodeToken encodes s into a signed stateless or session-ID cookie value.
func (m *SessionManager) EncodeToken(ctx context.Context, s *Session) (string, error) {
	if s == nil {
		return "", errors.New("nil session")
	}
	exp := time.Now().Add(m.cfg.TTL)
	payload := signedTokenPayload{ExpiresAt: exp.Unix()}
	if m.cfg.Store != nil {
		sid := s.Token
		if sid == "" {
			sid = "hs_" + randomHex(16)
		}
		if err := m.cfg.Store.Put(ctx, sid, s, m.cfg.TTL); err != nil {
			return "", err
		}
		payload.SessionID = sid
	} else {
		payload.UserID = s.UserID
		payload.Roles = s.Roles
		payload.Permissions = s.Permissions
		payload.Metadata = s.Metadata
	}
	rawJSON, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	payloadB64 := base64.RawURLEncoding.EncodeToString(rawJSON)
	return payloadB64 + "." + m.sign(payloadB64), nil
}

// DecodeToken verifies signature and expiration and returns the resolved Session.
func (m *SessionManager) DecodeToken(ctx context.Context, raw string) (*Session, error) {
	decoded, err := m.verify(raw)
	if err != nil {
		return nil, err
	}
	var payload signedTokenPayload
	if err := json.Unmarshal(decoded, &payload); err != nil {
		return nil, err
	}
	if time.Now().Unix() > payload.ExpiresAt {
		return nil, errors.New("session expired")
	}
	if m.cfg.Store != nil && payload.SessionID != "" {
		sess, err := m.cfg.Store.Get(ctx, payload.SessionID)
		if err != nil || sess == nil {
			return nil, errors.New("session revoked or missing")
		}
		return sess, nil
	}
	return &Session{
		UserID:      payload.UserID,
		Roles:       payload.Roles,
		Permissions: payload.Permissions,
		Token:       payload.SessionID,
		Metadata:    payload.Metadata,
	}, nil
}

// Issue writes an HttpOnly signed session cookie onto w.
func (m *SessionManager) Issue(ctx context.Context, w http.ResponseWriter, s *Session) error {
	tok, err := m.EncodeToken(ctx, s)
	if err != nil {
		return err
	}
	http.SetCookie(w, &http.Cookie{
		Name:     m.cfg.CookieName,
		Value:    tok,
		Path:     "/",
		MaxAge:   int(m.cfg.TTL.Seconds()),
		HttpOnly: true,
		Secure:   m.cfg.Secure,
		SameSite: m.cfg.SameSite,
	})
	return nil
}

// FromRequest resolves the signed cookie session on r without throwing on unauthenticated guests.
func (m *SessionManager) FromRequest(r *http.Request) (*Session, error) {
	if r == nil {
		return nil, nil
	}
	ck, err := r.Cookie(m.cfg.CookieName)
	if err != nil || ck.Value == "" {
		return nil, nil
	}
	sess, err := m.DecodeToken(r.Context(), ck.Value)
	if err != nil {
		return nil, nil
	}
	return sess, nil
}

// Clear revokes any server-stored session and expires the session cookie.
func (m *SessionManager) Clear(r *http.Request, w http.ResponseWriter) {
	if r != nil && m.cfg.Store != nil {
		if ck, err := r.Cookie(m.cfg.CookieName); err == nil && ck.Value != "" {
			if decoded, err := m.verify(ck.Value); err == nil {
				var payload signedTokenPayload
				if json.Unmarshal(decoded, &payload) == nil && payload.SessionID != "" {
					_ = m.cfg.Store.Delete(r.Context(), payload.SessionID)
				}
			}
		}
	}
	http.SetCookie(w, &http.Cookie{
		Name:     m.cfg.CookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   m.cfg.Secure,
		SameSite: m.cfg.SameSite,
	})
}

// HashPasswordSHA256 creates a salted stdlib digest for quick standalone prototypes/tests.
// For external production user tables, supply Argon2id or bcrypt via AuthConfig.Authenticate.
func HashPasswordSHA256(salt, password string) string {
	sum := sha256.Sum256([]byte(salt + ":" + password))
	return hex.EncodeToString(sum[:])
}

// VerifyPasswordSHA256 compares a salted SHA-256 password digest in constant time.
func VerifyPasswordSHA256(salt, password, expectedHex string) bool {
	actual := HashPasswordSHA256(salt, password)
	return subtle.ConstantTimeCompare([]byte(actual), []byte(expectedHex)) == 1
}

// SafeRedirectTarget ensures redirect targets remain relative to this origin (prevents open redirects).
func SafeRedirectTarget(raw, fallback string) string {
	if fallback == "" {
		fallback = "/"
	}
	t := strings.TrimSpace(raw)
	if t == "" || !strings.HasPrefix(t, "/") || strings.HasPrefix(t, "//") || strings.ContainsAny(t, "\r\n\\") {
		return fallback
	}
	return t
}

// AuthConfig configures MountAuth's /auth/* routes and Hyperstack HTMX interactions.
type AuthConfig struct {
	Prefix         string
	AfterLoginURL  string
	AfterLogoutURL string
	Session        SessionConfig
	Manager        *SessionManager
	PageShell      PageShellFn
	CSRFCookieName string
	Authenticate   func(ctx context.Context, username, password string) (*Session, error)
}

func defaultLoginCardHTML(prefix, nextURL, csrfToken string) string {
	safePrefix := html.EscapeString(prefix)
	safeNext := html.EscapeString(nextURL)
	safeCSRF := html.EscapeString(csrfToken)
	return fmt.Sprintf(`<div id="auth-card" class="max-w-md mx-auto my-12 p-6 rounded-xl border border-slate-200 bg-white shadow-sm space-y-4">
  <div class="space-y-1">
    <h1 class="text-xl font-bold text-slate-900">Sign in to Hyperstack</h1>
    <p class="text-xs text-slate-500">Zero-VDom server session authentication with HTMX 4 &amp; RBAC.</p>
  </div>
  <form hx-post="%s/login" hx-target="#auth-card" hx-swap="outerHTML" class="space-y-3">
    <input type="hidden" name="next" value="%s">
    <input type="hidden" name="_csrf" value="%s">
    <div id="auth-feedback" data-error-for="credentials" class="text-xs text-red-600"></div>
    <div class="space-y-1">
      <label class="text-xs font-medium text-slate-700" for="hs-login-user">Username or Email</label>
      <input id="hs-login-user" name="username" type="text" required hx-validate="required"
             class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900">
      <span hx-error-for="username" data-error-for="username" class="text-xs text-red-600"></span>
    </div>
    <div class="space-y-1">
      <label class="text-xs font-medium text-slate-700" for="hs-login-pass">Password</label>
      <input id="hs-login-pass" name="password" type="password" required hx-validate="required"
             class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900">
      <span hx-error-for="password" data-error-for="password" class="text-xs text-red-600"></span>
    </div>
    <button type="submit" class="w-full py-2 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800">
      Sign In
    </button>
  </form>
</div>`, safePrefix, safeNext, safeCSRF)
}

// MountAuth installs session resolution middleware and registers /auth/login, /auth/logout, and /auth/session.
func (a *App) MountAuth(cfg AuthConfig) *SessionManager {
	prefix := normalizeGroupPrefix(cfg.Prefix)
	if prefix == "" {
		prefix = "/auth"
	}
	afterLogin := cfg.AfterLoginURL
	if afterLogin == "" {
		afterLogin = "/"
	}
	afterLogout := cfg.AfterLogoutURL
	if afterLogout == "" {
		afterLogout = prefix + "/login"
	}
	csrfCookie := cfg.CSRFCookieName
	if csrfCookie == "" {
		csrfCookie = "__hs_csrf"
	}
	mgr := cfg.Manager
	if mgr == nil {
		mgr = NewSessionManager(cfg.Session)
	}

	a.Use(SessionAuthMiddleware(mgr.FromRequest))

	g := a.Group(prefix)
	g.GET("/login", func(c *Context) error {
		nextURL := SafeRedirectTarget(c.Query("next"), afterLogin)
		csrfVal := ""
		if ck, err := c.Request.Cookie(csrfCookie); err == nil && ck.Value != "" {
			csrfVal = ck.Value
		} else {
			csrfVal = randomHex(16)
			http.SetCookie(c.Response, &http.Cookie{
				Name:     csrfCookie,
				Value:    csrfVal,
				Path:     "/",
				SameSite: http.SameSiteLaxMode,
				Secure:   mgr.cfg.Secure,
			})
		}
		return c.Page("auth-card", "Sign In", defaultLoginCardHTML(prefix, nextURL, csrfVal), cfg.PageShell)
	})

	g.POST("/login", func(c *Context) error {
		form, err := c.BindForm()
		if err != nil {
			return c.ValidationError(map[string]string{"credentials": "Malformed login payload"}, "Invalid request")
		}
		username := strings.TrimSpace(form["username"])
		password := form["password"]
		errs := make(map[string]string)
		if username == "" {
			errs["username"] = "Username is required"
		}
		if password == "" {
			errs["password"] = "Password is required"
		}
		if len(errs) > 0 {
			return c.ValidationError(errs, "Please fill all required credentials")
		}
		if cfg.Authenticate == nil {
			return c.ValidationError(map[string]string{"credentials": "Authenticator is not configured"}, "Authentication unavailable")
		}
		sess, authErr := cfg.Authenticate(c.Request.Context(), username, password)
		if authErr != nil || sess == nil {
			return c.ValidationError(map[string]string{"credentials": "Invalid username or password"}, "Authentication failed")
		}

		if err := mgr.Issue(c.Request.Context(), c.Response, sess); err != nil {
			return err
		}
		// Rotate CSRF token on privilege elevation to mitigate session/CSRF fixation
		http.SetCookie(c.Response, &http.Cookie{
			Name:     csrfCookie,
			Value:    randomHex(16),
			Path:     "/",
			SameSite: http.SameSiteLaxMode,
			Secure:   mgr.cfg.Secure,
		})
		c.WithSession(sess)
		c.Invalidate("*")
		nextURL := SafeRedirectTarget(form["next"], afterLogin)
		return c.Redirect(nextURL)
	})

	g.POST("/logout", func(c *Context) error {
		mgr.Clear(c.Request, c.Response)
		c.Response.Header().Set("HX-Auth-Reset", "true")
		c.Response.Header().Set("HX-User-Roles", "")
		c.Response.Header().Set("HX-Auth-Roles", "")
		c.Response.Header().Set("HX-User-Permissions", "")
		c.Response.Header().Set("HX-Auth-Permissions", "")
		c.Invalidate("*")
		return c.Redirect(afterLogout)
	})

	g.GET("/session", func(c *Context) error {
		s := c.Session()
		payload := map[string]any{
			"authenticated": s != nil,
		}
		if s != nil {
			payload["userId"] = s.UserID
			payload["roles"] = s.Roles
			payload["permissions"] = s.Permissions
		}
		if strings.Contains(c.Request.Header.Get("Accept"), "application/json") && !c.IsHtmx() {
			return c.JSON(payload)
		}
		if s == nil {
			return c.HTML(Partial("auth-session",
				fmt.Sprintf(`<div class="inline-flex items-center gap-2 text-xs text-slate-600"><span>Guest</span><a href="%s/login" class="underline font-medium">Sign in</a></div>`, html.EscapeString(prefix))))
		}
		return c.HTML(Partial("auth-session",
			fmt.Sprintf(`<div class="inline-flex items-center gap-2 text-xs text-slate-800"><span class="font-semibold">%s</span><span class="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">%s</span><button hx-post="%s/logout" class="underline text-red-600">Sign out</button></div>`,
				html.EscapeString(s.UserID), html.EscapeString(strings.Join(s.Roles, ",")), html.EscapeString(prefix))))
	})

	return mgr
}
