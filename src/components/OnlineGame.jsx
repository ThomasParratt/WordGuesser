import { useEffect, useState } from 'react'
import Clock from './Clock'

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

// One player's view of a multiplayer game: their own board, timed by the server.
export default function OnlineGame({ game, checkGuess }) {
    return (
        <>
            {!game.started && <Countdown startsAt={game.startsAt} />}
            <Clock checkGuess={checkGuess} started={game.started} />
        </>
    );
}
