package main

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"strings"
	"sync"
	"time"
	"unicode"
)

const (
	minSide = 3
	maxSide = 12
	maxName = 14

	// How long a player can be gone before someone else may take the seat, or, for
	// the host, before the room closes.
	quietFor    = 12 * time.Second // three missed pings: the connection is dead
	seatHeldFor = 20 * time.Second
	hostGoneFor = 60 * time.Second

	maxPages = 8 // open at once in one seat; more is a page gone wrong
)

var (
	errSize    = errors.New("that grid size isn't allowed")
	errSeat    = errors.New("you're not in this game")
	errFull    = errors.New("this game already has two players")
	errMove    = errors.New("that move isn't allowed")
	errRunning = errors.New("the game isn't over yet")
	errClosed  = errors.New("this game has closed")
	errPages   = errors.New("this game is open in too many windows")
)

// setup is what the host picks before a game.
type setup struct {
	Cols  int `json:"cols"`
	Rows  int `json:"rows"`
	First int `json:"first"`
}

func (s setup) valid() bool {
	return s.Cols >= minSide && s.Cols <= maxSide && s.Rows >= minSide && s.Rows <= maxSide &&
		(s.First == 1 || s.First == 2)
}

// state is everything a page needs to draw the game. Moves are the squares
// clicked, in order; each page works out the colours with the rules in game.js.
type state struct {
	setup
	Room  string    `json:"room"`
	Round int       `json:"round"` // goes up with every new game
	Moves []int     `json:"moves"`
	Names [2]string `json:"names"`
	Here  [2]bool   `json:"here"`
}

type seat struct {
	token string
	name  string
	conns int
	heard time.Time // the last sign of life from the player's page
	since time.Time // when the last connection dropped
}

func (s *seat) taken() bool {
	return s.token != "" && (s.conns > 0 || time.Since(s.since) < seatHeldFor)
}

// room is one LAN game: the host in seat 1 (blue) and a guest in seat 2 (orange).
//
// The full rules aren't needed here. A clicked square never becomes empty again,
// so a move is legal when it's your turn and nobody has clicked that square.
type room struct {
	mu     sync.Mutex
	id     string
	setup  setup
	round  int
	moves  []int
	seats  [2]seat
	subs   map[chan state]bool
	closed chan struct{}
}

func newToken() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func cleanName(name, fallback string) string {
	name = strings.Map(func(r rune) rune {
		if !unicode.IsPrint(r) {
			return -1
		}
		return r
	}, name)
	if r := []rune(name); len(r) > maxName {
		name = string(r[:maxName])
	}
	if name = strings.TrimSpace(name); name == "" {
		return fallback
	}
	return name
}

func newRoom(host string, s setup) (*room, error) {
	if !s.valid() {
		return nil, errSize
	}
	r := &room{id: newToken()[:8], setup: s, round: 1, moves: []int{}, subs: map[chan state]bool{}, closed: make(chan struct{})}
	r.seats[0] = seat{token: newToken(), name: cleanName(host, "Blue"), since: time.Now()}
	return r, nil
}

func (r *room) isClosed() bool {
	select {
	case <-r.closed:
		return true
	default:
		return false
	}
}

func (r *room) close() {
	r.mu.Lock()
	defer r.mu.Unlock()
	if !r.isClosed() {
		close(r.closed)
	}
}

// The functions below that end in Locked need r.mu held.

func (r *room) stateLocked() state {
	return state{
		setup: r.setup, Room: r.id, Round: r.round, Moves: append([]int{}, r.moves...),
		Names: [2]string{r.seats[0].name, r.seats[1].name},
		Here:  [2]bool{r.seats[0].conns > 0, r.seats[1].conns > 0},
	}
}

// tellLocked sends the latest state to every page. A slow page only ever misses
// states that have already been replaced by a newer one.
func (r *room) tellLocked() {
	s := r.stateLocked()
	for ch := range r.subs {
		select {
		case <-ch:
		default:
		}
		ch <- s
	}
}

func (r *room) seatLocked(token string) int {
	for i := range r.seats {
		if token != "" && r.seats[i].token == token {
			return i + 1
		}
	}
	return 0
}

