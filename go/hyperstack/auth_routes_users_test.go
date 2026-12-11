package hyperstack

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestRouteGroupsParamsPageAndManifest(t *testing.T) {
	app := New()
	var trace []string

	app.Use(func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			trace = append(trace, "global")
			return next(c)
		}
	})

	app.GET("/public", func(c *Context) error {
		trace = append(trace, "public")
		return c.HTML("public")
	})

	admin := app.Group("/admin", func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			trace = append(trace, "admin")
			return next(c)
		}
	})

	v1 := admin.Group("/v1", func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			trace = append(trace, "v1")
			return next(c)
		}
	})

	v1.GET("/items/{id}", func(c *Context) error {
		body := "item=" + c.Param("id") + ",tab=" + c.Query("tab")
		return c.Page("item-panel", "Item Details", body, nil)
	})

	app.MountRoutesManifest("/_hs/routes")

	// 1. Public route must not run group middlewares
	trace = nil
	pubRec := httptest.NewRecorder()
	app.ServeHTTP(pubRec, httptest.NewRequest(http.MethodGet, "/public", nil))
	if pubRec.Code != http.StatusOK || strings.Join(trace, ",") != "global,public" {
		t.Fatalf("unexpected public trace=%v code=%d", trace, pubRec.Code)
	}

	// 2. Direct GET to grouped route returns full HTML shell + path param
	trace = nil
	fullReq := httptest.NewRequest(http.MethodGet, "/admin/v1/items/42?tab=specs", nil)
	fullRec := httptest.NewRecorder()
	app.ServeHTTP(fullRec, fullReq)
	if fullRec.Code != http.StatusOK || strings.Join(trace, ",") != "global,admin,v1" {
		t.Fatalf("unexpected group trace=%v code=%d", trace, fullRec.Code)
	}
	if !strings.Contains(fullRec.Body.String(), "<!DOCTYPE html>") || !strings.Contains(fullRec.Body.String(), "item=42,tab=specs") {
		t.Fatalf("expected full HTML shell with params, got: %s", fullRec.Body.String())
	}

	// 3. HTMX GET returns <hx-partial> fragment only
	hxReq := httptest.NewRequest(http.MethodGet, "/admin/v1/items/42?tab=audit", nil)
	hxReq.Header.Set("HX-Request", "true")
	hxRec := httptest.NewRecorder()
	app.ServeHTTP(hxRec, hxReq)
	if hxRec.Body.String() != `<hx-partial id="item-panel">item=42,tab=audit</hx-partial>` {
		t.Fatalf("expected hx-partial swap, got: %s", hxRec.Body.String())
	}

	// 4. Route manifest exports sorted .mx table
	mxRec := httptest.NewRecorder()
	app.ServeHTTP(mxRec, httptest.NewRequest(http.MethodGet, "/_hs/routes", nil))
	if !strings.Contains(mxRec.Body.String(), "| GET | /admin/v1/items/{id} |") {
		t.Fatalf("missing route in .mx manifest: %s", mxRec.Body.String())
	}
}

