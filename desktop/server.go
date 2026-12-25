package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const pingEvery = 4 * time.Second

// app serves the game twice: to this computer's own window on the loopback
// address, always, and to the local network only while a game is being hosted.
type app struct {
	files     fs.FS
	lanPort   int // preferred port, for both the page and the search for games
	windows   atomic.Int32
	away      atomic.Bool // our window has gone to another computer's game
	openPage  func()
	hosting   sync.Mutex // held while a game is being opened or closed
	mu        sync.Mutex // guards the fields below
	room      *room
	stopLAN   func()
	addresses []string
}

func (a *app) current() *room {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.room == nil || a.room.isClosed() {
		return nil
	}
	return a.room
}

// host opens a room to the network, closing any earlier one.
func (a *app) host(name string, s setup) (string, error) {
	r, err := newRoom(name, s)
	if err != nil {
		return "", err
	}
	a.hosting.Lock()
	defer a.hosting.Unlock()
	if old := a.current(); old != nil {
		a.closeRoom(old)
	}
	ln, err := listen("0.0.0.0", a.lanPort)
	if err != nil {
		return "", fmt.Errorf("couldn't open a game on the network: %w", err)
	}
	port := ln.Addr().(*net.TCPAddr).Port
	srv := newServer(a.handler(false))
	go srv.Serve(ln)
	stopAnswering := answerSearches(a.lanPort, func() game {
		st := r.snapshot()
		return game{App: appName, Name: st.Names[0], Port: port, Cols: st.Cols, Rows: st.Rows, Open: r.open()}
	})

	a.mu.Lock()
	a.room = r
	a.addresses = lanAddresses(port)
	a.stopLAN = func() {
		stopAnswering()
		// Give guests' pages a moment to hear that the game has closed.
		time.AfterFunc(time.Second, func() { srv.Close() })
		ln.Close()
	}
	a.mu.Unlock()

	go func() {
		tick := time.NewTicker(5 * time.Second)
		defer tick.Stop()
		for {
			select {
			case <-r.closed:
				return
			case <-tick.C:
				if r.hostGone() {
					a.stopRoom(r)
				}
			}
		}
	}()
	return r.seats[0].token, nil
}

func (a *app) stopHosting() {
	if r := a.current(); r != nil {
		a.stopRoom(r)
	}
}

func (a *app) stopRoom(r *room) {
	a.hosting.Lock()
	defer a.hosting.Unlock()
	a.closeRoom(r)
}

func (a *app) closeRoom(r *room) {
	r.close()
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.room == r {
		a.stopLAN()
		a.room, a.stopLAN, a.addresses = nil, nil, nil
	}
}

func newServer(h http.Handler) *http.Server {
	return &http.Server{Handler: h, ReadTimeout: 10 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16 << 10, ErrorLog: log.New(discard{}, "", 0)}
}

type discard struct{}

func (discard) Write(p []byte) (int, error) { return len(p), nil }

