# Hunch

Hunch is a small five-letter word-guessing game built with React, Vite, and Tailwind CSS. It includes two play modes:

- `Guess in 6`, the classic mode with six attempts.
- `Against the clock`, a timed mode that tracks how long it takes to solve the word.

The project uses local word lists in `src/assets/answers.json` and `src/assets/words.json`, and it supports both keyboard input and on-screen input. It is a frontend-only app, which makes it a focused demo of component state, event handling, and game logic.

## Features

- Random daily-style word selection from a local answer list.
- Green, orange, and gray tile feedback for each guess.
- Keyboard coloring that reflects discovered letter states.
- Animated tile flipping, shaking, and win bounce effects.
- Mode selection screen for switching between normal and timed play.

## Tech Stack

- React 19
- Vite
- Tailwind CSS
- ESLint
- Go + WebSockets (`github.com/coder/websocket`) for the multiplayer server

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm

### Install

```bash
npm install
```

### Run locally

```bash
npm run dev
```

Then open the local Vite URL shown in the terminal.

### Run the multiplayer server (online mode)

The online mode needs the WebSocket server in `server/`, written in Go (1.23 or newer):

```bash
npm run server                # listens on ws://localhost:8080 (set PORT to change)
cd server && go test -race ./...   # run the server tests
```

Browsers may only connect from `localhost`/`127.0.0.1` by default. When the app is hosted, list its domain in `HUNCH_ORIGINS` (comma-separated, e.g. `hunch.example.com`).

The app connects to `ws://localhost:8080` by default. To use a server elsewhere, set `VITE_SERVER_URL` (e.g. in `.env.local`) before running or building the app.

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

### Lint the project

```bash
npm run lint
```

## Project Structure

- `src/App.jsx` selects the game mode.
- `src/components/GuessInFive.jsx` contains the six-attempt game logic.
- `src/components/Clock.jsx` contains the timed game logic.
- `src/components/Lobby.jsx` is the online lobby (create/join a room by code).
- `src/multiplayer/useRoom.js` manages the connection to the multiplayer server.
- `shared/evaluateGuess.js` colours a guess in the app; `server/evaluate.go` is the Go copy used by the server.
- `server/` is the multiplayer server in Go: `room.go` (one goroutine per room), `client.go` (one connection), `lobby.go` (open rooms by code).
- `src/assets/answers.json` stores valid answers.
- `src/assets/words.json` stores the accepted guess list.
