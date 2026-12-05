package hyperstack

import (
	"io/fs"
	"net/http"
	"strings"
)

// ServeEmbedFS serves embedded static assets (such as //go:embed public) with
// offline/PWA cache headers for /vendor/ and /sw.js and trailing-slash safety.
func ServeEmbedFS(prefix string, fsys fs.FS, stripRoot string) http.Handler {
	sub := fsys
	if stripRoot != "" {
		if s, err := fs.Sub(fsys, strings.Trim(stripRoot, "/")); err == nil {
			sub = s
		}
	}
	fileSrv := http.FileServer(http.FS(sub))
	normPrefix := normalizePattern(prefix)
	if normPrefix == "/" {
		normPrefix = ""
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := r.URL.Path
		if normPrefix != "" && strings.HasPrefix(p, normPrefix) {
			p = strings.TrimPrefix(p, normPrefix)
			if p == "" {
				p = "/"
			}
			cloned := r.Clone(r.Context())
			u := *r.URL
			u.Path = p
			cloned.URL = &u
			r = cloned
		}

		switch {
		case p == "/sw.js":
			w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
			w.Header().Set("Service-Worker-Allowed", "/")
		case strings.HasPrefix(p, "/vendor/"):
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		default:
			w.Header().Set("Cache-Control", "public, max-age=3600")
		}

		fileSrv.ServeHTTP(w, r)
	})
}

// StaticFS mounts an embedded fs.FS at prefix on App's internal mux.
func (a *App) StaticFS(prefix string, fsys fs.FS, stripRoot string) {
	handler := ServeEmbedFS(prefix, fsys, stripRoot)
	mount := normalizePattern(prefix)
	if mount == "" || mount == "/" {
		a.mux.Handle("/", handler)
		return
	}
	a.mux.Handle(mount, handler)
	a.mux.Handle(mount+"/", handler)
}
