package main

import (
	"context"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

// msg can decode any server message.
type msg struct {
	Type    string       `json:"type"`
	Code    string       `json:"code"`
	You     string       `json:"you"`
	HostID  string       `json:"hostId"`
	Players []playerInfo `json:"players"`
	Message string       `json:"message"`
	Phase   Phase        `json:"phase"`
	Ms      int64        `json:"ms"`
	Colours []Colour     `json:"colours"`
	Solved  bool         `json:"solved"`
	TimeMs  int64        `json:"timeMs"`
	Error   string       `json:"error"`

	ID        string     `json:"id"`
	Finished  bool       `json:"finished"`
	Answer    string     `json:"answer"`
	Standings []standing `json:"standings"`
}

// summary turns standings into e.g. "Alice:timed,Bob:gaveUp,Cy:playing".
func summary(st []standing) string {
	parts := make([]string, len(st))
	for i, p := range st {
		state := "playing"
		switch {
		case p.TimeMs > 0:
			state = "timed"
		case p.GaveUp:
			state = "gaveUp"
		}
		parts[i] = p.Name + ":" + state
	}
	return strings.Join(parts, ",")
}

// startGame has host start the game and waits until every client has had "go".
func startGame(host *testClient, all ...*testClient) {
	host.t.Helper()
	host.send("type", "start")
	for _, c := range all {
		c.waitFor("go", isType("go"))
	}
}

func guess(c *testClient, word string) msg {
	c.t.Helper()
	c.send("type", "guess", "word", word)
	return c.waitFor("result for "+word, isType("result"))
}

type testClient struct {
	t    *testing.T
	conn *websocket.Conn
}

// testCountdown keeps game tests fast.
const testCountdown = 50 * time.Millisecond

// startServer runs a server whose only answer is CRANE, so games are predictable.
func startServer(t *testing.T) (url string, lobby *Lobby) {
	words := newWords([]string{"crane"}, []string{"slate", "zesty"})
	s := newServer(nil, newLobby(words, testCountdown))
	ts := httptest.NewServer(s)
	t.Cleanup(ts.Close)
	return "ws" + strings.TrimPrefix(ts.URL, "http"), s.lobby
}

func dial(t *testing.T, url string) *testClient {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	conn, _, err := websocket.Dial(ctx, url, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { conn.CloseNow() })
	return &testClient{t: t, conn: conn}
}

func (c *testClient) send(fields ...string) {
	c.t.Helper()
	m := map[string]string{}
	for i := 0; i < len(fields); i += 2 {
		m[fields[i]] = fields[i+1]
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := wsjson.Write(ctx, c.conn, m); err != nil {
		c.t.Fatalf("send %v: %v", m, err)
	}
}

// waitFor reads messages until one satisfies ok, failing after 2 seconds.
func (c *testClient) waitFor(what string, ok func(msg) bool) msg {
	c.t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	for {
		var m msg
		if err := wsjson.Read(ctx, c.conn, &m); err != nil {
			c.t.Fatalf("waiting for %s: %v", what, err)
		}
		if ok(m) {
			return m
		}
	}
}

func (c *testClient) expectError(want string) {
	c.t.Helper()
	m := c.waitFor("error "+want, func(m msg) bool { return m.Type == "error" })
	if m.Message != want {
		c.t.Errorf("error = %q, want %q", m.Message, want)
	}
}

func isType(typ string) func(msg) bool {
	return func(m msg) bool { return m.Type == typ }
}

func names(players []playerInfo) string {
	n := make([]string, len(players))
	for i, p := range players {
		n[i] = p.Name
	}
	return strings.Join(n, ",")
}

func TestLobby(t *testing.T) {
	url, lobby := startServer(t)
	alice, bob, cy := dial(t, url), dial(t, url), dial(t, url)

	// Create: name is trimmed, creator is host
	alice.send("type", "create", "name", "  Alice  ")
	aliceJoined := alice.waitFor("joined", isType("joined"))
	code := aliceJoined.Code
	if len(code) != 4 || strings.ContainsAny(code, "01OIL") {
		t.Errorf("bad room code %q", code)
	}
	l := alice.waitFor("lobby", isType("lobby"))
	if names(l.Players) != "Alice" || l.HostID != aliceJoined.You {
		t.Errorf("lobby after create = %+v", l)
	}

	// Join with a lower-case code
	bob.send("type", "join", "code", strings.ToLower(code), "name", "Bob")
	bobJoined := bob.waitFor("joined", isType("joined"))
	l = alice.waitFor("lobby with Bob", func(m msg) bool { return m.Type == "lobby" && len(m.Players) == 2 })
	if names(l.Players) != "Alice,Bob" || l.HostID != aliceJoined.You {
		t.Errorf("lobby after Bob joined = %+v", l)
	}

	// Errors
	cy.send("type", "join", "code", code, "name", "bob")
	cy.expectError("Someone in that room already has that name")
	cy.send("type", "join", "code", "ZZZZ", "name", "Cy")
	cy.expectError("No room with code ZZZZ")
	cy.send("type", "create", "name", "   ")
	cy.expectError("Enter a name first")
	cy.send("type", "ping") // no reply, so the next error is for "dance"
	cy.send("type", "dance")
	cy.expectError("Unknown message type: dance")
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	cy.conn.Write(ctx, websocket.MessageText, []byte("nonsense"))
	cy.expectError("Bad message")
	bob.send("type", "join", "code", code, "name", "Bobby")
	bob.expectError("You're already in that room")

	// Fill the room to 6, then a 7th is refused
	var extras []*testClient
	for i := range 4 {
		c := dial(t, url)
		c.send("type", "join", "code", code, "name", fmt.Sprintf("P%d", i))
		c.waitFor("joined", isType("joined"))
		extras = append(extras, c)
	}
	cy.send("type", "join", "code", code, "name", "Seventh")
	cy.expectError("That room is full")

	// Host disconnects: Bob, who joined next, becomes host
	alice.conn.Close(websocket.StatusNormalClosure, "")
	bob.waitFor("handover to Bob", func(m msg) bool {
		return m.Type == "lobby" && len(m.Players) == 5 && m.HostID == bobJoined.You
	})

	// Everyone leaves: the room is removed
	bob.send("type", "leave")
	for _, c := range extras {
		c.conn.Close(websocket.StatusNormalClosure, "")
	}
	deadline := time.Now().Add(2 * time.Second)
	for lobby.count() != 0 {
		if time.Now().After(deadline) {
			t.Fatalf("room not removed; %d rooms open", lobby.count())
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestBrowserOrigins(t *testing.T) {
	_, lobby := startServer(t)
	ts := httptest.NewServer(newServer([]string{"localhost:*"}, lobby))
	t.Cleanup(ts.Close)
	url := "ws" + strings.TrimPrefix(ts.URL, "http")

	for origin, wantOK := range map[string]bool{
		"http://localhost:5173": true,
		"https://evil.example":  false,
	} {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		conn, _, err := websocket.Dial(ctx, url, &websocket.DialOptions{
			HTTPHeader: map[string][]string{"Origin": {origin}},
		})
		cancel()
		if (err == nil) != wantOK {
			t.Errorf("origin %s: connected = %v, want %v (err %v)", origin, err == nil, wantOK, err)
		}
		if conn != nil {
			conn.CloseNow()
		}
	}
}

func TestGame(t *testing.T) {
	url, _ := startServer(t)
	alice, bob, cy := dial(t, url), dial(t, url), dial(t, url)

	alice.send("type", "create", "name", "Alice")
	aliceJoined := alice.waitFor("joined", isType("joined"))
	code, aliceID := aliceJoined.Code, aliceJoined.You

	// Can't start alone, or guess before the game is running
	alice.send("type", "start")
	alice.expectError("You need at least 2 players to start")
	alice.send("type", "guess", "word", "crane")
	if m := alice.waitFor("result", isType("result")); m.Error != "The game isn't running" {
		t.Errorf("guess before start: %+v", m)
	}

	bob.send("type", "join", "code", code, "name", "Bob")
	bob.waitFor("joined", isType("joined"))

	// Only the host may start
	bob.send("type", "start")
	bob.expectError("Only the host can start the game")

	// Host starts: everyone gets the countdown, then "go"
	alice.send("type", "start")
	for _, c := range []*testClient{alice, bob} {
		c.waitFor("countdown phase", func(m msg) bool { return m.Type == "lobby" && m.Phase == PhaseCountdown })
		if m := c.waitFor("countdown", isType("countdown")); m.Ms != testCountdown.Milliseconds() {
			t.Errorf("countdown ms = %d, want %d", m.Ms, testCountdown.Milliseconds())
		}
		c.waitFor("go", isType("go"))
	}

	// Nobody can join a game in progress
	cy.send("type", "join", "code", code, "name", "Cy")
	cy.expectError("That game has already started")

	if m := guess(alice, "zzzzz"); m.Error != "Not in word list" {
		t.Errorf("invalid word: %+v", m)
	}
	m := guess(alice, "slate")
	if want := []Colour{Gray, Gray, Green, Gray, Green}; fmt.Sprint(m.Colours) != fmt.Sprint(want) || m.Solved {
		t.Errorf("SLATE vs CRANE: %+v, want colours %v unsolved", m, want)
	}

	// Bob sees Alice's colours, but nothing for her rejected "zzzzz"
	p := bob.waitFor("progress", isType("progress"))
	if p.ID != aliceID || fmt.Sprint(p.Colours) != fmt.Sprint(m.Colours) {
		t.Errorf("Bob's progress for Alice = %+v, want id %s colours %v", p, aliceID, m.Colours)
	}
	m = guess(alice, "crane")
	if !m.Solved || m.TimeMs <= 0 {
		t.Errorf("CRANE should solve with a time: %+v", m)
	}
	// Everyone sees the standings: Alice timed, Bob still playing, answer hidden
	for _, c := range []*testClient{alice, bob} {
		r := c.waitFor("results", isType("results"))
		if r.Finished || r.Answer != "" || summary(r.Standings) != "Alice:timed,Bob:playing" {
			t.Errorf("standings after Alice solved: %+v", r)
		}
	}
	if m := guess(alice, "crane"); m.Error != "You've already solved it" {
		t.Errorf("guess after solving: %+v", m)
	}

	// Can't start again mid-game
	alice.send("type", "start")
	alice.expectError("That game has already started")

	// Bob solves: the game is finished and the answer revealed
	if m := guess(bob, "CRANE"); !m.Solved {
		t.Errorf("Bob's CRANE should solve: %+v", m)
	}
	for _, c := range []*testClient{alice, bob} {
		c.waitFor("finished phase", func(m msg) bool { return m.Type == "lobby" && m.Phase == PhaseFinished })
		r := c.waitFor("final results", isType("results"))
		if !r.Finished || r.Answer != "CRANE" || summary(r.Standings) != "Alice:timed,Bob:timed" {
			t.Errorf("final results: %+v", r)
		}
		if r.Standings[0].TimeMs > r.Standings[1].TimeMs {
			t.Errorf("standings not fastest first: %+v", r.Standings)
		}
	}

	// Rematch: the host can start again, and everyone starts unsolved
	startGame(alice, alice, bob)
	if m := guess(bob, "slate"); m.Error != "" || m.Solved {
		t.Errorf("guess in rematch: %+v", m)
	}
}

func TestLeaverEndsGame(t *testing.T) {
	url, _ := startServer(t)
	alice, bob, cy := dial(t, url), dial(t, url), dial(t, url)

	alice.send("type", "create", "name", "Alice")
	code := alice.waitFor("joined", isType("joined")).Code
	for _, c := range []struct {
		client *testClient
		name   string
	}{{bob, "Bob"}, {cy, "Cy"}} {
		c.client.send("type", "join", "code", code, "name", c.name)
		c.client.waitFor("joined", isType("joined"))
	}
	startGame(alice, alice, bob, cy)

	guess(alice, "crane")
	guess(cy, "crane")

	// Bob gives up and leaves: everyone left has solved it, so the game ends
	bob.conn.Close(websocket.StatusNormalClosure, "")
	r := alice.waitFor("final results", func(m msg) bool { return m.Type == "results" && m.Finished })
	if summary(r.Standings) != "Alice:timed,Cy:timed" || r.Answer != "CRANE" {
		t.Errorf("results after Bob left: %+v", r)
	}
}

func TestLoadWords(t *testing.T) {
	words, err := loadWords("../src/assets")
	if err != nil {
		t.Fatal(err)
	}
	if len(words.answers) == 0 {
		t.Fatal("no answers loaded")
	}
	for _, a := range words.answers {
		if len(a) != 5 || strings.ToUpper(a) != a || !words.isValid(a) {
			t.Fatalf("bad answer %q", a)
		}
	}
	if words.isValid("ZZZZZ") {
		t.Error("ZZZZZ should not be a valid guess")
	}
}

// TestProgressHasNoLetters checks the raw JSON opponents receive, so a field
// added to progressMsg later can't quietly leak the guess.
func TestProgressHasNoLetters(t *testing.T) {
	url, _ := startServer(t)
	alice, bob := dial(t, url), dial(t, url)
	alice.send("type", "create", "name", "Alice")
	code := alice.waitFor("joined", isType("joined")).Code
	bob.send("type", "join", "code", code, "name", "Bob")
	bob.waitFor("joined", isType("joined"))
	startGame(alice, alice, bob)
	guess(alice, "slate")

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	for {
		_, data, err := bob.conn.Read(ctx)
		if err != nil {
			t.Fatalf("waiting for progress: %v", err)
		}
		if !strings.Contains(string(data), `"progress"`) {
			continue
		}
		if s := strings.ToUpper(string(data)); strings.Contains(s, "SLATE") {
			t.Errorf("progress message contains the guess: %s", data)
		}
		return
	}
}

func TestGiveUp(t *testing.T) {
	url, _ := startServer(t)
	alice, bob, cy := dial(t, url), dial(t, url), dial(t, url)

	alice.send("type", "create", "name", "Alice")
	code := alice.waitFor("joined", isType("joined")).Code
	for _, c := range []struct {
		client *testClient
		name   string
	}{{bob, "Bob"}, {cy, "Cy"}} {
		c.client.send("type", "join", "code", code, "name", c.name)
		c.client.waitFor("joined", isType("joined"))
	}

	// Can't give up before the game starts
	bob.send("type", "giveUp")
	bob.expectError("The game isn't running")

	startGame(alice, alice, bob, cy)

	// Bob gives up: listed ahead of players still going, answer still hidden
	bob.send("type", "giveUp")
	r := alice.waitFor("results", isType("results"))
	if r.Finished || r.Answer != "" || summary(r.Standings) != "Bob:gaveUp,Alice:playing,Cy:playing" {
		t.Errorf("after Bob gave up: %+v", r)
	}
	if m := guess(bob, "crane"); m.Error != "You've given up on this one" {
		t.Errorf("guess after giving up: %+v", m)
	}
	bob.send("type", "giveUp")
	bob.expectError("You've given up on this one")

	// Alice solves: she ranks above Bob
	guess(alice, "crane")
	r = alice.waitFor("results", isType("results"))
	if summary(r.Standings) != "Alice:timed,Bob:gaveUp,Cy:playing" {
		t.Errorf("after Alice solved: %+v", r)
	}
	alice.send("type", "giveUp")
	alice.expectError("You've already solved it")

	// Cy gives up too: everyone is done, so the game ends
	cy.send("type", "giveUp")
	r = alice.waitFor("final results", func(m msg) bool { return m.Type == "results" && m.Finished })
	if r.Answer != "CRANE" || summary(r.Standings) != "Alice:timed,Bob:gaveUp,Cy:gaveUp" {
		t.Errorf("final results: %+v", r)
	}

	// Rematch: giving up is cleared
	startGame(alice, alice, bob, cy)
	if m := guess(bob, "slate"); m.Error != "" {
		t.Errorf("Bob's guess in rematch: %+v", m)
	}
}