// handler serves the page and the calls it makes. home is true for this
// computer's own window, which alone may host, search and close games.
func (a *app) handler(home bool) http.Handler {
	mux := http.NewServeMux()
	mode := "guest"
	if home {
		mode = "home"
	}
	page, err := fs.ReadFile(a.files, "index.html")
	if err != nil {
		panic(err)
	}
	html := strings.Replace(string(page), `<html lang="en">`, `<html lang="en" data-app="`+mode+`">`, 1)
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprint(w, html)
	})
	mux.Handle("GET /", http.FileServerFS(a.files))

	mux.HandleFunc("GET /api/room", func(w http.ResponseWriter, req *http.Request) {
		r := a.current()
		if r == nil {
			fail(w, http.StatusNotFound, errClosed)
			return
		}
		st := r.snapshot()
		token := req.URL.Query().Get("token")
		if home && token == "" && r.deserted(1) {
			token = r.seats[0].token // the host closed their window and came back
		}
		seat := r.seatOf(token)
		if seat == 0 {
			token = ""
		}
		reply(w, map[string]any{
			"app": appName, "room": st.Room, "host": st.Names[0], "cols": st.Cols, "rows": st.Rows, "open": r.open(),
			"seat": seat, "token": token, "deserted": seat != 0 && r.deserted(seat),
		})
	})
	mux.HandleFunc("GET /api/events", a.events)

	type call struct {
		setup
		Token  string `json:"token"`
		Name   string `json:"name"`
		Index  int    `json:"index"`
		Number int    `json:"number"`
		Round  int    `json:"round"`
		To     string `json:"to"`
		User   string `json:"user"`
	}
	post := func(path string, do func(*room, call) (any, error)) {
		mux.HandleFunc("POST "+path, func(w http.ResponseWriter, req *http.Request) {
			var c call
			if err := json.NewDecoder(http.MaxBytesReader(w, req.Body, 4<<10)).Decode(&c); err != nil {
				fail(w, http.StatusBadRequest, errors.New("that request didn't make sense"))
				return
			}
			out, err := do(a.current(), c)
			if err != nil {
				fail(w, http.StatusConflict, err)
				return
			}
			reply(w, out)
		})
	}
	inRoom := func(path string, do func(*room, call) (any, error)) {
		post(path, func(r *room, c call) (any, error) {
			if r == nil {
				return nil, errClosed
			}
			return do(r, c)
		})
	}
	inRoom("/api/join", func(r *room, c call) (any, error) {
		token, err := r.join(c.Name)
		return map[string]string{"token": token}, err
	})
	inRoom("/api/here", func(r *room, c call) (any, error) { return nil, r.here(c.Token) })
	inRoom("/api/play", func(r *room, c call) (any, error) { return nil, r.play(c.Token, c.Index, c.Number) })
	inRoom("/api/again", func(r *room, c call) (any, error) { return nil, r.again(c.Token, c.Round) })
	inRoom("/api/leave", func(r *room, c call) (any, error) { return nil, r.leave(c.Token) })

	if home {
		inRoom("/api/restart", func(r *room, c call) (any, error) { return nil, r.restart(c.Token, c.setup) })
		post("/api/host", func(_ *room, c call) (any, error) {
			token, err := a.host(c.Name, c.setup)
			return map[string]string{"token": token}, err
		})
		inRoom("/api/stop", func(r *room, c call) (any, error) {
			if r.seatOf(c.Token) != 1 {
				return nil, errSeat
			}
			a.stopRoom(r)
			return nil, nil
		})
		// Called just before the window goes to a host's page, since a page that
		// fails to open would leave the player with no way back.
		post("/api/check", func(_ *room, c call) (any, error) {
			if err := checkGame(c.To); err != nil {
				return nil, err
			}
			a.away.Store(true)
			return nil, nil
		})
		post("/api/window", func(_ *room, c call) (any, error) {
			if c.User != userID() {
				return nil, errors.New("this copy belongs to someone else signed in to this computer")
			}
			go a.openPage()
			return appName, nil
		})
		mux.HandleFunc("GET /api/addresses", func(w http.ResponseWriter, _ *http.Request) {
			a.mu.Lock()
			defer a.mu.Unlock()
			reply(w, a.addresses)
		})
		mux.HandleFunc("GET /api/search", func(w http.ResponseWriter, _ *http.Request) {
			reply(w, searchGames(a.lanPort, 700*time.Millisecond))
		})
		// An open connection from each window, so the program knows when to quit.
		mux.HandleFunc("GET /api/alive", func(w http.ResponseWriter, req *http.Request) {
			a.windows.Add(1)
			a.away.Store(false)
			defer a.windows.Add(-1)
			stream(w, req, nil, nil, func() bool { return false })
		})
	}
	return guard(home, mux)
}

// guard turns away requests made by other websites open in the player's browser.
func guard(home bool, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		host, _, err := net.SplitHostPort(req.Host)
		if err != nil {
			host = req.Host
		}
		ip := net.ParseIP(host)
		// Our links always use a number, so a name here means DNS rebinding.
		if ip == nil || (home && !ip.IsLoopback()) {
			http.Error(w, "Open Squarez by its address, such as http://192.168.1.5:47900", http.StatusForbidden)
			return
		}
		// Other sites can't send JSON here without permission, which we never give.
		if req.Method == http.MethodPost && req.Header.Get("Content-Type") != "application/json" {
			http.Error(w, "Expected JSON", http.StatusUnsupportedMediaType)
			return
		}
		site := req.Header.Get("Sec-Fetch-Site")
		if strings.HasPrefix(req.URL.Path, "/api/") && (site == "cross-site" || site == "same-site") {
			http.Error(w, "Wrong site", http.StatusForbidden)
			return
		}
		if o := req.Header.Get("Origin"); o != "" && o != "http://"+req.Host {
			http.Error(w, "Wrong origin", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		next.ServeHTTP(w, req)
	})
}

func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, code int, err error) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
}

func (a *app) events(w http.ResponseWriter, req *http.Request) {
	r := a.current()
	if r == nil {
		fail(w, http.StatusNotFound, errClosed)
		return
	}
	token := req.URL.Query().Get("token")
	states, done, err := r.subscribe(token)
	if err != nil {
		fail(w, http.StatusNotFound, err)
		return
	}
	defer done()
	stream(w, req, states, r.closed, func() bool { return r.silent(token) })
}

// stream sends server-sent events: each state as it changes, "closed" at the end,
// and a regular ping, which the page answers, so that both sides notice a dead
// connection.
func stream(w http.ResponseWriter, req *http.Request, states <-chan state, closed <-chan struct{}, silent func() bool) {
	w.Header().Set("Content-Type", "text/event-stream")
	rc := http.NewResponseController(w)
	rc.SetReadDeadline(time.Time{}) // the usual limit is for short requests
	send := func(event string, v any) bool {
		data, _ := json.Marshal(v)
		rc.SetWriteDeadline(time.Now().Add(2 * pingEvery))
		if _, err := fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event, data); err != nil {
			return false
		}
		return rc.Flush() == nil
	}
	ping := time.NewTicker(pingEvery)
	defer ping.Stop()
	if !send("ping", nil) {
		return
	}
	for {
		ok := true
		select {
		case <-req.Context().Done():
			return
		case <-closed:
			send("closed", nil)
			return
		case s := <-states:
			ok = send("state", s)
		case <-ping.C:
			ok = !silent() && send("ping", nil)
		}
		if !ok {
			return
		}
	}
}
