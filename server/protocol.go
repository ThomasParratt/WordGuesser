package main

// The JSON messages exchanged with the browser. Every message has a "type".
//
// Client -> server:
//
//	{ type: "create", name }        create a room and join it as host
//	{ type: "join", code, name }    join an existing room
//	{ type: "leave" }               leave the current room
//	{ type: "start" }               host only: start a game (or a rematch)
//	{ type: "guess", word }         a five-letter guess (one at a time)
//	{ type: "giveUp" }              stop playing this game; counts as finished, unranked
//	{ type: "ping" }                keep-alive; no reply
//
// Server -> client:
//
//	{ type: "joined", code, you }                              you are now in room `code`; your id is `you`
//	{ type: "lobby", hostId, phase, players: [{ id, name }] }  room membership or phase changed
//	{ type: "countdown", ms }                                  the game starts in `ms` milliseconds
//	{ type: "go" }                                             the game has started: the clock is running
//	{ type: "result", colours, solved, timeMs }                your guess, scored; timeMs is set once solved
//	{ type: "result", error }                                  your guess was rejected (e.g. not a word)
//	{ type: "progress", id, colours }                          another player made a guess: colours only, never letters
//	{ type: "results", finished, answer, standings: [{ id, name, timeMs, gaveUp }] }
//	    sent whenever someone solves it or gives up. Solved players come
//	    first, fastest first, then those who gave up, then those still
//	    playing. `answer` is only included once `finished` (everyone has
//	    solved it or given up).
//	{ type: "error", message }

// incoming holds any client message. Fields a message type doesn't use stay empty.
type incoming struct {
	Type string `json:"type"`
	Name string `json:"name"`
	Code string `json:"code"`
	Word string `json:"word"`
}

type joinedMsg struct {
	Type string `json:"type"` // "joined"
	Code string `json:"code"`
	You  string `json:"you"`
}

type playerInfo struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type lobbyMsg struct {
	Type    string       `json:"type"` // "lobby"
	HostID  string       `json:"hostId"`
	Phase   Phase        `json:"phase"`
	Players []playerInfo `json:"players"`
}

type countdownMsg struct {
	Type string `json:"type"` // "countdown"
	Ms   int64  `json:"ms"`
}

type goMsg struct {
	Type string `json:"type"` // "go"
}

// resultMsg answers a guess. `omitempty` leaves out fields that don't apply,
// so the browser sees either { colours, solved, timeMs? } or { error }.
type resultMsg struct {
	Type    string     `json:"type"` // "result"
	Colours *[5]Colour `json:"colours,omitempty"`
	Solved  bool       `json:"solved,omitempty"`
	TimeMs  int64      `json:"timeMs,omitempty"`
	Error   string     `json:"error,omitempty"`
}

// progressMsg tells opponents how a guess scored. It deliberately has no
// word field: the struct can't leak what isn't in it.
type progressMsg struct {
	Type    string    `json:"type"` // "progress"
	ID      string    `json:"id"`
	Colours [5]Colour `json:"colours"`
}

type standing struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	TimeMs int64  `json:"timeMs,omitempty"`
	GaveUp bool   `json:"gaveUp,omitempty"`
}

type resultsMsg struct {
	Type      string     `json:"type"` // "results"
	Finished  bool       `json:"finished"`
	Answer    string     `json:"answer,omitempty"`
	Standings []standing `json:"standings"`
}

type errorMsg struct {
	Type    string `json:"type"` // "error"
	Message string `json:"message"`
}

// userError is an error whose text is shown to the player as-is.
// (Go convention is lower-case error strings; these are UI text, so they
// get their own type instead of errors.New.)
type userError string

func (e userError) Error() string { return string(e) }

const (
	errNoName     userError = "Enter a name first"
	errRoomFull   userError = "That room is full"
	errNameTaken  userError = "Someone in that room already has that name"
	errSameRoom   userError = "You're already in that room"
	errBadMessage userError = "Bad message"

	errNotHost       userError = "Only the host can start the game"
	errTooFewPlayers userError = "You need at least 2 players to start"
	errGameStarted   userError = "That game has already started"
	errNotPlaying    userError = "The game isn't running"
	errNotInList     userError = "Not in word list"
	errAlreadySolved userError = "You've already solved it"
	errGaveUp        userError = "You've given up on this one"
)

func noRoomError(code string) userError {
	if code == "" {
		code = "(blank)"
	}
	return userError("No room with code " + code)
}
