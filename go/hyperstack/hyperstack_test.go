package hyperstack

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func TestTrailingSlashNormalizationAndUseMiddleware(t *testing.T) {
	app := New()
	var trace []string
	app.Use(func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			trace = append(trace, "mw1")
			return next(c)
		}
	})
	app.Use(func(next HandlerFunc) HandlerFunc {
		return func(c *Context) error {
			trace = append(trace, "mw2")
			return next(c)
		}
	})

	app.GET("/demo/mobile", func(c *Context) error {
		return c.HTML("<app-shellui>ok</app-shellui>")
	})

	for _, urlPath := range []string{"/demo/mobile", "/demo/mobile/"} {
		trace = nil
		req := httptest.NewRequest(http.MethodGet, urlPath, nil)
		rec := httptest.NewRecorder()
		app.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 for %s, got %d", urlPath, rec.Code)
		}
		if strings.Join(trace, ",") != "mw1,mw2" {
			t.Fatalf("unexpected middleware order: %v", trace)
		}
		if !strings.Contains(rec.Body.String(), "<app-shellui>ok</app-shellui>") {
			t.Fatalf("unexpected body: %s", rec.Body.String())
		}
	}
}

func TestSessionRBACAndCSRFAndIdempotency(t *testing.T) {
	app := New()
	app.Use(SessionAuthMiddleware(func(r *http.Request) (*Session, error) {
		if r.Header.Get("X-Test-User") == "nurse" {
			return &Session{UserID: "u1", Roles: []string{"nurse"}, Permissions: []string{"chart.read"}}, nil
		}
		if r.Header.Get("X-Test-User") == "physician" {
			return &Session{UserID: "u2", Roles: []string{"physician"}, Permissions: []string{"chart.read", "order.write"}}, nil
		}
		return nil, nil
	}))
	app.Use(CSRFMiddleware())
	app.Use(IdempotencyMiddleware(time.Minute))

	app.GET("/form", func(c *Context) error {
		return c.HTML(`<form>ok</form>`)
	})

	calls := 0
	app.POST("/orders", RequireRole("physician")(func(c *Context) error {
		calls++
		c.Invalidate("orders", "summary")
		return c.HTML(Partial("orders-panel", "created"))
	}))

	// 1. Safe GET mints CSRF cookie
	getReq := httptest.NewRequest(http.MethodGet, "/form", nil)
	getRec := httptest.NewRecorder()
	app.ServeHTTP(getRec, getReq)
	var csrfCookie *http.Cookie
	for _, ck := range getRec.Result().Cookies() {
		if ck.Name == "__hs_csrf" {
			csrfCookie = ck
		}
	}
	if csrfCookie == nil || csrfCookie.Value == "" {
		t.Fatalf("expected __hs_csrf cookie on GET")
	}

	// 2. POST without CSRF token is rejected 403
	noCsrfReq := httptest.NewRequest(http.MethodPost, "/orders", nil)
	noCsrfReq.Header.Set("X-Test-User", "physician")
	noCsrfRec := httptest.NewRecorder()
	app.ServeHTTP(noCsrfRec, noCsrfReq)
	if noCsrfRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 without CSRF token, got %d", noCsrfRec.Code)
	}

	// 3. POST with valid CSRF by nurse fails RequireRole("physician") 403 and still returns HX-User-Roles
	nurseReq := httptest.NewRequest(http.MethodPost, "/orders", nil)
	nurseReq.AddCookie(csrfCookie)
	nurseReq.Header.Set("X-CSRF-Token", csrfCookie.Value)
	nurseReq.Header.Set("X-Test-User", "nurse")
	nurseRec := httptest.NewRecorder()
	app.ServeHTTP(nurseRec, nurseReq)
	if nurseRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for nurse, got %d", nurseRec.Code)
	}
	if nurseRec.Header().Get("HX-User-Roles") != "nurse" {
		t.Fatalf("expected HX-User-Roles=nurse, got %q", nurseRec.Header().Get("HX-User-Roles"))
	}

	// 4. First POST with physician + Idempotency-Key runs handler once
	for i := 0; i < 2; i++ {
		req := httptest.NewRequest(http.MethodPost, "/orders", nil)
		req.AddCookie(csrfCookie)
		req.Header.Set("X-CSRF-Token", csrfCookie.Value)
		req.Header.Set("X-Test-User", "physician")
		req.Header.Set("Idempotency-Key", "idem-123")
		rec := httptest.NewRecorder()
		app.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("attempt %d expected 200, got %d", i, rec.Code)
		}
		if rec.Header().Get("HX-Invalidate") != "orders,summary" {
			t.Fatalf("attempt %d expected HX-Invalidate, got %q", i, rec.Header().Get("HX-Invalidate"))
		}
		if i == 1 && rec.Header().Get("HX-Idempotency-Replay") != "true" {
			t.Fatalf("expected HX-Idempotency-Replay=true on duplicate key")
		}
		if !strings.Contains(rec.Body.String(), `<hx-partial id="orders-panel">created</hx-partial>`) {
			t.Fatalf("unexpected body on attempt %d: %s", i, rec.Body.String())
		}
	}
	if calls != 1 {
		t.Fatalf("expected handler to execute exactly once, got %d", calls)
	}
}

