import { useState } from 'react'
import { useRoom, SERVER_URL } from '../multiplayer/useRoom'
import OnlineGame from './OnlineGame'

const MAX_PLAYERS = 6;
const MIN_PLAYERS = 2;

function Card({ children }) {
    return (
        <div className="w-full max-w-md bg-white rounded-2xl shadow-md p-6 flex flex-col gap-4">
            {children}
        </div>
    );
}

function Button({ className = "", ...props }) {
    return (
        <button
            {...props}
            className={`rounded-lg px-4 py-2 font-semibold text-white transition
                        focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
                        disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
        />
    );
}

function JoinForm({ onCreate, onJoin }) {
    const [name, setName] = useState("");
    const [code, setCode] = useState("");
    const hasName = name.trim() !== "";

    return (
        <Card>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600">
                Your name
                <input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    maxLength={16}
                    autoFocus
                    className="rounded-lg border-2 border-slate-300 px-3 py-2 text-base text-slate-800 font-normal focus:outline-none focus:border-blue-500"
                />
            </label>

            <Button onClick={() => onCreate(name)} disabled={!hasName} className="bg-amber-400 hover:bg-amber-500">
                Create a room
            </Button>

            <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-slate-400">
                <span className="flex-1 h-px bg-slate-200" />or join one<span className="flex-1 h-px bg-slate-200" />
            </div>

            <form
                className="flex gap-2"
                onSubmit={e => { e.preventDefault(); onJoin(code, name); }}
            >
                <input
                    value={code}
                    onChange={e => setCode(e.target.value.toUpperCase())}
                    placeholder="CODE"
                    maxLength={4}
                    aria-label="Room code"
                    className="w-full min-w-0 rounded-lg border-2 border-slate-300 px-3 py-2 text-center font-mono text-lg tracking-[0.4em] uppercase focus:outline-none focus:border-blue-500"
                />
                <Button type="submit" disabled={!hasName || code.length !== 4} className="bg-green-600 hover:bg-green-700">
                    Join
                </Button>
            </form>
        </Card>
    );
}

function WaitingRoom({ room, onStart, onLeave }) {
    const isHost = room.hostId === room.you;

    return (
        <Card>
            <div className="text-center">
                <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">Room code</p>
                <p className="font-mono text-4xl font-extrabold tracking-[0.3em] text-slate-800">{room.code}</p>
                <p className="mt-1 text-sm text-slate-500">Share this code so friends can join.</p>
            </div>

            <div>
                <p className="text-sm font-semibold text-slate-600 mb-2">
                    Players ({room.players.length}/{MAX_PLAYERS})
                </p>
                <ul className="flex flex-col gap-1">
                    {room.players.map(p => (
                        <li key={p.id} className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-slate-800">
                            <span>{p.name}{p.id === room.you && <span className="text-slate-400"> (you)</span>}</span>
                            {p.id === room.hostId && <span className="text-xs font-semibold uppercase text-amber-500">Host</span>}
                        </li>
                    ))}
                </ul>
            </div>

            {isHost ? (
                <>
                    <Button
                        onClick={onStart}
                        disabled={room.players.length < MIN_PLAYERS}
                        className="bg-green-600 hover:bg-green-700"
                    >
                        Start game
                    </Button>
                    {room.players.length < MIN_PLAYERS && (
                        <p className="-mt-2 text-center text-sm text-slate-500">Waiting for at least one more player…</p>
                    )}
                </>
            ) : (
                <p className="text-center text-slate-500">Waiting for the host to start…</p>
            )}

            <button onClick={onLeave} className="text-sm text-slate-500 hover:text-slate-800 underline">
                Leave room
            </button>
        </Card>
    );
}

export default function Lobby() {
    const { status, room, game, results, progress, error, create, join, start, leave, guess, giveUp, reconnect } = useRoom();

    if (status === 'open' && room && game) {
        // key: a fresh board for every game
        return (
            <OnlineGame
                key={game.id}
                game={game}
                room={room}
                results={results}
                progress={progress}
                error={error}
                checkGuess={guess}
                onRematch={start}
                onGiveUp={giveUp}
                onLeave={leave}
            />
        );
    }

    return (
        <main className="min-h-[100dvh] w-full bg-gradient-to-b from-slate-50 to-slate-200
                         flex flex-col items-center justify-center gap-4 px-4 py-20">
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800 text-center">
                Against the clock: online
            </h1>

            {status === 'connecting' && <p className="text-slate-500">Connecting…</p>}
            {status === 'waking' && (
                <div className="flex flex-col items-center gap-3 text-center text-slate-600">
                    <span className="w-8 h-8 rounded-full border-4 border-slate-300 border-t-amber-400 animate-spin" />
                    <p className="max-w-md">
                        Waking up the game server… this can take up to a minute
                        if nobody has played for a while.
                    </p>
                </div>
            )}
            {status === 'closed' && (
                <div className="flex flex-col items-center gap-3 text-center text-slate-600">
                    <p className="max-w-md">
                        Can't reach the game server
                        {import.meta.env.DEV && <> at <code className="font-mono">{SERVER_URL}</code>. Is it running?</>}
                        {!import.meta.env.DEV && "."}
                    </p>
                    <Button onClick={reconnect} className="bg-amber-400 hover:bg-amber-500">Try again</Button>
                </div>
            )}
            {status === 'open' && (room
                ? <WaitingRoom room={room} onStart={start} onLeave={leave} />
                : <JoinForm onCreate={create} onJoin={join} />
            )}

            {error && status === 'open' && (
                <p role="alert" className="rounded-md bg-gray-800 px-4 py-2 text-white">{error}</p>
            )}
        </main>
    );
}
