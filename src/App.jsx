import GuessInFive from './components/GuessInFive'
import Clock from './components/Clock'
import Lobby from './components/Lobby'
import { useState } from 'react'

const TITLE = [
  { letter: "H", color: "bg-green-600" },
  { letter: "U", color: "bg-gray-600" },
  { letter: "N", color: "bg-amber-400" },
  { letter: "C", color: "bg-gray-600" },
  { letter: "H", color: "bg-green-600" },
];

const MODES = [
  {
    id: "guess",
    name: "Guess in 6",
    description: "The classic challenge. Find the hidden five-letter word in six tries.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-7 h-7">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
    accent: "bg-green-600",
    ring: "hover:ring-green-600",
  },
  {
    id: "timed",
    name: "Against the clock",
    description: "Unlimited guesses, but the timer is running. How fast can you solve it?",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-7 h-7">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2.5M9 2h6" />
      </svg>
    ),
    accent: "bg-amber-400",
    ring: "hover:ring-amber-400",
  },
  {
    id: "online",
    name: "Race your friends",
    description: "Against the clock online. Everyone gets the same word. First to solve it wins.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
        <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.3c2 .8 3.5 2.8 3.5 5.7" />
      </svg>
    ),
    accent: "bg-slate-700",
    ring: "hover:ring-slate-700",
  },
];

const LEGEND = [
  { color: "bg-green-600", text: "Right letter, right spot" },
  { color: "bg-amber-400", text: "Right letter, wrong spot" },
  { color: "bg-gray-600", text: "Not in the word" },
];

function Tile({ letter, color, delay }) {
  const sizes = "w-14 h-14 md:w-20 md:h-20 text-3xl md:text-5xl";
  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className={`${sizes} ${color} flex items-center justify-center rounded-md
                  font-extrabold text-white shadow-md animate-flip`}
    >
      {letter}
    </div>
  );
}

function Home({ onSelect }) {
  return (
    <main className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-slate-200
                     flex flex-col items-center justify-center px-4 py-12">
      <header className="flex flex-col items-center gap-3 mb-10">
        <div className="flex gap-1.5 md:gap-2">
          {TITLE.map((t, i) => (
            <Tile key={i} letter={t.letter} color={t.color} delay={i * 150} />
          ))}
        </div>
        <p className="mt-4 text-slate-600 text-base md:text-lg text-center">
          Five letters. One hidden word. Pick how you want to play.
        </p>
      </header>

      <div className="grid gap-4 md:gap-6 w-full max-w-2xl lg:max-w-4xl md:grid-cols-2 lg:grid-cols-3">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            onClick={() => onSelect(mode.id)}
            className={`group flex flex-col items-start text-left bg-white rounded-2xl p-6 shadow-md ring-2 ring-transparent
                        ${mode.ring} hover:shadow-xl hover:-translate-y-1
                        focus:outline-none focus-visible:ring-blue-500
                        transition-all duration-200`}
          >
            <div className={`${mode.accent} text-white w-12 h-12 rounded-xl flex items-center justify-center mb-4`}>
              {mode.icon}
            </div>
            <h2 className="text-xl md:text-2xl font-bold text-slate-800">{mode.name}</h2>
            <p className="mt-2 text-slate-500">{mode.description}</p>
            <span className="mt-auto pt-4 inline-flex items-center gap-1 font-semibold text-slate-800">
              Play
              <span className="transition-transform duration-200 group-hover:translate-x-1">→</span>
            </span>
          </button>
        ))}
      </div>

      <section className="mt-10 w-full max-w-2xl bg-white/60 rounded-2xl px-6 py-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3 text-center">
          How to read the tiles
        </h3>
        <ul className="flex flex-col sm:flex-row sm:justify-center gap-3 sm:gap-6">
          {LEGEND.map((item) => (
            <li key={item.text} className="flex items-center gap-2 text-sm text-slate-700">
              <span className={`${item.color} w-5 h-5 rounded shrink-0`} />
              {item.text}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function App() {
  const [game, setGame] = useState("");
  // Bumped by "Play again": used as the game's key so it remounts with fresh state and a new word.
  const [round, setRound] = useState(0);
  const playAgain = () => setRound(r => r + 1);

  return (
    <>
      {game === "" && <Home onSelect={setGame} />}
      {game !== "" && (
        // On phones only the arrow shows, so messages centred at the top have room
        <button
          onClick={() => setGame("")}
          aria-label="Menu"
          className="fixed top-3 left-3 z-20 flex items-center gap-1.5 rounded-lg bg-white/90
                     px-2.5 sm:px-3 py-2 text-sm md:text-base font-semibold text-slate-700 shadow-md
                     hover:bg-white hover:shadow-lg focus:outline-none focus-visible:ring-2
                     focus-visible:ring-blue-500 transition"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
               strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
               className="w-5 h-5 sm:w-4 sm:h-4">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          <span className="hidden sm:inline">Menu</span>
        </button>
      )}
      {game === "guess" && <GuessInFive key={round} onPlayAgain={playAgain} onMenu={() => setGame("")} />}
      {game === "timed" && <Clock key={round} onPlayAgain={playAgain} onMenu={() => setGame("")} />}
      {game === "online" && <Lobby />}
    </>
  )
}