func TestValidationErrorRedirectAndFormatMxAndEmbedFS(t *testing.T) {
	app := New()
	app.POST("/submit", func(c *Context) error {
		return c.ValidationError(map[string]string{"email": "Invalid format"}, "Check fields")
	})
	app.POST("/go-home", func(c *Context) error {
		return c.Redirect("/dashboard")
	})
	app.GET("/data.mx", func(c *Context) error {
		return c.MX(FormatMxResponse(
			map[string]string{"mode": "live"},
			"Items",
			[]string{"name", "expr"},
			[][]string{{"A", "x | y"}},
		))
	})

	fsys := fstest.MapFS{
		"public/vendor/htmx.min.js": {Data: []byte("/* htmx 4 */")},
		"public/sw.js":              {Data: []byte("// sw")},
	}
	app.StaticFS("/assets", fsys, "public")

	// ValidationError
	rec := httptest.NewRecorder()
	app.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/submit", nil))
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422, got %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), `data-error-for="email"`) {
		t.Fatalf("missing data-error-for in 422 body: %s", rec.Body.String())
	}

	// HX-Redirect
	hxReq := httptest.NewRequest(http.MethodPost, "/go-home", nil)
	hxReq.Header.Set("HX-Request", "true")
	hxRec := httptest.NewRecorder()
	app.ServeHTTP(hxRec, hxReq)
	if hxRec.Header().Get("HX-Redirect") != "/dashboard" {
		t.Fatalf("expected HX-Redirect=/dashboard, got %q", hxRec.Header().Get("HX-Redirect"))
	}

	// Escaped pipe .mx response
	mxRec := httptest.NewRecorder()
	app.ServeHTTP(mxRec, httptest.NewRequest(http.MethodGet, "/data.mx", nil))
	if !strings.Contains(mxRec.Body.String(), `| A | x \| y |`) {
		t.Fatalf("expected escaped pipe in .mx response: %s", mxRec.Body.String())
	}

	// Embedded FS serving + cache headers
	swRec := httptest.NewRecorder()
	app.ServeHTTP(swRec, httptest.NewRequest(http.MethodGet, "/assets/sw.js", nil))
	if swRec.Code != http.StatusOK || swRec.Header().Get("Service-Worker-Allowed") != "/" {
		t.Fatalf("unexpected sw.js embed response: code=%d hdr=%v", swRec.Code, swRec.Header())
	}
	vendorRec := httptest.NewRecorder()
	app.ServeHTTP(vendorRec, httptest.NewRequest(http.MethodGet, "/assets/vendor/htmx.min.js", nil))
	bodyBytes, _ := io.ReadAll(vendorRec.Result().Body)
	if string(bodyBytes) != "/* htmx 4 */" || !strings.Contains(vendorRec.Header().Get("Cache-Control"), "immutable") {
		t.Fatalf("unexpected vendor embed response: %q cache=%q", string(bodyBytes), vendorRec.Header().Get("Cache-Control"))
	}
}
