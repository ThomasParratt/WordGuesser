const ROWS = 6; // the latest guesses shown per opponent

const COLOURS = {
    green: "bg-green-600",
    orange: "bg-amber-400",
    gray: "bg-gray-600",
};

function MiniBoard({ name, rows, solved }) {
    const hidden = Math.max(0, rows.length - ROWS);
    const shown = rows.slice(hidden);
    const blanks = ROWS - shown.length;

    return (
        <div className="flex flex-col items-center gap-1 shrink-0" title={`${name}: ${rows.length} guesses`}>
            <div className="grid grid-cols-5 gap-px md:gap-0.5" aria-hidden="true">
                {shown.flatMap((row, r) => row.map((colour, i) => (
                    <span key={`${r}-${i}`} className={`w-2 h-2 md:w-3 md:h-3 rounded-sm ${COLOURS[colour]}`} />
                )))}
                {Array.from({ length: blanks * 5 }, (_, i) => (
                    <span key={`blank-${i}`} className="w-2 h-2 md:w-3 md:h-3 rounded-sm bg-slate-200" />
                ))}
            </div>
            <p className="max-w-[4.5rem] md:max-w-[6rem] truncate text-xs md:text-sm font-semibold text-slate-700">
                {solved && <span className="text-green-600">✓ </span>}
                {name}
            </p>
            <p className="-mt-1 h-3 text-[10px] md:text-xs text-slate-400">
                {hidden > 0 ? `+${hidden} earlier` : ""}
            </p>
        </div>
    );
}

// Every opponent's board, colours only, so you can see how the race is going
// without seeing their letters.
export default function OpponentBoards({ room, progress, results }) {
    const opponents = room.players.filter(p => p.id !== room.you);
    if (opponents.length === 0) return null;

    const solvedIds = new Set(results?.standings.filter(p => p.timeMs).map(p => p.id));

    return (
        <div className="shrink-0 w-full overflow-x-auto px-2">
            <div className="flex w-fit mx-auto gap-4 md:gap-6">
                {opponents.map(p => (
                    <MiniBoard key={p.id} name={p.name} rows={progress[p.id] ?? []} solved={solvedIds.has(p.id)} />
                ))}
            </div>
        </div>
    );
}
