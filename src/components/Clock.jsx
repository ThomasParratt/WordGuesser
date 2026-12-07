import { useState, useEffect, useRef } from 'react'
import Board from './Board'
import Keyboard from './Keyboard'
import GameOver from './GameOver'
import answers from "../assets/answers.json";
import words from "../assets/words.json";
import { evaluateGuess } from "../../shared/evaluateGuess";

function getRandomWordArray() {
  const randomIndex = Math.floor(Math.random() * answers.length);
  return answers[randomIndex]
    .toUpperCase()
    .split("");
}

function wordExists(charArray) {
  let word = charArray.join('');
  word = word.toLowerCase();
  console.log(word);
  return words.includes(word);
}

const alphabet = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'];

// Props (all optional; with none, Clock is the solo "Against the clock" game):
//   checkGuess(guess) -> colours or Promise<colours>: scores a guess (an array of five
//     letters). Multiplayer passes one that asks the server, so the browser never
//     knows the answer. Defaults to checking against a random local word.
//   started: the timer runs and input is accepted only while this is true.
//   onGuess(guess, colours): called after each valid guess is scored.
//   above: shown between the timer and the board (multiplayer: opponents' boards).
//   onPlayAgain, onMenu: solo only. When given, a "Play again / Main menu" card
//     appears after a win. Multiplayer leaves them out and shows its own results.
export default function Clock({ checkGuess, started = true, onGuess, above, onPlayAgain, onMenu }) {
    const [localAnswer] = useState(() => (checkGuess ? null : getRandomWordArray()));
    const scoreGuess = checkGuess ?? ((guess) => evaluateGuess(guess, localAnswer));
    // Set while a guess is being scored or animated, so Enter can't submit it twice
    const submitting = useRef(false);

    const [typed, setTyped] = useState("");
    const [activeGreen, setGreen] = useState([]);
    const [activeOrange, setOrange] = useState([]);
    const [activeGray, setGray] = useState([]);
    const [chars, setChars] = useState(0);
    const [attempts, setAttempts] = useState(0);
    const [tileResults, setTileResults] = useState(Array(30).fill(null));
    const [win, setWin] = useState(false);
    const [notWord, setNotWord] = useState(false);
    const [message, setMessage] = useState("");
    // Time shown in the short win message on phones
    const [winSeconds, setWinSeconds] = useState(0);

    const [flippingRow, setFlippingRow] = useState(null);
    const [shakingRow, setShakingRow] = useState(null);
    const [bouncingRow, setBouncingRow] = useState(null);
    const [seconds, setSeconds] = useState(0);

    useEffect(() => {
        if (!started || win) return;
        const interval = setInterval(() => {
            setSeconds(prev => prev + 1);
        }, 1000);

        return () => clearInterval(interval); // cleanup
    }, [started, win]);

    const handleClick = async (char, index) => {
        if (win || !started || submitting.current)
            return ;
        setNotWord(false);
        if (chars === 5 && index - 19 === 0) // ENTER
        {
            const start = attempts * 5;
            const guess = typed.slice(start, start + 5).split("");
            let wine = false;
            if (!wordExists(guess))
            {
                console.log("Word not in list");
                setNotWord(true);
                setShakingRow(attempts);
                setTimeout(() => {
                    setShakingRow(null);
                }, 400);
                setMessage("Word not in list");
                return ;
            }
            submitting.current = true;
            let result;
            try {
                result = await scoreGuess(guess);
            } catch (err) {
                submitting.current = false;
                setNotWord(true);
                setMessage(err?.message || "Couldn't check that guess");
                return ;
            }
            onGuess?.(guess, result);
            setFlippingRow(attempts);
            setTimeout(() => {
                setFlippingRow(null);
            }, 1200);
            if (result.every(r => r === 'green')) {
                setWin(true);
                wine = true;
                setFlippingRow(attempts);

                // Wait for flip to finish before bouncing
                setTimeout(() => {
                    setFlippingRow(null);
                    setBouncingRow(attempts);
                    setTimeout(() => setBouncingRow(null), 1000);
                }, 1200); // match your flip total duration
                setMessage("Completed in " + seconds + " seconds");
                setWinSeconds(seconds);
                console.log("WELL DONE!");
            }
            else if (attempts === 5)
            {
                //setWin(true);
                //setMessage("The word was " + answer.join(""));
            }
            // Update tile results
            const newTileResults = [...tileResults];
            result.forEach((r, i) => {
                newTileResults[start + i] = r;
            });
            result.forEach((r, i) => {
                setTimeout(() => {
                setTileResults(prev => {
                    const updated = [...prev];
                    updated[start + i] = r;
                    return updated;
                });
                }, i * 150 + 300); // half flip timing
            });

            // Update keyboard colors
            const newGreen = [...activeGreen];
            const newOrange = [...activeOrange];
            const newGray = [...activeGray];

            guess.forEach((letter, i) => {
                const keyIndex = alphabet.indexOf(letter);
                if (result[i] === 'green') {
                if (!newGreen.includes(keyIndex)) newGreen.push(keyIndex);
                // Remove from orange if it was there before
                const oi = newOrange.indexOf(keyIndex);
                if (oi !== -1) newOrange.splice(oi, 1);
                } else if (result[i] === 'orange') {
                    if (!newGreen.includes(keyIndex) && !newOrange.includes(keyIndex))
                        newOrange.push(keyIndex);
                    } else {
                    if (!newGreen.includes(keyIndex) && !newOrange.includes(keyIndex))
                        newGray.push(keyIndex);
                }
            });
            setTimeout(() => {
                setGreen(newGreen);
                setOrange(newOrange);
                setGray(newGray);
                if (!wine) {
                    setAttempts(prev => prev + 1);
                    setChars(0);
                }
                submitting.current = false;
            }, 1200);
        }
        else if (index - 19 !== 0 && index - 19 !== 8) // SELECTING CHAR
        {
            if (chars < 5) {
                setChars(prev => prev + 1);
                setTyped(prev => prev + char);
            }
        }
        else if (index - 19 === 8) // BACK
        {
            if (chars !== 0) {
                setTyped(prev => prev.slice(0, -1));
                setChars(prev => prev - 1);
            }
        }
    };

    useEffect(() => {
        const handleKey = (e) => {
            const key = e.key.toUpperCase();
            if (key === "ENTER") handleClick("ENTER", 19);
            else if (key === "BACKSPACE") handleClick("BACK", 27);
            else if (/^[A-Z]$/.test(key)) {
                const index = alphabet.indexOf(key);
                if (index !== -1) handleClick(key, index);
            }
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }); // re-subscribe each render so the handler always sees current state
    
        
    return (
        <section className="h-[100dvh] w-full flex flex-col overflow-hidden">
            {/* Space for the menu button and message */}
            <div className="h-16 md:h-20 shrink-0" />
            {/* pt-3 clears the timer, which hangs ~6px (mobile) below the spacer above */}
            {above && <div className="pt-3 shrink-0">{above}</div>}
            {win && onPlayAgain && <GameOver message={message} onPlayAgain={onPlayAgain} onMenu={onMenu} />}
            {/* Centred with left-1/2, so it only has half the screen before it wraps:
                keep it on one line, and short on phones so it clears the Menu button */}
            <article className="absolute top-12 left-1/2 z-10 w-fit whitespace-nowrap rounded-md bg-gray-800 text-white text-center text-sm md:text-2xl font-semibold p-3 md:p-4 -translate-x-1/2 -translate-y-1/2">
                {win ? (
                    <>
                        <span className="md:hidden">Solved in {winSeconds}s</span>
                        <span className="hidden md:inline">{message}</span>
                    </>
                ) : notWord ? message : seconds}
            </article>
            <Board
                typed={typed}
                tileResults={tileResults}
                rows={attempts + 1}
                flippingRow={flippingRow}
                shakingRow={shakingRow}
                bouncingRow={bouncingRow}
            />
            <Keyboard
                alphabet={alphabet}
                activeGreen={activeGreen}
                activeOrange={activeOrange}
                activeGray={activeGray}
                onKey={handleClick}
            />
        </section>
    );
}