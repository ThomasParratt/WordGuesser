package main

import "testing"

func TestEvaluateGuess(t *testing.T) {
	const G, O, X = Green, Orange, Gray

	tests := []struct {
		guess, answer string
		want          [5]Colour
	}{
		{"CRANE", "CRANE", [5]Colour{G, G, G, G, G}},
		{"ABCDE", "FGHIJ", [5]Colour{X, X, X, X, X}},
		// Repeated letters only get as many oranges as the answer has spare copies
		{"KEBAB", "ABBEY", [5]Colour{X, O, G, O, O}},
		{"EERIE", "CRANE", [5]Colour{X, X, O, X, G}},
		{"FLOOD", "ROBOT", [5]Colour{X, X, O, G, X}},
	}

	for _, tt := range tests {
		t.Run(tt.guess+"/"+tt.answer, func(t *testing.T) {
			if got := evaluateGuess(tt.guess, tt.answer); got != tt.want {
				t.Errorf("evaluateGuess(%q, %q) = %v, want %v", tt.guess, tt.answer, got, tt.want)
			}
		})
	}
}
