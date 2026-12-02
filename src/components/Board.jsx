import { useEffect, useRef } from 'react'

const GAP = 4; // px between tiles (gap-1)

// The board fills whatever space its parent gives it, keeping tiles square.
// Tiles are always sized for six rows; if there are more rows (timed mode),
// the board scrolls and follows the newest row.
export default function Board({ typed, tileResults, rows, flippingRow, shakingRow, bouncingRow }) {
    const scrollRef = useRef(null);

    useEffect(() => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [rows]);

    // Largest board width that fits six square rows in the available height.
    const boardWidth = `min(100cqw, calc((100cqh - ${5 * GAP}px) * 5 / 6 + ${4 * GAP}px), 26rem)`;

    return (
        <div ref={scrollRef} className="flex-1 min-h-0 w-full flex flex-col overflow-y-auto px-2 py-2 [container-type:size]">
            <div
                className="grid grid-cols-5 gap-1 mx-auto my-auto shrink-0"
                style={{ width: boardWidth, '--tile': `calc((${boardWidth} - ${4 * GAP}px) / 5)` }}
            >
                {Array.from({ length: rows * 5 }).map((_, index) => {
                    const letter = typed[index];
                    const result = tileResults[index];
                    const row = Math.floor(index / 5);

                    let bgClass = "bg-white text-black border-2 border-gray-300";
                    if (result === 'green') bgClass = "bg-green-600 text-white border-0";
                    else if (result === 'orange') bgClass = "bg-amber-400 text-white border-0";
                    else if (result === 'gray') bgClass = "bg-gray-600 text-white border-0";
                    else if (letter) bgClass = "border-2 border-gray-600";

                    return (
                        <div
                            key={index}
                            style={{
                                fontSize: 'calc(var(--tile) * 0.5)',
                                ...(flippingRow === row
                                    ? { animationDelay: `${(index % 5) * 150}ms` }
                                    : bouncingRow === row
                                    ? { animationDelay: `${(index % 5) * 100}ms` }
                                    : {}),
                            }}
                            className={`
                                aspect-square flex items-center justify-center font-bold
                                ${bgClass}
                                ${flippingRow === row ? "animate-flip" : ""}
                                ${shakingRow === row ? "animate-shake" : ""}
                                ${bouncingRow === row ? "animate-bounceTile" : ""}
                            `}
                        >
                            {letter}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
