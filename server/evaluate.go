package main

// Colour is the feedback for one letter of a guess.
type Colour string

const (
	Green  Colour = "green"  // right letter, right spot
	Orange Colour = "orange" // right letter, wrong spot
	Gray   Colour = "gray"   // not in the word (or no copies left)
)

// evaluateGuess colours a guess against the answer. Both must be five
// upper-case ASCII letters. It matches shared/evaluateGuess.js, which the
// browser uses for solo play; evaluate_test.go keeps the two in step.
func evaluateGuess(guess, answer string) [5]Colour {
	var result [5]Colour

	// Letters of the answer still available for orange (greens excluded)
	counts := map[byte]int{}
	for i := 0; i < 5; i++ {
		if guess[i] == answer[i] {
			result[i] = Green
		} else {
			counts[answer[i]]++
		}
	}

	for i := 0; i < 5; i++ {
		if result[i] == Green {
			continue
		}
		if counts[guess[i]] > 0 {
			result[i] = Orange
			counts[guess[i]]--
		} else {
			result[i] = Gray
		}
	}
	return result
}