func TestMountAuthSignInRevocationAndRequireAuth(t *testing.T) {
	app := New()
	store := NewMemorySessionStore()
	salt := "hs-test-salt"
	passDigest := HashPasswordSHA256(salt, "s3cr3t-pass")

	mgr := app.MountAuth(AuthConfig{
		Prefix:        "/auth",
		AfterLoginURL: "/dashboard",
		Session: SessionConfig{
			Secret: []byte("super-secret-signing-key-32-bytes!!"),
			TTL:    time.Hour,
			Store:  store,
		},
		Authenticate: func(_ context.Context, username, password string) (*Session, error) {
			if username == "alice" && VerifyPasswordSHA256(salt, password, passDigest) {
				return &Session{
					UserID:      "alice",
					Roles:       []string{"physician", "editor"},
					Permissions: []string{"chart.read", "order.write"},
				}, nil
			}
			return nil, errors.New("bad credentials")
		},
	})

	protected := app.Group("/dashboard", RequireAuth("/auth/login"))
	protected.GET("/", func(c *Context) error {
		return c.HTML("welcome:" + c.Session().UserID)
	})

	// 1. RequireAuth redirects browser GET -> 303 and HTMX -> HX-Redirect
	unauthRec := httptest.NewRecorder()
	app.ServeHTTP(unauthRec, httptest.NewRequest(http.MethodGet, "/dashboard", nil))
	if unauthRec.Code != http.StatusSeeOther || unauthRec.Header().Get("Location") != "/auth/login?next=%2Fdashboard" {
		t.Fatalf("expected 303 redirect to login, code=%d loc=%q", unauthRec.Code, unauthRec.Header().Get("Location"))
	}
	unauthHxReq := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
	unauthHxReq.Header.Set("HX-Request", "true")
	unauthHxRec := httptest.NewRecorder()
	app.ServeHTTP(unauthHxRec, unauthHxReq)
	if unauthHxRec.Header().Get("HX-Redirect") != "/auth/login?next=%2Fdashboard" {
		t.Fatalf("expected HX-Redirect header, got %q", unauthHxRec.Header().Get("HX-Redirect"))
	}

	// 2. Bad login returns 422 HTML validation error fragment
	badForm := url.Values{"username": {"alice"}, "password": {"wrong"}}
	badReq := httptest.NewRequest(http.MethodPost, "/auth/login", strings.NewReader(badForm.Encode()))
	badReq.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	badRec := httptest.NewRecorder()
	app.ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusUnprocessableEntity || !strings.Contains(badRec.Body.String(), `data-error-for="credentials"`) {
		t.Fatalf("expected 422 validation error, got code=%d body=%s", badRec.Code, badRec.Body.String())
	}

	// 3. Valid login mints signed HttpOnly cookie, ignores unsafe open redirect, sets both role headers
	goodForm := url.Values{"username": {"alice"}, "password": {"s3cr3t-pass"}, "next": {"//evil.example/steal"}}
	goodReq := httptest.NewRequest(http.MethodPost, "/auth/login", strings.NewReader(goodForm.Encode()))
	goodReq.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	goodReq.Header.Set("HX-Request", "true")
	goodRec := httptest.NewRecorder()
	app.ServeHTTP(goodRec, goodReq)
	if goodRec.Code != http.StatusOK || goodRec.Header().Get("HX-Redirect") != "/dashboard" {
		t.Fatalf("expected safe HX-Redirect=/dashboard, code=%d hdr=%q", goodRec.Code, goodRec.Header().Get("HX-Redirect"))
	}
	if goodRec.Header().Get("HX-Auth-Roles") != "physician,editor" || goodRec.Header().Get("HX-User-Roles") != "physician,editor" {
		t.Fatalf("expected synchronized role headers, got auth=%q user=%q", goodRec.Header().Get("HX-Auth-Roles"), goodRec.Header().Get("HX-User-Roles"))
	}

	var sessCookie *http.Cookie
	for _, ck := range goodRec.Result().Cookies() {
		if ck.Name == "__hs_session" {
			sessCookie = ck
		}
	}
	if sessCookie == nil || !sessCookie.HttpOnly || sessCookie.Value == "" {
		t.Fatalf("expected HttpOnly __hs_session cookie, got %+v", sessCookie)
	}

	// 4. Tampered cookie is rejected cleanly
	tamperedReq := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
	tamperedReq.AddCookie(&http.Cookie{Name: "__hs_session", Value: sessCookie.Value + "x"})
	tamperedRec := httptest.NewRecorder()
	app.ServeHTTP(tamperedRec, tamperedReq)
	if tamperedRec.Code != http.StatusSeeOther {
		t.Fatalf("expected tampered session cookie to be rejected with 303, got %d", tamperedRec.Code)
	}

	// 5. Authenticated access to protected group + /auth/session works
	authReq := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
	authReq.AddCookie(sessCookie)
	authRec := httptest.NewRecorder()
	app.ServeHTTP(authRec, authReq)
	if authRec.Code != http.StatusOK || authRec.Body.String() != "welcome:alice" {
		t.Fatalf("expected welcome:alice, got code=%d body=%s", authRec.Code, authRec.Body.String())
	}

	sessReq := httptest.NewRequest(http.MethodGet, "/auth/session", nil)
	sessReq.AddCookie(sessCookie)
	sessReq.Header.Set("Accept", "application/json")
	sessRec := httptest.NewRecorder()
	app.ServeHTTP(sessRec, sessReq)
	var sessJSON map[string]any
	if err := json.Unmarshal(sessRec.Body.Bytes(), &sessJSON); err != nil || sessJSON["userId"] != "alice" {
		t.Fatalf("unexpected /auth/session JSON: err=%v body=%s", err, sessRec.Body.String())
	}

	// 6. Logout revokes server-side session from MemorySessionStore
	logoutReq := httptest.NewRequest(http.MethodPost, "/auth/logout", nil)
	logoutReq.AddCookie(sessCookie)
	logoutReq.Header.Set("HX-Request", "true")
	logoutRec := httptest.NewRecorder()
	app.ServeHTTP(logoutRec, logoutReq)
	if logoutRec.Header().Get("HX-Auth-Reset") != "true" {
		t.Fatalf("expected HX-Auth-Reset=true on logout")
	}
	if postLogoutSess, _ := mgr.FromRequest(authReq); postLogoutSess != nil {
		t.Fatalf("expected old cookie session to be revoked after logout, got %+v", postLogoutSess)
	}
}

