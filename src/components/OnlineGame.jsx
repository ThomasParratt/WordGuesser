import { useEffect, useState } from 'react'
import Clock from './Clock'
import OpponentBoards from './OpponentBoards'

const MIN_PLAYERS = 2;
// Let the winning row's flip and bounce play before the results cover the board
const RESULTS_DELAY_MS = 2200;

// Big 3-2-1 over the board until the server says "go".
function Countdown({ startsAt }) {
    const [now, setNow] = useState(Date.now);

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 100);
        return () => clearInterval(interval);
    }, []);

    const seconds = Math.max(1, Math.ceil((startsAt - now) / 1000));

    return (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-slate-900/60 text-white">
            <p className="text-lg md:text-2xl font-semibold">Get ready…</p>
            <p key={seconds} className="text-8xl md:text-9xl font-extrabold animate-flip">{seconds}</p>
        </div>
    );
}

function formatTime(ms) {
    return `${(ms / 1000).toFixed(1)}s`;
}

function Results({ room, results, error, onRematch, onLeave }) {
    const isHost = room.hostId === room.you;
    const me = results.standings.find(p => p.id === room.you);
    const canRematch = room.players.length >= MIN_PLAYERS;

    return (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/50 px-4">
            <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-6 flex flex-col gap-4">
                <h2 className="text-center text-2xl font-bold text-slate-800">
                    {results.finished ? "Results" : me?.gaveUp ? "You gave up" : "Solved!"}
                </h2>

                {results.finished && (
                    <div className="flex justify-center gap-1">
                        {results.answer.split("").map((letter, i) => (
                            <span key={i} className="w-9 h-9 rounded bg-green-600 text-white font-bold text-xl flex items-center justify-center">
                                {letter}
                            </span>
                        ))}
                    </div>
                )}

                <ol className="flex flex-col gap-1">
                    {results.standings.map((p, i) => (
                        <li
                            key={p.id}
                            className={`flex items-center gap-3 rounded-lg px-3 py-2
                                        ${p.id === room.you ? "bg-amber-100" : "bg-slate-100"}`}
                        >
                            <span className="w-5 text-right font-bold text-slate-500">{p.timeMs ? i + 1 : ""}</span>
                            <span className="flex-1 text-slate-800">
                                {p.name}{p.id === room.you && <span className="text-slate-400"> (you)</span>}
                            </span>
                            <span className={`font-mono ${p.timeMs ? "font-semibold text-slate-800" : "text-sm text-slate-400"}`}>
                                {p.timeMs ? formatTime(p.timeMs) : p.gaveUp ? "gave up" : "still playing…"}
                            </span>
                        </li>
                    ))}
                </ol>

                {!results.finished ? (
                    <p className="text-center text-slate-500">Waiting for everyone to finish…</p>
                ) : isHost ? (
                    <>
                        <button
                            onClick={onRematch}
                            disabled={!canRematch}
                            className="rounded-lg px-4 py-2 font-semibold text-white bg-green-600 hover:bg-green-700 transition
                                       focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
                                       disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            Play again
                        </button>
                        {!canRematch && (
                            <p className="-mt-2 text-center text-sm text-slate-500">Everyone else has left.</p>
                        )}
                    </>
                ) : (
                    <p className="text-center text-slate-500">Waiting for the host to start a rematch…</p>
                )}

                {error && <p role="alert" className="text-center text-sm text-red-600">{error}</p>}

                <button onClick={onLeave} className="text-sm text-slate-500 hover:text-slate-800 underline">
                    Leave room
                </button>
            </div>
        </div>
    );
}

// One player's view of a multiplayer game: their own board, timed by the server,
// then the standings once they've solved it.
export default function OnlineGame({ game, room, results, progress, error, checkGuess, onRematch, onGiveUp, onLeave }) {
    const me = results?.standings.find(p => p.id === room.you);
    const solved = Boolean(me?.timeMs);
    const gaveUp = Boolean(me?.gaveUp);
    const [solvedAnimationDone, setSolvedAnimationDone] = useState(false);

    useEffect(() => {
        if (!solved) return;
        const timeout = setTimeout(() => setSolvedAnimationDone(true), RESULTS_DELAY_MS);
        return () => clearTimeout(timeout);
    }, [solved]);

    // Giving up has no win animation to wait for
    const showResults = solvedAnimationDone || gaveUp;

    const confirmGiveUp = (e) => {
        // Drop focus, or the next Enter (to submit a guess) would press this button again
        e.currentTarget.blur();
        if (window.confirm("Give up on this word? You'll see the answer when everyone has finished.")) {
            onGiveUp();
        }
    };

    return (
        <>
            {!game.started && <Countdown startsAt={game.startsAt} />}
            {game.started && !solved && !gaveUp && (
                <button
                    onClick={confirmGiveUp}
                    className="fixed top-3 right-3 z-20 rounded-lg bg-white/90 px-3 py-2 text-sm md:text-base
                               font-semibold text-slate-700 shadow-md hover:bg-white hover:text-red-600 hover:shadow-lg
                               focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition"
                >
                    Give up
                </button>
            )}
            <Clock
                checkGuess={checkGuess}
                started={game.started && !gaveUp}
                above={<OpponentBoards room={room} progress={progress} results={results} />}
            />
            {showResults && results && (
                <Results room={room} results={results} error={error} onRematch={onRematch} onLeave={onLeave} />
            )}
        </>
    );
}
