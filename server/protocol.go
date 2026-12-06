package main

// The JSON messages exchanged with the browser. Every message has a "type".
//
// Client -> server:
//
//	{ type: "create", name }        create a room and join it as host
//	{ type: "join", code, name }    join an existing room
//	{ type: "leave" }               leave the current room
//
// Server -> client:
//
//	{ type: "joined", code, you }                        you are now in room `code`; your id is `you`
//	{ type: "lobby", hostId, players: [{ id, name }] }   room membership changed
//	{ type: "error", message }

// incoming holds any client message. Fields a message type doesn't use stay empty.
type incoming struct {
	Type string `json:"type"`
	Name string `json:"name"`
	Code string `json:"code"`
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
	Players []playerInfo `json:"players"`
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
)

func noRoomError(code string) userError {
	if code == "" {
		code = "(blank)"
	}
	return userError("No room with code " + code)
}