func TestUsersMiddlewareClassificationStickyCookieAndAnalytics(t *testing.T) {
	app := New()
	app.Use(SessionAuthMiddleware(func(r *http.Request) (*Session, error) {
		if r.Header.Get("X-User") == "u99" {
			return &Session{UserID: "u99", Roles: []string{"analyst"}}, nil
		}
		return nil, nil
	}))
	hub := app.MountUsers(UsersConfig{
		StickyNodeID: "node-ap-south-1",
		Secret:       []byte("users-signing-key-32-bytes-long!!"),
		RespectDNT:   true,
	})

	app.GET("/profile", func(c *Context) error {
		return c.HTML(c.UserContextMeta())
	})

	// 1. Mobile UA + Client Hint mints __hs_vid + signed __hs_node and embeds hx-user-context meta
	mobReq := httptest.NewRequest(http.MethodGet, "/profile", nil)
	mobReq.Header.Set("User-Agent", "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36")
	mobReq.Header.Set("Sec-CH-UA-Mobile", "?1")
	mobReq.Header.Set("Sec-CH-UA-Platform", `"Android"`)
	mobReq.Header.Set("X-User", "u99")
	mobRec := httptest.NewRecorder()
	app.ServeHTTP(mobRec, mobReq)

	if mobRec.Header().Get("HX-Device-Class") != "mobile" {
		t.Fatalf("expected mobile device class, got %q", mobRec.Header().Get("HX-Device-Class"))
	}
	if mobRec.Header().Get("HX-Sticky-Node") != "node-ap-south-1" {
		t.Fatalf("expected HX-Sticky-Node=node-ap-south-1, got %q", mobRec.Header().Get("HX-Sticky-Node"))
	}
	if !strings.Contains(mobRec.Body.String(), `<meta name="hx-user-context"`) || !strings.Contains(mobRec.Body.String(), `u99`) {
		t.Fatalf("missing user context meta tag: %s", mobRec.Body.String())
	}

	var visCookie, nodeCookie *http.Cookie
	for _, ck := range mobRec.Result().Cookies() {
		if ck.Name == "__hs_vid" {
			visCookie = ck
		} else if ck.Name == "__hs_node" {
			nodeCookie = ck
		}
	}
	if visCookie == nil || nodeCookie == nil {
		t.Fatalf("expected both __hs_vid and __hs_node cookies, got vid=%v node=%v", visCookie, nodeCookie)
	}

	// 2. Post analytics event batch with PII redaction + persistent visitor attribution
	evBody := `{"events":[{"name":"cta_upgrade","path":"/pricing","props":{"plan":"pro","password":"leak","token":"abc"}}]}`
	evReq := httptest.NewRequest(http.MethodPost, "/_hs/events", strings.NewReader(evBody))
	evReq.Header.Set("Content-Type", "application/json")
	evReq.Header.Set("User-Agent", mobReq.Header.Get("User-Agent"))
	evReq.AddCookie(visCookie)
	evReq.AddCookie(nodeCookie)
	evRec := httptest.NewRecorder()
	app.ServeHTTP(evRec, evReq)
	if evRec.Code != http.StatusAccepted {
		t.Fatalf("expected 202 Accepted on /_hs/events, got %d (%s)", evRec.Code, evRec.Body.String())
	}

	stats := hub.Stats()
	if stats.TotalEvents != 1 || stats.UniqueVisitors != 1 || stats.EventCounts["cta_upgrade"] != 1 {
		t.Fatalf("unexpected analytics stats: %+v", stats)
	}
	if got := hub.events[0].Props["password"]; got != "[REDACTED]" {
		t.Fatalf("expected password field redacted, got %q", got)
	}

	// 3. RespectDNT=true suppresses visitor cookie & drops beacon cleanly with 204
	dntReq := httptest.NewRequest(http.MethodPost, "/_hs/events", strings.NewReader(evBody))
	dntReq.Header.Set("DNT", "1")
	dntRec := httptest.NewRecorder()
	app.ServeHTTP(dntRec, dntReq)
	if dntRec.Code != http.StatusNoContent {
		t.Fatalf("expected 204 No Content when DNT=1, got %d", dntRec.Code)
	}
	if hub.Stats().TotalEvents != 1 {
		t.Fatalf("expected DNT request not to record telemetry, total=%d", hub.Stats().TotalEvents)
	}

	// 4. /_hs/analytics/summary HTMX partial renders summary cleanly
	sumReq := httptest.NewRequest(http.MethodGet, "/_hs/analytics/summary", nil)
	sumReq.Header.Set("HX-Request", "true")
	sumRec := httptest.NewRecorder()
	app.ServeHTTP(sumRec, sumReq)
	if !strings.Contains(sumRec.Body.String(), `<hx-partial id="hs-users-summary">`) || !strings.Contains(sumRec.Body.String(), "cta_upgrade") {
		t.Fatalf("unexpected summary partial: %s", sumRec.Body.String())
	}
}
