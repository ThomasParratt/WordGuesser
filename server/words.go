package main

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"os"
	"path/filepath"
	"strings"
)

// Words holds the possible answers and every word accepted as a guess.
// All words are stored upper-case.
type Words struct {
	answers []string
	valid   map[string]bool
}

// loadWords reads answers.json and words.json from dir. The server shares
// these files with the app (src/assets) so the two never disagree.
func loadWords(dir string) (*Words, error) {
	var answers, guesses []string
	for name, dst := range map[string]*[]string{"answers.json": &answers, "words.json": &guesses} {
		data, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			return nil, err
		}
		if err := json.Unmarshal(data, dst); err != nil {
			return nil, fmt.Errorf("%s: %w", name, err)
		}
	}
	if len(answers) == 0 {
		return nil, fmt.Errorf("%s: no answers", filepath.Join(dir, "answers.json"))
	}
	return newWords(answers, guesses), nil
}

func newWords(answers, guesses []string) *Words {
	w := &Words{valid: make(map[string]bool, len(answers)+len(guesses))}
	for _, a := range answers {
		a = strings.ToUpper(a)
		w.answers = append(w.answers, a)
		w.valid[a] = true
	}
	for _, g := range guesses {
		w.valid[strings.ToUpper(g)] = true
	}
	return w
}

func (w *Words) randomAnswer() string {
	return w.answers[rand.IntN(len(w.answers))]
}

func (w *Words) isValid(word string) bool {
	return w.valid[word]
}
