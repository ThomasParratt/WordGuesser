import { useCallback, useEffect, useRef, useState } from 'react'

// Server address; set VITE_SERVER_URL when the server is hosted somewhere.
export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'ws://localhost:8080';

// Connects to the multiplayer server while mounted and tracks the room we are in.
export function useRoom() {
    const socketRef = useRef(null);
    // The guess waiting for the server's verdict: { resolve, reject }
    const pendingGuess = useRef(null);
    const [status, setStatus] = useState('connecting'); // 'connecting' | 'open' | 'closed'
    const [room, setRoom] = useState(null); // { code, you, hostId, phase, players }
    // The current game: { id, startsAt (ms timestamp), started }
    const [game, setGame] = useState(null);
    // Latest standings: { finished, answer?, standings: [{ id, name, timeMs?, gaveUp? }] }
    const [results, setResults] = useState(null);
    // Opponents' guesses, colours only: { [playerId]: [['green','gray',...], ...] }
    const [progress, setProgress] = useState({});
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
            setGame(null);
            setResults(null);
            setProgress({});
            pendingGuess.current?.reject(new Error("Lost connection to the server"));
            pendingGuess.current = null;
        };
        socket.onmessage = (event) => {
            if (!current()) return;
            const msg = JSON.parse(event.data);
            switch (msg.type) {
                case 'joined':
                    setError('');
                    setRoom({ code: msg.code, you: msg.you, hostId: null, phase: 'lobby', players: [] });
                    break;
                case 'lobby':
                    setRoom(prev => prev && { ...prev, hostId: msg.hostId, phase: msg.phase, players: msg.players });
                    break;
                case 'countdown':
                    setError('');
                    setResults(null);
                    setProgress({});
                    setGame(prev => ({ id: (prev?.id ?? 0) + 1, startsAt: Date.now() + msg.ms, started: false }));
                    break;
                case 'go':
                    setGame(prev => prev && { ...prev, started: true });
                    break;
                case 'result': {
                    const pending = pendingGuess.current;
                    pendingGuess.current = null;
                    if (msg.error) pending?.reject(new Error(msg.error));
                    else pending?.resolve(msg.colours);
                    break;
                }
                case 'progress':
                    setProgress(prev => ({ ...prev, [msg.id]: [...(prev[msg.id] ?? []), msg.colours] }));
                    break;
                case 'results':
                    setResults({ finished: msg.finished, answer: msg.answer, standings: msg.standings });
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
    const start = useCallback(() => send({ type: 'start' }), [send]);
    const giveUp = useCallback(() => send({ type: 'giveUp' }), [send]);
    const leave = useCallback(() => {
        send({ type: 'leave' });
        setRoom(null);
        setGame(null);
        setResults(null);
        setProgress({});
    }, [send]);

    // Sends a guess (array of letters) and resolves with its colours, as Clock's checkGuess expects.
    const guess = useCallback((letters) => new Promise((resolve, reject) => {
        pendingGuess.current = { resolve, reject };
        send({ type: 'guess', word: letters.join('') });
    }), [send]);

    return { status, room, game, results, progress, error, create, join, start, leave, guess, giveUp };
}
