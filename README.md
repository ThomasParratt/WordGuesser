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

## Deployment

The frontend and the multiplayer server are hosted separately, both on free tiers:

- **Frontend:** Vercel, at https://word-guesser-iota.vercel.app.
- **Multiplayer server:** Render, as a free web service described in [`render.yaml`](render.yaml).

The server keeps rooms in memory, so it needs one long-running process. Vercel's serverless functions don't suit it.

### Free-tier behaviour

- **Sleeping:** the server sleeps after 15 minutes without traffic and takes up to a minute to wake. The lobby shows "Waking up the game server…" and keeps retrying until it answers.
- **Keep-alive:** while a player is connected, the browser sends a small `ping` every 4 minutes so a waiting room isn't lost.
- **Restarts:** rooms are lost when the server restarts (redeploys and sleeps). Players just create a new room.

### Set up the server on Render (once)

1. In Render, choose **New → Blueprint** and connect this GitHub repo. Pick the branch that contains `render.yaml`. Render creates the `hunch-server` web service from it.
2. When the first deploy finishes, open `https://<service>.onrender.com/healthz`. It should say `ok`.
3. Note the service URL. The WebSocket address is the same host with `wss://`, e.g. `wss://hunch-server.onrender.com`.

`HUNCH_ORIGINS` (in `render.yaml`) lists the sites whose browsers may connect. To test a Vercel preview deployment, add its domain there (comma-separated) or in the Render dashboard.

### Point the frontend at the server (once)

1. In Vercel, open **Project → Settings → Environment Variables**.
2. Add `VITE_SERVER_URL` = `wss://<service>.onrender.com` for Production (and Preview, if you want it there too).
3. Redeploy. Vite builds the address into the app, so the change only takes effect in a new build.

## Project Structure

- `src/App.jsx` selects the game mode.
- `src/components/GuessInFive.jsx` contains the six-attempt game logic.
- `src/components/Clock.jsx` contains the timed game logic.
- `src/components/Lobby.jsx` is the online lobby (create/join a room by code).
- `src/multiplayer/useRoom.js` manages the connection to the multiplayer server.
- `shared/evaluateGuess.js` colours a guess in the app; `server/evaluate.go` is the Go copy used by the server.
- `render.yaml` describes the server's Render deployment.
- `server/` is the multiplayer server in Go: `room.go` (one goroutine per room), `client.go` (one connection), `lobby.go` (open rooms by code).
- `src/assets/answers.json` stores valid answers.
- `src/assets/words.json` stores the accepted guess list.
