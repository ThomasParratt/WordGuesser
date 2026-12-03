// Hunch multiplayer server: rooms and lobby for "Against the clock".
// The server is the only place that will know each round's answer.
//
// Messages are JSON objects with a `type`.
// Client -> server:
//   { type: 'create', name }          create a room and join it as host
//   { type: 'join', code, name }      join an existing room
//   { type: 'leave' }                 leave the current room
// Server -> client:
//   { type: 'joined', code, you }     you are now in room `code`, your id is `you`
//   { type: 'lobby', hostId, players: [{ id, name }] }   room membership changed
//   { type: 'error', message }

import { WebSocketServer } from 'ws';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT) || 8080;
const MAX_PLAYERS = 6;
const MAX_NAME_LENGTH = 16;
// No 0/O or 1/I/L, so codes are easy to read out loud
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** @type {Map<string, { code: string, hostId: string, players: Map<string, { id: string, name: string, socket: import('ws').WebSocket }> }>} */
const rooms = new Map();

function makeCode() {
    let code;
    do {
        code = Array.from({ length: 4 }, () =>
            CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
        ).join('');
    } while (rooms.has(code));
    return code;
}

function cleanName(name) {
    return typeof name === 'string' ? name.trim().slice(0, MAX_NAME_LENGTH) : '';
}

function send(socket, message) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}

function broadcastLobby(room) {
    const players = [...room.players.values()].map(({ id, name }) => ({ id, name }));
    for (const player of room.players.values()) {
        send(player.socket, { type: 'lobby', hostId: room.hostId, players });
    }
}

function addPlayer(room, client, name) {
    room.players.set(client.id, { id: client.id, name, socket: client.socket });
    client.roomCode = room.code;
    send(client.socket, { type: 'joined', code: room.code, you: client.id });
    broadcastLobby(room);
}

function removeFromRoom(client) {
    const room = rooms.get(client.roomCode);
    client.roomCode = null;
    if (!room) return;

    room.players.delete(client.id);
    if (room.players.size === 0) {
        rooms.delete(room.code);
        return;
    }
    if (room.hostId === client.id) {
        // Hand the room to whoever joined next
        room.hostId = room.players.keys().next().value;
    }
    broadcastLobby(room);
}

const handlers = {
    create(client, msg) {
        const name = cleanName(msg.name);
        if (!name) return send(client.socket, { type: 'error', message: 'Enter a name first' });
        if (client.roomCode) removeFromRoom(client);

        const room = { code: makeCode(), hostId: client.id, players: new Map() };
        rooms.set(room.code, room);
        addPlayer(room, client, name);
    },

    join(client, msg) {
        const name = cleanName(msg.name);
        if (!name) return send(client.socket, { type: 'error', message: 'Enter a name first' });

        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(code);
        if (!room) return send(client.socket, { type: 'error', message: `No room with code ${code || '(blank)'}` });
        if (room.players.size >= MAX_PLAYERS) return send(client.socket, { type: 'error', message: 'That room is full' });

        const taken = [...room.players.values()].some(p => p.name.toLowerCase() === name.toLowerCase());
        if (taken) return send(client.socket, { type: 'error', message: 'Someone in that room already has that name' });

        if (client.roomCode) removeFromRoom(client);
        addPlayer(room, client, name);
    },

    leave(client) {
        removeFromRoom(client);
    },
};

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (socket) => {
    const client = { id: randomUUID(), socket, roomCode: null };

    socket.on('message', (data) => {
        let msg;
        try {
            msg = JSON.parse(data);
        } catch {
            return send(socket, { type: 'error', message: 'Bad message' });
        }
        const handler = handlers[msg?.type];
        if (!handler) return send(socket, { type: 'error', message: `Unknown message type: ${msg?.type}` });
        handler(client, msg);
    });

    socket.on('close', () => removeFromRoom(client));
});

console.log(`Hunch server listening on ws://localhost:${PORT}`);
