package main

import (
	"bufio"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"squarez"
)

var small = setup{Cols: 3, Rows: 3, First: 1}

// table returns a room with both players sitting down.
func table(t *testing.T, s setup) (r *room, host, guest string) {
	t.Helper()
	r, err := newRoom("Ann", s)
	if err != nil {
		t.Fatal(err)
	}
	guest, err = r.join("Bob")
	if err != nil {
		t.Fatal(err)
	}
	return r, r.seats[0].token, guest
}

func TestPlayersTakeTurns(t *testing.T) {
	r, host, guest := table(t, small)
	steps := []struct {
		token         string
		index, number int
		ok            bool
	}{
		{guest, 0, 0, false}, // not their turn
		{host, 9, 0, false},  // off the board
		{host, -1, 0, false},
		{host, 4, 0, true},
		{host, 5, 1, false},  // moving twice
		{guest, 4, 1, false}, // already taken
		{guest, 5, 0, false}, // answering an out-of-date board
		{"", 5, 1, false},
		{"stranger", 5, 1, false},
		{guest, 5, 1, true},
	}
	for i, s := range steps {
		if err := r.play(s.token, s.index, s.number); (err == nil) != s.ok {
			t.Errorf("step %d: got %v", i, err)
		}
	}
}

func TestNoMovesBeforeAGuestArrives(t *testing.T) {
	r, _ := newRoom("Ann", small)
	if r.play(r.seats[0].token, 0, 0) == nil {
		t.Error("the host played alone")
	}
}

func TestRematchSwapsWhoStartsOnce(t *testing.T) {
	r, host, guest := table(t, small)
	if r.again(host, 1) == nil {
		t.Error("rematch before the game was over")
	}
	for i := range 9 {
		if err := r.play([]string{host, guest}[i%2], i, i); err != nil {
			t.Fatal(err)
		}
	}
	if err := r.again(host, 1); err != nil {
		t.Fatal(err)
	}
	r.again(guest, 1) // both pressed the button
	if s := r.snapshot(); s.First != 2 || s.Round != 2 || len(s.Moves) != 0 {
		t.Errorf("got %+v", s)
	}
}

func TestSeats(t *testing.T) {
	r, host, guest := table(t, small)
	if _, err := r.join("Cat"); err != errFull {
		t.Errorf("third player: got %v", err)
	}
	r.play(host, 0, 0)
	r.seats[1].since = time.Now().Add(-seatHeldFor)
	cat, err := r.join("Ann")
	if err != nil {
		t.Fatalf("a deserted seat should be free: %v", err)
	}
	if r.seatOf(guest) != 0 || r.seatOf(cat) != 2 {
		t.Error("the old guest still has the seat")
	}
	if s := r.snapshot(); len(s.Moves) != 0 || s.Names[1] != "Ann 2" {
		t.Errorf("a new opponent should get a new game and their own name: %+v", s)
	}
	if r.restart(cat, small) == nil || r.leave(host) == nil {
		t.Error("a guest acted as the host, or the host as a guest")
	}
}

func TestCleanName(t *testing.T) {
	for in, want := range map[string]string{
		"": "Blue", "  \n ": "Blue", " Zoë ": "Zoë", "abcdefghijklmnopq": "abcdefghijklmn", "a\x00b\u202e": "ab",
	} {
		if got := cleanName(in, "Blue"); got != want {
			t.Errorf("%q: got %q, want %q", in, got, want)
		}
	}
}