func (r *room) newGameLocked(s setup) {
	r.setup, r.moves = s, []int{}
	r.round++
}

func (r *room) snapshot() state {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.stateLocked()
}

func (r *room) open() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return !r.isClosed() && !r.seats[1].taken()
}

func (r *room) seatOf(token string) int {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.seatLocked(token)
}

func (r *room) join(name string) (string, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.isClosed() {
		return "", errClosed
	}
	if r.seats[1].taken() {
		return "", errFull
	}
	if len(r.moves) > 0 {
		r.newGameLocked(r.setup) // a new opponent gets a new game
	}
	name = cleanName(name, "Orange")
	if strings.EqualFold(name, r.seats[0].name) {
		name = cleanName(string([]rune(name)[:min(len([]rune(name)), maxName-2)])+" 2", "Orange")
	}
	r.seats[1] = seat{token: newToken(), name: name, since: time.Now()}
	r.tellLocked()
	return r.seats[1].token, nil
}

func (r *room) leave(token string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.seatLocked(token) != 2 {
		return errSeat
	}
	r.seats[1].token = ""
	r.seats[1].conns = 0
	r.tellLocked()
	return nil
}

// play makes a move. number is how many moves the player had seen, so a repeated
// or late click can't count as a different move.
func (r *room) play(token string, index, number int) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	who := r.seatLocked(token)
	if who == 0 {
		return errSeat
	}
	turn := r.setup.First
	if len(r.moves)%2 == 1 {
		turn = 3 - turn
	}
	if r.isClosed() || r.seats[1].token == "" || who != turn || number != len(r.moves) || index < 0 || index >= r.setup.Cols*r.setup.Rows {
		return errMove
	}
	for _, m := range r.moves {
		if m == index {
			return errMove
		}
	}
	r.moves = append(r.moves, index)
	r.tellLocked()
	return nil
}

// again starts a rematch on the same grid, with the other player going first.
func (r *room) again(token string, round int) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.seatLocked(token) == 0 {
		return errSeat
	}
	if round != r.round {
		return nil // both players pressed it; the first press counts
	}
	if len(r.moves) < r.setup.Cols*r.setup.Rows {
		return errRunning
	}
	s := r.setup
	s.First = 3 - s.First
	r.newGameLocked(s)
	r.tellLocked()
	return nil
}

// restart lets the host start over with new settings.
func (r *room) restart(token string, s setup) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.seatLocked(token) != 1 {
		return errSeat
	}
	if !s.valid() {
		return errSize
	}
	r.newGameLocked(s)
	r.tellLocked()
	return nil
}

// subscribe connects a page to its seat. The returned function disconnects it.
func (r *room) subscribe(token string) (<-chan state, func(), error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	n := r.seatLocked(token)
	if n == 0 {
		return nil, nil, errSeat
	}
	s := &r.seats[n-1]
	if s.conns >= maxPages {
		return nil, nil, errPages
	}
	ch := make(chan state, 1)
	r.subs[ch] = true
	s.heard = time.Now()
	if s.conns++; s.conns == 1 {
		r.tellLocked() // they're back
	} else {
		ch <- r.stateLocked()
	}
	return ch, func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		delete(r.subs, ch)
		// The seat may have gone to someone else in the meantime.
		if s := &r.seats[n-1]; s.token == token {
			s.since = time.Now()
			if s.conns--; s.conns == 0 {
				r.tellLocked()
			}
		}
	}, nil
}

// here records that a player's page answered a ping.
func (r *room) here(token string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	n := r.seatLocked(token)
	if n == 0 {
		return errSeat
	}
	r.seats[n-1].heard = time.Now()
	return nil
}

// silent reports whether a player's page has stopped answering, or lost its seat.
func (r *room) silent(token string) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	n := r.seatLocked(token)
	return n == 0 || time.Since(r.seats[n-1].heard) > quietFor
}

// deserted reports whether a seat's player has no page open.
func (r *room) deserted(n int) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.seats[n-1].conns == 0
}

// hostGone reports whether the host's page has been away too long.
func (r *room) hostGone() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.seats[0].conns == 0 && time.Since(r.seats[0].since) > hostGoneFor
}
