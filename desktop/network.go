package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"sort"
	"strings"
	"time"
)

const (
	appName = "squarez"
	query   = "squarez? 1"
)

// game is a host's answer to a search.
type game struct {
	App     string `json:"app"`
	Name    string `json:"name"`
	Port    int    `json:"port"`
	Cols    int    `json:"cols"`
	Rows    int    `json:"rows"`
	Open    bool   `json:"open"`
	Address string `json:"address"` // filled in by the searcher
}

// listen takes the preferred port, or any free one if something else has it.
func listen(host string, port int) (net.Listener, error) {
	if ln, err := net.Listen("tcp4", fmt.Sprintf("%s:%d", host, port)); err == nil {
		return ln, nil
	}
	return net.Listen("tcp4", host+":0")
}

// eachNetwork calls f for every IPv4 network this computer is on.
func eachNetwork(f func(iface net.Interface, ip net.IP, mask net.IPMask)) {
	ifaces, _ := net.Interfaces()
	for _, i := range ifaces {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil {
				f(i, n.IP.To4(), n.Mask)
			}
		}
	}
}

// lanAddresses lists the links another device could use, the likeliest first.
func lanAddresses(port int) []string {
	var main net.IP
	// Connecting a UDP socket sends nothing. It only picks the usual way out.
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil {
		main = c.LocalAddr().(*net.UDPAddr).IP
		c.Close()
	}
	type entry struct {
		url  string
		rank int
	}
	var list []entry
	eachNetwork(func(i net.Interface, ip net.IP, _ net.IPMask) {
		rank := 1
		name := strings.ToLower(i.Name)
		for _, virtual := range []string{"vethernet", "virtual", "vmware", "docker", "wsl"} {
			if strings.Contains(name, virtual) {
				rank = 2
			}
		}
		if ip.Equal(main) {
			rank = 0
		}
		if ip.IsLinkLocalUnicast() { // two computers joined by a cable, or no network
			rank = 3
		}
		list = append(list, entry{fmt.Sprintf("http://%s:%d", ip, port), rank})
	})
	sort.SliceStable(list, func(a, b int) bool { return list[a].rank < list[b].rank })
	urls := []string{}
	for _, e := range list {
		urls = append(urls, e.url)
	}
	return urls
}

// answerSearches replies to other copies of Squarez looking for games. If the
// port is taken, players can still join by typing the address.
func answerSearches(port int, current func() game) (stop func()) {
	conn, err := net.ListenUDP("udp4", &net.UDPAddr{Port: port})
	if err != nil {
		return func() {}
	}
	go func() {
		buf := make([]byte, 2048)
		for {
			n, from, err := conn.ReadFromUDP(buf)
			if ne, ok := err.(net.Error); err != nil && (!ok || !ne.Timeout()) {
				if strings.Contains(err.Error(), "closed") {
					return
				}
				time.Sleep(50 * time.Millisecond) // Windows reports other peers' errors here
				continue
			}
			if string(buf[:n]) == query {
				answer, _ := json.Marshal(current())
				conn.WriteToUDP(answer, from)
			}
		}
	}()
	return func() { conn.Close() }
}

// checkGame makes sure there's a Squarez game at an address like 192.168.1.5:47900.
func checkGame(address string) error {
	at, err := netip.ParseAddrPort(address)
	if err != nil || !at.Addr().Is4() || at.Port() == 0 {
		return errors.New("that address isn't right. It should look like 192.168.1.5:47900")
	}
	client := http.Client{
		Timeout:       3 * time.Second,
		Transport:     &http.Transport{DisableKeepAlives: true}, // and no proxy
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	res, err := client.Get("http://" + at.String() + "/api/room")
	if err != nil {
		return errors.New("can't reach a game at that address. Check that it's still open, and that Squarez is allowed through Windows Firewall on the host's computer")
	}
	defer res.Body.Close()
	var found game
	if json.NewDecoder(io.LimitReader(res.Body, 4<<10)).Decode(&found) != nil || found.App != appName {
		return errors.New("there's no game open at that address")
	}
	return nil
}

// searchGames asks every network this computer is on who is hosting.
func searchGames(port int, wait time.Duration) []game {
	games := []game{}
	conn, err := net.ListenUDP("udp4", nil)
	if err != nil {
		return games
	}
	defer conn.Close()
	ask := func(ip net.IP) { conn.WriteToUDP([]byte(query), &net.UDPAddr{IP: ip, Port: port}) }
	ask(net.IPv4bcast)
	ask(net.IPv4(127, 0, 0, 1)) // a game hosted from another window here
	own := map[string]bool{}
	eachNetwork(func(_ net.Interface, ip net.IP, mask net.IPMask) {
		own[ip.String()] = true
		if len(mask) != net.IPv4len {
			return
		}
		all := make(net.IP, net.IPv4len)
		for i := range all {
			all[i] = ip[i] | ^mask[i]
		}
		ask(all)
	})

	seen := map[string]bool{}
	conn.SetReadDeadline(time.Now().Add(wait))
	buf := make([]byte, 1024)
	for {
		n, from, err := conn.ReadFromUDP(buf)
		if ne, ok := err.(net.Error); ok && ne.Timeout() {
			break
		}
		var g game
		if err != nil || json.Unmarshal(buf[:n], &g) != nil || g.App != appName || g.Port < 1 || g.Port > 65535 {
			continue
		}
		ip := from.IP.String()
		if own[ip] {
			ip = "127.0.0.1"
		}
		g.Address = fmt.Sprintf("%s:%d", ip, g.Port)
		g.Name = cleanName(g.Name, "Someone")
		if !seen[g.Address] && len(games) < 20 {
			seen[g.Address] = true
			games = append(games, g)
		}
	}
	sort.Slice(games, func(a, b int) bool { return games[a].Name < games[b].Name })
	return games
}
