import { useState, useEffect } from 'react'

// End-of-game card, centred over the board. Appears after a short delay so the
// final row can finish flipping before it is covered.
export default function GameOver({ message, onPlayAgain, onMenu, delay = 1800 }) {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const t = setTimeout(() => setVisible(true), delay);
        return () => clearTimeout(t);
    }, [delay]);

    if (!visible) return null;

    return (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-4 animate-fadeIn">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 md:p-8 text-center shadow-2xl">
                <p className="text-2xl md:text-3xl font-bold text-slate-800">{message}</p>
                <div className="mt-6 flex flex-col gap-3">
                    <button
                        autoFocus
                        onClick={onPlayAgain}
                        className="flex items-center justify-center gap-2 rounded-xl bg-green-600 px-6 py-4
                                   text-xl md:text-2xl font-bold text-white shadow-md hover:bg-green-700
                                   hover:shadow-lg focus:outline-none focus-visible:ring-4
                                   focus-visible:ring-green-300 transition"
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                             strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
                            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                            <path d="M3 3v5h5" />
                        </svg>
                        Play again
                    </button>
                    <button
                        onClick={onMenu}
                        className="rounded-xl bg-slate-100 px-6 py-3 text-base md:text-lg font-semibold
                                   text-slate-700 hover:bg-slate-200 focus:outline-none
                                   focus-visible:ring-4 focus-visible:ring-slate-300 transition"
                    >
                        Main menu
                    </button>
                </div>
            </div>
        </div>
    );
}
