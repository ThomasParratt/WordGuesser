# Hunch

A five-letter word-guessing game with a real-time multiplayer mode. The frontend is React and Tailwind CSS; the multiplayer server is written in Go.

**Play it:** https://word-guesser-iota.vercel.app

## Game modes

- **Guess in 6:** find the hidden word in six tries.
- **Against the clock:** unlimited guesses, but a timer is running. How fast can you solve it?
- **Race your friends:** the timed mode online. Create a room, share its code, and up to six players race to solve the same word. The server times every guess, shows each player's opponents' boards (colours only, no letters) and ranks the results at the end. Players can give up or start a rematch.

After each guess, every tile turns green (right letter, right spot), amber (right letter, wrong spot) or grey (not in the word). The on-screen keyboard tracks the letters found so far. You can type on a physical keyboard or tap the on-screen one.

## Tech stack

- **Frontend:** React 19, Vite, Tailwind CSS
- **Server:** Go, with WebSockets ([`coder/websocket`](https://github.com/coder/websocket))
- **Hosting:** Vercel (frontend) and Render (server)

## How multiplayer works

The browser and the server talk over a WebSocket. The server is the authority: it picks the word, checks every guess and keeps the time, so a client can't see the answer or fake its time.

Each room runs in its own goroutine and owns its state, so room state needs no locks. Connections and timers send events to the room over a channel. A lobby, guarded by a mutex, maps room codes to rooms. Rooms live in memory, which is why the server runs as one long-lived process rather than as serverless functions.

The guess-colouring logic is written twice, in JavaScript for the single-player modes and in Go for the server. Both work from the same word lists.

## Running locally

You need Node.js 18 or newer. For the online mode you also need Go 1.23 or newer.

```bash
npm install
npm run dev        # the app, at the URL Vite prints
npm run server     # the multiplayer server, on ws://localhost:8080
```

Other commands:

```bash
npm run build                       # production build in dist/
npm run preview                     # serve the production build
npm run lint                        # ESLint
cd server && go test -race ./...    # server tests
```

### Configuration

| Variable | Used by | Purpose |
| --- | --- | --- |
| `VITE_SERVER_URL` | app (at build time) | WebSocket address of the server. Defaults to `ws://localhost:8080`. |
| `PORT` | server | Port to listen on. Defaults to `8080`. |
| `HUNCH_ORIGINS` | server | Comma-separated domains whose browsers may connect. `localhost` is always allowed. |
| `WORDS_DIR` | server | Folder holding the word lists. Defaults to `../src/assets`. |

## Deployment

- The frontend is deployed on Vercel, with `VITE_SERVER_URL` pointing at the server.
- The server is a free web service on Render, described in [`render.yaml`](render.yaml). It redeploys when `server/` or the word lists change. It answers `GET /healthz` with `ok`.

The free tier puts the server to sleep after 15 minutes without traffic. The lobby shows "Waking up the game server…" and keeps retrying until the server answers, which can take up to a minute. While a player is connected, the browser sends a ping every 4 minutes to keep the room alive. A restart clears all rooms.

## Project structure

```
src/
  App.jsx                  home screen and mode selection
  components/
    GuessInFive.jsx        Guess in 6
    Clock.jsx              Against the clock
    Lobby.jsx              create or join a room
    OnlineGame.jsx         the online race
    OpponentBoards.jsx     opponents' mini-boards
    Board.jsx, Keyboard.jsx, GameOver.jsx
  multiplayer/useRoom.js   WebSocket connection and room state
  assets/
    answers.json           words that can be the answer
    words.json             words accepted as guesses
shared/evaluateGuess.js    colours a guess (JavaScript)
server/
  main.go                  HTTP and WebSocket entry point
  lobby.go                 rooms by code
  room.go                  one goroutine per room: phases, timing, results
  client.go                one player's connection
  protocol.go              message types
  evaluate.go              colours a guess (Go)
render.yaml                Render deployment
```
