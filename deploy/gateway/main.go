// Access code gate for first launch. Each app keeps its own native sign-in.
// The gate issues short-lived browser sessions. It never forwards the access code.
package main

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"sync"
	"syscall"
	"time"
)

const gateCookie = "__Host-arcade"
const login = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Private preview — Repo Arcade</title><style>
body{background:#0c0c15;color:#ecebf5;font:16px/1.6 monospace;max-width:390px;margin:14vh auto;padding:22px}
h1{color:#69f6ad;font-size:1.4em}p{color:#b6b5c8}input,button{box-sizing:border-box;font:inherit;width:100%;padding:.7em;border-radius:6px;border:1px solid #484762;margin-top:10px}
input{background:#161627;color:white}button{color:#0d101b;background:#69f6ad;cursor:pointer;font-weight:bold}
</style><h1>&gt; Repo Arcade_</h1><p>Private preview. This is a shared installation. Use sample data only.</p>
<form action="/_arcade/login" method="post"><label>Access code<input type="password" autocomplete="off" name="code" required maxlength="256"></label><button>Continue</button></form></html>`

func gate(target *url.URL, secret string, ready func() bool, secure bool) http.Handler {
	var lock sync.Mutex
	sessions := make(map[string]time.Time)
	proxy := &httputil.ReverseProxy{Rewrite: func(p *httputil.ProxyRequest) {
		p.SetURL(target)
		p.Out.Host = p.In.Host
		p.SetXForwarded()
		if secure {
			p.Out.Header.Set("X-Forwarded-Proto", "https")
		}
		p.Out.Header.Del("Cookie")
		for _, c := range p.In.Cookies() {
			if c.Name != gateCookie {
				p.Out.AddCookie(c)
			}
		}
	}}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Robots-Tag", "noindex, nofollow")
		w.Header().Set("Cache-Control", "private, no-store")
		if r.URL.Path == "/_arcade/health" {
			if !ready() {
				http.Error(w, "starting", 503)
				return
			}
			io.WriteString(w, "ready")
			return
		}
		if r.URL.Path == "/_arcade/login" && r.Method == "POST" {
			r.Body = http.MaxBytesReader(w, r.Body, 2048)
			if r.ParseForm() != nil || len(secret) < 24 || subtle.ConstantTimeCompare([]byte(r.PostForm.Get("code")), []byte(secret)) != 1 {
				http.Error(w, "Access code rejected. Go back to try again.", 401)
				return
			}
			var raw [32]byte
			if _, err := rand.Read(raw[:]); err != nil {
				http.Error(w, "Cannot start session", 500)
				return
			}
			token := hex.EncodeToString(raw[:])
			lock.Lock()
			for key, end := range sessions {
				if time.Now().After(end) {
					delete(sessions, key)
				}
			}
			if len(sessions) >= 256 {
				lock.Unlock()
				http.Error(w, "Preview is full", 429)
				return
			}
			sessions[token] = time.Now().Add(time.Hour)
			lock.Unlock()
			http.SetCookie(w, &http.Cookie{Name: gateCookie, Value: token, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: 3600})
			http.Redirect(w, r, "/", http.StatusSeeOther)
			return
		}
		c, err := r.Cookie(gateCookie)
		if err == nil {
			lock.Lock()
			exp := sessions[c.Value]
			if r.URL.Path == "/_arcade/logout" {
				delete(sessions, c.Value)
				exp = time.Time{}
			}
			lock.Unlock()
			if time.Now().Before(exp) {
				proxy.ServeHTTP(w, r)
				return
			}
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Content-Security-Policy", "default-src \x27none\x27; style-src \x27unsafe-inline\x27; form-action \x27self\x27; frame-ancestors \x27none\x27")
		w.WriteHeader(http.StatusUnauthorized)
		io.WriteString(w, login)
	})
}

func required(key string) string {
	value := os.Getenv(key)
	if value == "" {
		log.Fatal("Missing " + key)
	}
	return value
}

func configure(app string) (int, string) {
	switch app {
	case "immich":
		kv, err := url.Parse(required("ARCADE_KV"))
		if err != nil || kv.Hostname() == "" || kv.Port() == "" {
			log.Fatal("Invalid Key Value address")
		}
		settings := map[string]any{"host": kv.Hostname()}
		if kv.User != nil {
			settings["username"] = kv.User.Username()
			settings["password"], _ = kv.User.Password()
		}
		settings["port"] = json.Number(kv.Port())
		data, err := json.Marshal(settings)
		if err != nil {
			log.Fatal(err)
		}
		os.Setenv("REDIS_URL", "ioredis://"+base64.StdEncoding.EncodeToString(data))
		os.Setenv("IMMICH_CONFIG_MACHINE_LEARNING_URLS", "http://"+required("ARCADE_ML_HOST")+":3003")
		return 2283, "/api/server/ping"
	case "twenty":
		if os.Getenv("SERVER_URL") == "" {
			os.Setenv("SERVER_URL", required("RENDER_EXTERNAL_URL"))
		}
		return 3000, "/healthz"
	case "voice":
		return 3900, "/system/info"
	case "gnm":
		return 8000, "/healthz"
	}
	log.Fatal("Unknown APP_ID")
	return 0, ""
}

func launch(args []string, extra []string, done chan<- error) *exec.Cmd {
	cmd := exec.Command(args[0], args[1:]...)
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	cmd.Env = append(os.Environ(), extra...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err := cmd.Start(); err != nil {
		log.Fatal(err)
	}
	go func() { done <- cmd.Wait() }()
	return cmd
}

func main() {
	app, secret, publicPort := required("APP_ID"), required("ARCADE_ACCESS"), required("PORT")
	if len(secret) < 24 || len(os.Args) < 2 {
		log.Fatal("Set a random access code of 24+ characters and a launch command")
	}
	os.Unsetenv("ARCADE_ACCESS")
	port, path := configure(app)
	os.Setenv("PORT", fmt.Sprint(port))
	target, _ := url.Parse(fmt.Sprintf("http://127.0.0.1:%d", port))
	client := &http.Client{Timeout: 3 * time.Second, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}
	ready := func() bool {
		res, err := client.Get(target.String() + path)
		if err != nil {
			return false
		}
		res.Body.Close()
		return res.StatusCode >= 200 && res.StatusCode < 400
	}
	ctx, cancel := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer cancel()
	done := make(chan error, 3)
	procs := []*exec.Cmd{launch(os.Args[1:], nil, done)}
	secure := os.Getenv("ARCADE_LOCAL_HTTP") != "1" || os.Getenv("RENDER_EXTERNAL_URL") != ""
	srv := &http.Server{Addr: ":" + publicPort, Handler: gate(target, secret, ready, secure), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 90 * time.Second}
	go func() { done <- srv.ListenAndServe() }()
	// Twenty uses one shared local storage directory. Start the worker only after migrations.
	var tick <-chan time.Time
	if app == "twenty" {
		tick = time.Tick(3 * time.Second)
	}
	status := 0
loop:
	for {
		select {
		case <-ctx.Done():
			break loop
		case err := <-done:
			log.Printf("Application exited: %v", err)
			status = 1
			break loop
		case <-tick:
			if ready() {
				procs = append(procs, launch([]string{"yarn", "worker:prod"}, []string{"DISABLE_DB_MIGRATIONS=true", "DISABLE_CRON_JOBS_REGISTRATION=true"}, done))
				tick = nil
			}
		}
	}
	srv.Close()
	for _, cmd := range procs {
		syscall.Kill(-cmd.Process.Pid, syscall.SIGTERM)
	}
	for range procs {
		select {
		case <-done:
		case <-time.After(10 * time.Second):
		}
	}
	os.Exit(status)
}
