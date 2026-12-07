package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/coder/websocket"
)

const maxNameLength = 16

// Client is one browser connection. Each client has two goroutines:
//   - the read loop (handleWebSocket itself) reads and handles messages,
//   - the write loop sends whatever arrives on the `send` channel.
//
// Anything can queue a message with sendJSON, so rooms never write to the
// socket themselves and one slow player can't hold up a room.
type Client struct {
	id     string
	send   chan []byte
	cancel context.CancelFunc

	// room is only read and written by the read loop goroutine, so it needs no lock.
	room *Room
}

func (s *Server) handleWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: s.origins})
	if err != nil {
		return // Accept has already written an HTTP error response
	}
	defer conn.CloseNow()

	// Cancelling ctx stops both loops; it happens when either loop ends.
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	c := &Client{id: newID(), send: make(chan []byte, 16), cancel: cancel}
	go c.writeLoop(ctx, conn)
	c.readLoop(ctx, conn, s.lobby)
	c.leaveRoom()
}

func (c *Client) readLoop(ctx context.Context, conn *websocket.Conn, lobby *Lobby) {
	for {
		_, data, err := conn.Read(ctx)
		if err != nil {
			return // closed by the browser, or ctx was cancelled
		}

		var msg incoming
		if err := json.Unmarshal(data, &msg); err != nil {
			c.sendError(errBadMessage)
			continue
		}

		switch msg.Type {
		case "create":
			c.handleCreate(lobby, msg)
		case "join":
			c.handleJoin(lobby, msg)
		case "leave":
			c.leaveRoom()
		case "start":
			c.sendToRoom(startEvent{client: c})
		case "guess":
			c.sendToRoom(guessEvent{client: c, word: msg.Word})
		case "giveUp":
			c.sendToRoom(giveUpEvent{client: c})
		case "ping":
			// Keep-alive from the browser. Free hosting sleeps after a quiet spell,
			// so an incoming message now and then keeps a waiting room alive.
		default:
			c.sendError(userError("Unknown message type: " + msg.Type))
		}
	}
}

func (c *Client) writeLoop(ctx context.Context, conn *websocket.Conn) {
	for {
		select {
		case <-ctx.Done():
			return
		case msg := <-c.send:
			if err := conn.Write(ctx, websocket.MessageText, msg); err != nil {
				c.cancel()
				return
			}
		}
	}
}

// sendJSON queues a message for this client. It never blocks: if the client
// has fallen 16 messages behind, it's disconnected instead.
func (c *Client) sendJSON(v any) {
	data, err := json.Marshal(v)
	if err != nil {
		log.Printf("marshal %T: %v", v, err)
		return
	}
	select {
	case c.send <- data:
	default:
		c.cancel()
	}
}

func (c *Client) sendError(err error) {
	c.sendJSON(errorMsg{Type: "error", Message: err.Error()})
}

func (c *Client) handleCreate(lobby *Lobby, msg incoming) {
	name := cleanName(msg.Name)
	if name == "" {
		c.sendError(errNoName)
		return
	}
	c.joinRoom(lobby.newRoom(), name)
}

func (c *Client) handleJoin(lobby *Lobby, msg incoming) {
	name := cleanName(msg.Name)
	if name == "" {
		c.sendError(errNoName)
		return
	}
	code := strings.ToUpper(strings.TrimSpace(msg.Code))
	room := lobby.get(code)
	if room == nil {
		c.sendError(noRoomError(code))
		return
	}
	if room == c.room {
		c.sendError(errSameRoom)
		return
	}
	c.joinRoom(room, name)
}

// joinRoom asks the room to add us and waits for its answer. Only the room's
// goroutine can check "is it full?" and "is the name taken?" safely.
func (c *Client) joinRoom(room *Room, name string) {
	reply := make(chan error, 1)
	if !room.send(joinEvent{client: c, name: name, reply: reply}) {
		c.sendError(noRoomError(room.code)) // the room closed in the meantime
		return
	}
	if err := <-reply; err != nil {
		c.sendError(err)
		return
	}
	c.leaveRoom() // leave the previous room, if any
	c.room = room
}

// sendToRoom passes an event to the room we're in, which checks whether it's allowed.
func (c *Client) sendToRoom(ev any) {
	if c.room == nil || !c.room.send(ev) {
		c.sendError(errNotPlaying)
	}
}

func (c *Client) leaveRoom() {
	if c.room != nil {
		c.room.send(leaveEvent{client: c})
		c.room = nil
	}
}

// cleanName trims spaces and caps the name at maxNameLength characters.
func cleanName(name string) string {
	name = strings.TrimSpace(name)
	if utf8.RuneCountInString(name) > maxNameLength {
		name = string([]rune(name)[:maxNameLength])
	}
	return name
}

func newID() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}
