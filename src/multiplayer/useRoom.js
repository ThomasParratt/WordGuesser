import { useCallback, useEffect, useRef, useState } from 'react'

// Server address; set VITE_SERVER_URL when the server is hosted somewhere.
export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'ws://localhost:8080';

// The free server sleeps when idle and takes up to a minute to wake, so keep
// retrying the first connection for a while before giving up.
const WAKE_TIMEOUT_MS = 2 * 60 * 1000;
const RETRY_MS = 3000;
// Any incoming message keeps the server awake; it sleeps after 15 quiet minutes.
const PING_MS = 4 * 60 * 1000;

// Connects to the multiplayer server while mounted and tracks the room we are in.
export function useRoom() {
    const socketRef = useRef(null);
    // The guess waiting for the server's verdict: { resolve, reject }
    const pendingGuess = useRef(null);
    // 'connecting' | 'waking' (first attempt failed, still retrying) | 'open' | 'closed'
    const [status, setStatus] = useState('connecting');
    // Bumped by reconnect() to run the connection effect again
    const [connection, setConnection] = useState(0);
    const [room, setRoom] = useState(null); // { code, you, hostId, phase, players }
    // The current game: { id, startsAt (ms timestamp), started }
    const [game, setGame] = useState(null);
    // Latest standings: { finished, answer?, standings: [{ id, name, timeMs?, gaveUp? }] }
    const [results, setResults] = useState(null);
    // Opponents' guesses, colours only: { [playerId]: [['green','gray',...], ...] }
    const [progress, setProgress] = useState({});
    const [error, setError] = useState('');

    useEffect(() => {
        // Set by cleanup, so events from a socket we've discarded are ignored
        // (React StrictMode mounts effects twice in dev, and reconnect() replaces it)
        let stopped = false;
        let socket, retryTimer, pingTimer;
        const firstTry = Date.now();

        const handleMessage = (event) => {
            if (stopped) return;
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

        const connect = () => {
            socket = new WebSocket(SERVER_URL);
            socketRef.current = socket;
            let opened = false;

            socket.onopen = () => {
                if (stopped) return;
                opened = true;
                setStatus('open');
                pingTimer = setInterval(() => socket.send(JSON.stringify({ type: 'ping' })), PING_MS);
            };
            socket.onmessage = handleMessage;
            socket.onclose = () => {
                clearInterval(pingTimer);
                if (stopped) return;

                // Never connected: the server may be waking up, so try again shortly
                if (!opened && Date.now() - firstTry < WAKE_TIMEOUT_MS) {
                    setStatus('waking');
                    retryTimer = setTimeout(connect, RETRY_MS);
                    return;
                }
                lostConnection();
            };
        };

        const lostConnection = () => {
            setStatus('closed');
            setRoom(null);
            setGame(null);
            setResults(null);
            setProgress({});
            pendingGuess.current?.reject(new Error("Lost connection to the server"));
            pendingGuess.current = null;
        };

        connect();

        return () => {
            stopped = true;
            clearTimeout(retryTimer);
            clearInterval(pingTimer);
            socket.close();
        };
    }, [connection]);

    // After the connection drops or the server can't be reached: start again
    const reconnect = useCallback(() => {
        setStatus('connecting');
        setError('');
        setConnection(n => n + 1);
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

    return { status, room, game, results, progress, error, create, join, start, leave, guess, giveUp, reconnect };
}
