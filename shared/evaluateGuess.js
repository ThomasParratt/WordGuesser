// Colours a guess against the answer. Both are arrays of five upper-case letters.
// Returns an array of 'green' | 'orange' | 'gray'.
// Shared by the browser (solo play) and the multiplayer server.
export function evaluateGuess(guess, answer) {
    const result = Array(5).fill(null);

    // Letters still available for orange (greens are excluded)
    const answerCounts = {};
    answer.forEach((letter, i) => {
        if (guess[i] !== letter) {
            answerCounts[letter] = (answerCounts[letter] || 0) + 1;
        }
    });

    // First pass: greens
    guess.forEach((letter, i) => {
        if (letter === answer[i]) result[i] = 'green';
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
}
