package main

import "strings"

const maxPlayers = 6

// Room is one game room. Its state (players, host) belongs to a single
// goroutine, run. Everyone else talks to the room by sending it events, so
// the state never needs a lock: only one goroutine ever touches it.
type Room struct {
	code   string
	lobby  *Lobby
	events chan any      // joinEvent | leaveEvent
	done   chan struct{} // closed when run returns

	// Owned by run; don't touch from other goroutines.
	players []*member // in join order, so the next host is players[0]
	hostID  string
}

type member struct {
	id     string
	name   string
	client *Client
}

type joinEvent struct {
	client *Client
	name   string
	reply  chan error // receives nil on success
}

type leaveEvent struct {
	client *Client
}

func newRoom(code string, lobby *Lobby) *Room {
	return &Room{
		code:   code,
		lobby:  lobby,
		events: make(chan any),
		done:   make(chan struct{}),
	}
}

// send delivers an event to the room. It reports false if the room has
// already closed, instead of blocking forever.
func (r *Room) send(ev any) bool {
	select {
	case r.events <- ev:
		return true
	case <-r.done:
		return false
	}
}

// run handles the room's events one at a time until the last player leaves.
func (r *Room) run() {
	defer close(r.done)

	for ev := range r.events {
		switch ev := ev.(type) {
		case joinEvent:
			r.join(ev)
		case leaveEvent:
			r.leave(ev.client)
			if len(r.players) == 0 {
				r.lobby.remove(r.code)
				return
			}
		}
	}
}

func (r *Room) join(ev joinEvent) {
	if len(r.players) >= maxPlayers {
		ev.reply <- errRoomFull
		return
	}
	for _, p := range r.players {
		if strings.EqualFold(p.name, ev.name) {
			ev.reply <- errNameTaken
			return
		}
	}

	r.players = append(r.players, &member{id: ev.client.id, name: ev.name, client: ev.client})
	if r.hostID == "" {
		r.hostID = ev.client.id
	}
	ev.client.sendJSON(joinedMsg{Type: "joined", Code: r.code, You: ev.client.id})
	ev.reply <- nil
	r.broadcastLobby()
}

func (r *Room) leave(c *Client) {
	for i, p := range r.players {
		if p.client == c {
			r.players = append(r.players[:i], r.players[i+1:]...)
			break
		}
	}
	if len(r.players) == 0 {
		return
	}
	if r.hostID == c.id {
		r.hostID = r.players[0].id // hand the room to whoever joined next
	}
	r.broadcastLobby()
}

func (r *Room) broadcastLobby() {
	msg := lobbyMsg{Type: "lobby", HostID: r.hostID, Players: make([]playerInfo, len(r.players))}
	for i, p := range r.players {
		msg.Players[i] = playerInfo{ID: p.id, Name: p.name}
	}
	for _, p := range r.players {
		p.client.sendJSON(msg)
	}
}
