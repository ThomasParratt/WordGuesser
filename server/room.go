package main

import (
	"cmp"
	"slices"
	"strings"
	"time"
)

const (
	maxPlayers = 6
	minPlayers = 2
)

// Phase is where a room is in its game.
type Phase string

const (
	PhaseLobby     Phase = "lobby"     // waiting for the host to start
	PhaseCountdown Phase = "countdown" // 3-2-1: answer chosen, guesses not yet accepted
	PhasePlaying   Phase = "playing"   // clock running
	PhaseFinished  Phase = "finished"  // everyone solved it or gave up; results shown until a rematch
)

// canStart reports whether a new game can begin: before the first game, or after one ends.
func (p Phase) canStart() bool { return p == PhaseLobby || p == PhaseFinished }

// Room is one game room. Its state (players, host, game) belongs to a single
// goroutine, run. Everyone else talks to the room by sending it events, so
// the state never needs a lock: only one goroutine ever touches it.
type Room struct {
	code   string
	lobby  *Lobby
	events chan any      // joinEvent | leaveEvent | startEvent | goEvent | guessEvent | giveUpEvent
	done   chan struct{} // closed when run returns

	// Owned by run; don't touch from other goroutines.
	players   []*member // in join order, so the next host is players[0]
	hostID    string
	phase     Phase
	answer    string    // never sent to browsers
	startedAt time.Time // when the clock started (the "go" message)
}

type member struct {
	id       string
	name     string
	client   *Client
	solvedIn time.Duration // 0 until they solve it
	gaveUp   bool
}

// done reports whether this player has finished the current game, either way.
func (m *member) done() bool { return m.solvedIn > 0 || m.gaveUp }

type joinEvent struct {
	client *Client
	name   string
	reply  chan error // receives nil on success
}

type leaveEvent struct{ client *Client }
type startEvent struct{ client *Client }
type goEvent struct{} // sent by the countdown timer
type guessEvent struct {
	client *Client
	word   string
}
type giveUpEvent struct{ client *Client }

func newRoom(code string, lobby *Lobby) *Room {
	return &Room{
		code:   code,
		lobby:  lobby,
		events: make(chan any),
		done:   make(chan struct{}),
		phase:  PhaseLobby,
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
		case startEvent:
			r.start(ev.client)
		case goEvent:
			r.goNow()
		case guessEvent:
			r.guess(ev)
		case giveUpEvent:
			r.giveUp(ev.client)
		}
	}
}

func (r *Room) find(c *Client) *member {
	for _, p := range r.players {
		if p.client == c {
			return p
		}
	}
	return nil
}

func (r *Room) join(ev joinEvent) {
	if !r.phase.canStart() {
		ev.reply <- errGameStarted
		return
	}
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

	// If everyone still here has finished, the game is over.
	if r.phase == PhasePlaying {
		r.finishOrUpdate()
	}
}

// start picks the answer and begins the countdown. The clock starts when the
// timer sends goEvent back to this room, so all state changes stay on run's
// goroutine.
func (r *Room) start(c *Client) {
	switch {
	case c.id != r.hostID:
		c.sendError(errNotHost)
		return
	case !r.phase.canStart():
		c.sendError(errGameStarted)
		return
	case len(r.players) < minPlayers:
		c.sendError(errTooFewPlayers)
		return
	}

	r.phase = PhaseCountdown
	r.answer = r.lobby.words.randomAnswer()
	for _, p := range r.players {
		p.solvedIn = 0
		p.gaveUp = false
	}
	r.broadcastLobby()
	r.broadcast(countdownMsg{Type: "countdown", Ms: r.lobby.countdown.Milliseconds()})

	time.AfterFunc(r.lobby.countdown, func() { r.send(goEvent{}) })
}

func (r *Room) goNow() {
	if r.phase != PhaseCountdown {
		return
	}
	r.phase = PhasePlaying
	r.startedAt = time.Now()
	r.broadcastLobby()
	r.broadcast(goMsg{Type: "go"})
}

func (r *Room) guess(ev guessEvent) {
	reject := func(err error) {
		ev.client.sendJSON(resultMsg{Type: "result", Error: err.Error()})
	}

	p := r.find(ev.client)
	switch {
	case p == nil || r.phase != PhasePlaying:
		reject(errNotPlaying)
		return
	case p.solvedIn > 0:
		reject(errAlreadySolved)
		return
	case p.gaveUp:
		reject(errGaveUp)
		return
	}

	word := strings.ToUpper(strings.TrimSpace(ev.word))
	if !r.lobby.words.isValid(word) {
		reject(errNotInList)
		return
	}

	colours := evaluateGuess(word, r.answer)
	result := resultMsg{Type: "result", Colours: &colours}
	if word == r.answer {
		p.solvedIn = max(time.Since(r.startedAt), time.Millisecond) // never 0, which means "not solved"
		result.Solved = true
		result.TimeMs = p.solvedIn.Milliseconds()
	}
	ev.client.sendJSON(result)
	r.broadcastExcept(ev.client, progressMsg{Type: "progress", ID: p.id, Colours: colours})

	if result.Solved {
		r.finishOrUpdate()
	}
}

func (r *Room) giveUp(c *Client) {
	p := r.find(c)
	switch {
	case p == nil || r.phase != PhasePlaying:
		c.sendError(errNotPlaying)
		return
	case p.solvedIn > 0:
		c.sendError(errAlreadySolved)
		return
	case p.gaveUp:
		c.sendError(errGaveUp)
		return
	}
	p.gaveUp = true
	r.finishOrUpdate()
}

// finishOrUpdate ends the game if everyone has finished; otherwise it sends
// the latest standings.
func (r *Room) finishOrUpdate() {
	for _, p := range r.players {
		if !p.done() {
			r.broadcastResults()
			return
		}
	}
	r.finish()
}

func (r *Room) finish() {
	r.phase = PhaseFinished
	r.broadcastLobby()
	r.broadcastResults()
}

// broadcastResults sends the standings: solved players fastest first, then
// those who gave up, then those still playing (both in join order).
func (r *Room) broadcastResults() {
	msg := resultsMsg{Type: "results", Finished: r.phase == PhaseFinished}
	if msg.Finished {
		msg.Answer = r.answer
	}
	for _, p := range r.players {
		msg.Standings = append(msg.Standings, standing{
			ID: p.id, Name: p.name, TimeMs: p.solvedIn.Milliseconds(), GaveUp: p.gaveUp,
		})
	}
	// group: 0 solved, 1 gave up, 2 still playing
	group := func(s standing) int {
		switch {
		case s.TimeMs > 0:
			return 0
		case s.GaveUp:
			return 1
		default:
			return 2
		}
	}
	slices.SortStableFunc(msg.Standings, func(a, b standing) int {
		return cmp.Or(cmp.Compare(group(a), group(b)), cmp.Compare(a.TimeMs, b.TimeMs))
	})
	r.broadcast(msg)
}

func (r *Room) broadcastLobby() {
	msg := lobbyMsg{Type: "lobby", HostID: r.hostID, Phase: r.phase, Players: make([]playerInfo, len(r.players))}
	for i, p := range r.players {
		msg.Players[i] = playerInfo{ID: p.id, Name: p.name}
	}
	r.broadcast(msg)
}

func (r *Room) broadcast(msg any) {
	r.broadcastExcept(nil, msg)
}

// broadcastExcept sends msg to every player but skip (nil skips no one).
func (r *Room) broadcastExcept(skip *Client, msg any) {
	for _, p := range r.players {
		if p.client != skip {
			p.client.sendJSON(msg)
		}
	}
}
