// Squarez for the desktop: one small program that carries the game's page, shows
// it in its own window, and lets two computers on the same network play.
package main

import (
	"bytes"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/signal"
	"os/user"
	"strings"
	"time"

	"squarez"
)

const (
	homePort = 47911 // this computer only
	lanPort  = 47900 // open to the network while hosting
)

func main() {
	noWindow := flag.Bool("no-window", false, "print the address instead of opening a window")
	home := flag.Int("home-port", homePort, "port for this computer's own window")
	lan := flag.Int("lan-port", lanPort, "port for games on the network")
	flag.Parse()

	if !*noWindow && askRunningCopy(*home) {
		return
	}
	ln, err := listen("127.0.0.1", *home)
	if err != nil {
		showError("Squarez couldn't start: " + err.Error())
		os.Exit(1)
	}
	url := "http://" + ln.Addr().String() + "/"
	a := &app{files: squarez.Files, lanPort: *lan}
	profile := fmt.Sprintf("window-%d", ln.Addr().(*net.TCPAddr).Port)
	a.openPage = func() { openWindow(url, profile) }
	go newServer(a.handler(true)).Serve(ln)

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt)
	if *noWindow {
		fmt.Println(url)
		<-quit
	} else {
		windowed, exited := openWindow(url, profile)
		a.waitForWindows(windowed, exited, quit)
	}
	a.stopHosting()
	time.Sleep(300 * time.Millisecond) // lets a guest hear that the game has closed
}

// askRunningCopy has a copy that's already running open another window.
func askRunningCopy(port int) bool {
	client := http.Client{Timeout: time.Second}
	res, err := client.Post(fmt.Sprintf("http://127.0.0.1:%d/api/window", port), "application/json", strings.NewReader(`{"user":"`+userID()+`"}`))
	if err != nil {
		return false
	}
	defer res.Body.Close()
	body := make([]byte, 32)
	n, _ := res.Body.Read(body)
	return res.StatusCode == http.StatusOK && bytes.Contains(body[:n], []byte(appName))
}

// userID tells apart people signed in to the same computer. Neither kind of ID,
// on Windows or elsewhere, has characters that need escaping in JSON.
func userID() string {
	u, err := user.Current()
	if err != nil {
		return ""
	}
	return u.Uid
}

// waitForWindows returns when the player has closed the game. With a window of
// our own, that's when its browser process ends. In an ordinary browser tab, or if
// that process handed over to another one, it's when no page has been open for a
// while. A window that has gone to another computer's game may be back much later.
func (a *app) waitForWindows(windowed bool, exited <-chan struct{}, quit <-chan os.Signal) {
	grace := 2 * time.Minute
	started := time.Now()
	if windowed {
		select {
		case <-quit:
			return
		case <-exited:
			if time.Since(started) > 5*time.Second {
				grace = 3 * time.Second
			}
		}
	}
	idle := time.Now()
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	for {
		select {
		case <-quit:
			return
		case <-tick.C:
			limit := grace
			if a.away.Load() {
				limit = 12 * time.Hour
			}
			if a.windows.Load() > 0 {
				idle = time.Now()
			} else if time.Since(idle) > limit {
				return
			}
		}
	}
}
