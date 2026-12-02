import back from '../assets/back.svg'

// Keys stretch to fill the screen width (up to a comfortable maximum) and
// scale their height with the screen, so the keyboard always fits.
export default function Keyboard({ alphabet, activeGreen, activeOrange, activeGray, onKey }) {
    const keyClass = (index) => {
        if (activeGreen.includes(index)) return "bg-green-600 text-white";
        if (activeOrange.includes(index)) return "bg-amber-400 text-white";
        if (activeGray.includes(index)) return "bg-gray-600 text-white";
        return "bg-gray-300 text-black active:bg-gray-400";
    };

    const renderKey = (index) => {
        const value = alphabet[index];
        const wide = value === "ENTER" || value === "BACK";
        return (
            <button
                key={index}
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onKey(value, index)}
                className={`${wide ? "flex-[1.5] text-xs sm:text-sm" : "flex-1 text-lg sm:text-xl"}
                            min-w-0 h-[clamp(2.25rem,7dvh,4rem)] rounded-md font-bold select-none
                            flex items-center justify-center ${keyClass(index)}`}
            >
                {value === "BACK" ? <img src={back} alt="Back" className="w-6 h-6" /> : value}
            </button>
        );
    };

    const range = (start, end) => Array.from({ length: end - start }, (_, i) => start + i);
    const rowClass = "flex gap-1 sm:gap-1.5 w-full";

    return (
        <div className="shrink-0 w-full max-w-xl mx-auto px-1 sm:px-2 pb-2 flex flex-col gap-1 sm:gap-1.5">
            <div className={rowClass}>{range(0, 10).map(renderKey)}</div>
            <div className={rowClass}>
                <div className="flex-[0.5]" />
                {range(10, 19).map(renderKey)}
                <div className="flex-[0.5]" />
            </div>
            <div className={rowClass}>{range(19, 28).map(renderKey)}</div>
        </div>
    );
}
