package main

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestPreviewAccess(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Cookie") != "native=yes" || r.Header.Get("Authorization") != "Bearer native" {
			t.Error("unexpected session headers")
		}
		w.WriteHeader(204)
	}))
	defer upstream.Close()
	u, _ := url.Parse(upstream.URL)
	const invitation = "only-used-in-a-local-unit-test"
	var ready bool
	h := gate(u, invitation, func() bool { return ready }, true)
	request := func(path, pass string, cookie *http.Cookie, status int) *httptest.ResponseRecorder {
		method := "GET"
		if pass != "" {
			method = "POST"
		}
		req := httptest.NewRequest(method, path, strings.NewReader("code="+pass))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.Header.Set("Authorization", "Bearer native")
		req.AddCookie(&http.Cookie{Name: "native", Value: "yes"})
		if cookie != nil {
			req.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != status {
			t.Fatalf("%s: expected %d, got %d", path, status, w.Code)
		}
		return w
	}
	request("/_arcade/health", "", nil, 503)
	ready = true
	request("/_arcade/health", "", nil, 200)
	request("/", "", nil, 401)
	request("/_arcade/login", "incorrect", nil, 401)
	w := request("/_arcade/login", invitation, nil, 303)
	cookie := w.Result().Cookies()[0]
	if !cookie.Secure || !cookie.HttpOnly || cookie.Value == invitation {
		t.Fatal("session cookie")
	}
	request("/", "", cookie, 204)
	request("/_arcade/logout", "", cookie, 401)
	request("/", "", cookie, 401)
}
