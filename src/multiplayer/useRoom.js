import { useCallback, useEffect, useRef, useState } from 'react'

// Server address; set VITE_SERVER_URL when the server is hosted somewhere.
export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'ws://localhost:8080';

// Connects to the multiplayer server while mounted and tracks the room we are in.
export function useRoom() {
    const socketRef = useRef(null);
    const [status, setStatus] = useState('connecting'); // 'connecting' | 'open' | 'closed'
    const [room, setRoom] = useState(null); // { code, you, hostId, players }
    const [error, setError] = useState('');

    useEffect(() => {
        const socket = new WebSocket(SERVER_URL);
        socketRef.current = socket;

        // Ignore events from a socket we've already replaced (StrictMode mounts twice in dev)
        const current = () => socketRef.current === socket;

        socket.onopen = () => current() && setStatus('open');
        socket.onclose = () => {
            if (!current()) return;
            setStatus('closed');
            setRoom(null);
        };
        socket.onmessage = (event) => {
            if (!current()) return;
            const msg = JSON.parse(event.data);
            switch (msg.type) {
                case 'joined':
                    setError('');
                    setRoom({ code: msg.code, you: msg.you, hostId: null, players: [] });
                    break;
                case 'lobby':
                    setRoom(prev => prev && { ...prev, hostId: msg.hostId, players: msg.players });
                    break;
                case 'error':
                    setError(msg.message);
                    break;
            }
        };

        return () => socket.close();
    }, []);

    const send = useCallback((message) => {
        const socket = socketRef.current;
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    }, []);

    const create = useCallback((name) => send({ type: 'create', name }), [send]);
    const join = useCallback((code, name) => send({ type: 'join', code, name }), [send]);
    const leave = useCallback(() => {
        send({ type: 'leave' });
        setRoom(null);
    }, [send]);

    return { status, room, error, create, join, leave };
}
