import { useState, useEffect } from 'react'
import Board from './Board'
import Keyboard from './Keyboard'
import answers from "../assets/answers.json";
import words from "../assets/words.json";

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

export default function GuessInFive() {
    const [answer] = useState(getRandomWordArray);

    const [typed, setTyped] = useState("");
    const [activeGreen, setGreen] = useState([]);
    const [activeOrange, setOrange] = useState([]);
    const [activeGray, setGray] = useState([]);
    const [chars, setChars] = useState(0);
    const [attempts, setAttempts] = useState(0);
    const [tileResults, setTileResults] = useState(Array(30).fill(null));
    const [win, setWin] = useState(false);
    const [notWord, setNotWord] = useState(false);
    const [message, setMessage] = useState("Genius");

    const [flippingRow, setFlippingRow] = useState(null);
    const [shakingRow, setShakingRow] = useState(null);
    const [bouncingRow, setBouncingRow] = useState(null);

    const evaluateGuess = (guess) => {
        // guess is an array of 5 letters
        const result = Array(5).fill(null);
        // Count available letters for orange (exclude greens)
        const answerCounts = {};
        answer.forEach((l, i) => {
            if (guess[i] !== l) {
                answerCounts[l] = (answerCounts[l] || 0) + 1;
        }
        });
        // First pass: greens
        guess.forEach((letter, i) => {
            if (letter === answer[i]) {
                result[i] = 'green';
            }
        });
        // Second pass: oranges and grays
        guess.forEach((letter, i) => {
            if (result[i] === 'green') return;
            if (answerCounts[letter] > 0) {
                result[i] = 'orange';
                answerCounts[letter]--;
            } else {
                result[i] = 'gray';
            }
        });
        return result;
    };

    const handleClick = (char, index) => {
        setNotWord(false);
        console.log("attempts: " + attempts);
        if (win || attempts >= 6)
            return ;
        if (chars === 5 && index - 19 === 0) // ENTER
        {
            console.log("typed:" + typed);
            const start = attempts * 5;
            const guess = typed.slice(start, start + 5).split("");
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
            setFlippingRow(attempts);
            setTimeout(() => {
                setFlippingRow(null);
            }, 1200);
            console.log(answer);
            console.log(guess);
            if (guess.join("") === answer.join("")) {
                setWin(true);
                setFlippingRow(attempts);

                // Wait for flip to finish before bouncing
                setTimeout(() => {
                    setFlippingRow(null);
                    setBouncingRow(attempts);
                    setTimeout(() => setBouncingRow(null), 1000);
                }, 1200); // match flip total duration
                switch (attempts) {
                    case 1:
                        setMessage("Magnificent");
                        break;
                    case 2:
                        setMessage("Impressive");
                        break;
                    case 3:
                        setMessage("Splendid");
                        break;
                    case 4:
                        setMessage("Great");
                        break;
                    case 5:
                        setMessage("Phew");
                        break;
                    default:
                        console.log("Unknown");
                }
                console.log("WELL DONE!");
            }
            else if (attempts === 5)
            {
                setWin(true);
                setMessage(answer);
            }
            const result = evaluateGuess(guess);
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
            }, 1200);
            setAttempts(prev => prev + 1);
            setChars(0);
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
            {(win || notWord) && (
                <article className="absolute top-12 left-1/2 z-10 w-fit rounded-md bg-gray-800 text-white text-center text-sm md:text-2xl font-semibold p-3 md:p-4 -translate-x-1/2 -translate-y-1/2">{message}</article>
            )}
            <Board
                typed={typed}
                tileResults={tileResults}
                rows={6}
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