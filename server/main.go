// Command server is the Hunch multiplayer server for "Against the clock".
// The server is the only place that will know each round's answer.
//
// Environment:
//
//	PORT            port to listen on (default 8080)
//	WORDS_DIR       folder with answers.json and words.json (default ../src/assets)
//	HUNCH_ORIGINS   extra browser origins allowed to connect, comma-separated
//	                host patterns, e.g. "hunch.example.com,*.netlify.app"
package main

import (
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

const countdown = 3 * time.Second

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	// Browsers send an Origin header; only these sites may open a connection.
	origins := []string{"localhost:*", "127.0.0.1:*"}
	if extra := os.Getenv("HUNCH_ORIGINS"); extra != "" {
		origins = append(origins, strings.Split(extra, ",")...)
	}

	wordsDir := os.Getenv("WORDS_DIR")
	if wordsDir == "" {
		wordsDir = "../src/assets"
	}
	words, err := loadWords(wordsDir)
	if err != nil {
		log.Fatalf("loading word lists: %v", err)
	}

	srv := newServer(origins, newLobby(words, countdown))
	log.Printf("Hunch server listening on ws://localhost:%s", port)
	log.Fatal(http.ListenAndServe(":"+port, srv))
}

// Server routes HTTP requests: WebSocket connections on "/", and a health check
// that hosting platforms can poll.
type Server struct {
	*http.ServeMux
	lobby   *Lobby
	origins []string
}

func newServer(origins []string, lobby *Lobby) *Server {
	s := &Server{ServeMux: http.NewServeMux(), lobby: lobby, origins: origins}
	s.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	s.HandleFunc("/", s.handleWebSocket)
	return s
}
