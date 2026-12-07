package main

import (
	"math/rand/v2"
	"sync"
	"time"
)

// No 0/O or 1/I/L, so codes are easy to read out loud.
const codeChars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

// Lobby is the directory of open rooms, keyed by code. Many client goroutines
// use it at once, so a mutex guards the map. (Contrast with Room, which
// avoids locks by giving its state to one goroutine.)
type Lobby struct {
	mu    sync.Mutex
	rooms map[string]*Room

	// Settings shared by every room. Set once at startup, then only read,
	// so they need no lock.
	words     *Words
	countdown time.Duration
}

func newLobby(words *Words, countdown time.Duration) *Lobby {
	return &Lobby{rooms: make(map[string]*Room), words: words, countdown: countdown}
}

// newRoom creates a room with an unused code and starts its goroutine.
func (l *Lobby) newRoom() *Room {
	l.mu.Lock()
	defer l.mu.Unlock()

	code := makeCode()
	for l.rooms[code] != nil {
		code = makeCode()
	}
	r := newRoom(code, l)
	l.rooms[code] = r
	go r.run()
	return r
}

func (l *Lobby) get(code string) *Room {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.rooms[code]
}

func (l *Lobby) remove(code string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.rooms, code)
}

func (l *Lobby) count() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.rooms)
}

func makeCode() string {
	b := make([]byte, 4)
	for i := range b {
		b[i] = codeChars[rand.IntN(len(codeChars))]
	}
	return string(b)
}