func TestHostAndGuestOverHTTP(t *testing.T) {
	a := &app{files: squarez.Files, openPage: func() {}}
	home := httptest.NewServer(a.handler(true))
	defer home.Close()
	defer a.stopHosting()

	call := func(url, body string, header ...string) (int, map[string]any) {
		t.Helper()
		req, _ := http.NewRequest("POST", url, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		for i := 0; i+1 < len(header); i += 2 {
			if req.Header.Set(header[i], header[i+1]); header[i] == "Host" {
				req.Host = header[i+1]
			}
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		out := map[string]any{}
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}

	const hosting = `{"name":"Ann","cols":3,"rows":3,"first":2}`
	for name, header := range map[string][]string{
		"another site": {"Origin", "http://evil.example"},
		"a form":       {"Content-Type", "text/plain"},
		"DNS trick":    {"Host", "evil.example"},
	} {
		if code, _ := call(home.URL+"/api/host", hosting, header...); code < 400 {
			t.Errorf("%s was allowed to host", name)
		}
	}
	if code, _ := call(home.URL+"/api/host", `{"cols":99,"rows":3,"first":1}`); code < 400 {
		t.Error("allowed a 99-wide grid")
	}
	code, out := call(home.URL+"/api/host", hosting)
	if code != 200 {
		t.Fatalf("host: %d %v", code, out)
	}

	// The same handler the network sees.
	lan := httptest.NewServer(a.handler(false))
	defer lan.Close()
	for _, path := range []string{"/api/host", "/api/stop", "/api/restart", "/api/window"} {
		if code, _ := call(lan.URL+path, hosting); code != 405 && code != 404 {
			t.Errorf("the network can reach %s: %d", path, code)
		}
	}
	_, out = call(lan.URL+"/api/join", `{"name":"Bob"}`)
	guest, _ := out["token"].(string)

	res, err := http.Get(lan.URL + "/api/events?token=" + guest)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	lines := bufio.NewScanner(res.Body)
	next := func(event string) state {
		t.Helper()
		for lines.Scan() {
			if lines.Text() == "event: "+event {
				lines.Scan()
				var s state
				json.Unmarshal([]byte(strings.TrimPrefix(lines.Text(), "data: ")), &s)
				return s
			}
		}
		t.Fatalf("the stream ended before %q", event)
		return state{}
	}
	if s := next("state"); s.Names != [2]string{"Ann", "Bob"} || !s.Here[1] {
		t.Errorf("got %+v", s)
	}
	if code, out := call(lan.URL+"/api/play", `{"token":"`+guest+`","index":4,"number":0}`); code != 200 {
		t.Fatalf("play: %v", out)
	}
	if s := next("state"); len(s.Moves) != 1 || s.Moves[0] != 4 {
		t.Errorf("got %+v", s)
	}
	a.stopHosting()
	next("closed")

	for url, want := range map[string]string{home.URL: `data-app="home"`, lan.URL: `data-app="guest"`} {
		res, _ := http.Get(url)
		page, _ := io.ReadAll(res.Body)
		if !strings.Contains(string(page), want) {
			t.Errorf("the page lacks %s", want)
		}
	}
}

func TestSearchFindsAGame(t *testing.T) {
	const port = 47987
	stop := answerSearches(port, func() game { return game{App: appName, Name: "Ann", Port: 5000, Cols: 8, Rows: 8, Open: true} })
	defer stop()
	for _, g := range searchGames(port, 300*time.Millisecond) {
		if g.Name == "Ann" && g.Address == "127.0.0.1:5000" && g.Open {
			return
		}
	}
	t.Error("didn't find the game")
}

func TestCheckGame(t *testing.T) {
	a := &app{files: squarez.Files}
	r, _ := newRoom("Ann", small)
	a.room = r
	lan := httptest.NewServer(a.handler(false))
	defer lan.Close()
	other := httptest.NewServer(http.NotFoundHandler())
	defer other.Close()
	if err := checkGame(strings.TrimPrefix(lan.URL, "http://")); err != nil {
		t.Error(err)
	}
	for _, bad := range []string{"", "example.com:80", "999.1.1.1:80", "127.0.0.1:99999", "127.0.0.1:1", strings.TrimPrefix(other.URL, "http://")} {
		if checkGame(bad) == nil {
			t.Errorf("accepted %q", bad)
		}
	}
}

func TestHostGetsTheirSeatBack(t *testing.T) {
	a := &app{files: squarez.Files}
	r, _ := newRoom("Ann", small)
	a.room = r
	ask := func(home bool) string {
		w := httptest.NewRecorder()
		req := httptest.NewRequest("GET", "http://127.0.0.1/api/room", nil)
		a.handler(home).ServeHTTP(w, req)
		var out struct{ Token string }
		json.Unmarshal(w.Body.Bytes(), &out)
		return out.Token
	}
	if ask(true) != r.seats[0].token {
		t.Error("the host's new window didn't get the seat")
	}
	if ask(false) != "" {
		t.Error("the network was given the host's seat")
	}
	_, done, _ := r.subscribe(r.seats[0].token)
	defer done()
	if ask(true) != "" {
		t.Error("a second window took the seat from the first")
	}
}

func TestPagesPerSeatAreLimited(t *testing.T) {
	r, host, _ := table(t, small)
	for range maxPages {
		if _, _, err := r.subscribe(host); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := r.subscribe(host); err != errPages {
		t.Errorf("got %v", err)
	}
}
