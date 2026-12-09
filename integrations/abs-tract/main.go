package main

// NanoHive build of abs-tract: the stock router plus /goodreads/ratings, a
// lean lookup for community scores, and /goodreads/book (one book by its
// id). ONE Goodreads call per request, calls
// serialised and spaced ~1.1s apart (the shared read-only key is rate
// limited), three attempts. The stock /goodreads/search stays for
// Audiobookshelf's metadata matching.

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/ahobsonsayers/abs-tract/goodreads"
	"github.com/ahobsonsayers/abs-tract/server"
)

const serverAddress = "0.0.0.0:5555"

var (
	gate     sync.Mutex
	lastCall time.Time
	nonAlnum = regexp.MustCompile(`[^a-z0-9]+`)
	isbnLike = regexp.MustCompile(`^[0-9Xx][0-9Xx-]{8,16}$`)
)

type ratingHit struct {
	GoodreadsId            string  `json:"goodreadsId"`
	GoodreadsUrl           string  `json:"goodreadsUrl"`
	Title                  string  `json:"title"`
	Author                 string  `json:"author"`
	Cover                  string  `json:"cover,omitempty"`
	PublishedYear          string  `json:"publishedYear,omitempty"`
	GoodreadsAverageRating float64 `json:"goodreadsAverageRating"`
	GoodreadsRatingsCount  int     `json:"goodreadsRatingsCount"`
}

func norm(s string) string {
	return strings.Trim(nonAlnum.ReplaceAllString(strings.ToLower(s), " "), " ")
}

// 0 = same author, 1 = shares the surname, 2 = someone else
func authorRank(want, got string) int {
	w, g := norm(want), norm(got)
	if w == "" || g == "" || w == g {
		return 0
	}
	parts := strings.Fields(w)
	surname := parts[len(parts)-1]
	if len(surname) > 2 && strings.Contains(g, surname) {
		return 1
	}
	return 2
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// gated is the one door to Goodreads: calls spaced ~1.1s apart across every
// caller (the shared key is rate limited), three attempts, and the gate is
// released during retry sleeps so nobody waits behind someone's bad luck.
// A 404 is an answer, not a hiccup: no retry.
func gated(parent context.Context, what string, call func(ctx context.Context) error) error {
	var err error
	for attempt := 0; attempt < 3; attempt++ {
		gate.Lock()
		if wait := 1100*time.Millisecond - time.Since(lastCall); wait > 0 {
			time.Sleep(wait)
		}
		ctx, cancel := context.WithTimeout(parent, 8*time.Second)
		err = call(ctx)
		cancel()
		lastCall = time.Now()
		gate.Unlock()
		if err == nil {
			return nil
		}
		log.Printf("goodreads: attempt %d failed for %q: %v", attempt+1, what, err)
		if parent.Err() != nil || isNotFound(err) {
			return err
		}
		select {
		case <-parent.Done():
			return parent.Err()
		case <-time.After(time.Duration(1+attempt) * 1500 * time.Millisecond):
		}
	}
	return err
}

func isNotFound(err error) bool {
	return err != nil && strings.HasPrefix(err.Error(), "404")
}

func searchWithGate(parent context.Context, query, field string) ([]goodreads.WorkHit, error) {
	var works []goodreads.WorkHit
	err := gated(parent, query, func(ctx context.Context) error {
		var e error
		works, e = goodreads.DefaultClient.SearchWorks(ctx, query, field)
		return e
	})
	if err != nil {
		return nil, err
	}
	return works, nil
}

// bookWithGate reads ONE book by its Goodreads id (#36 pasted links, #40
// refreshing numbers without searching again). found=false when Goodreads
// does not know the id (any more).
func bookWithGate(parent context.Context, id string) (hit ratingHit, found bool, err error) {
	var b goodreads.BookHit
	err = gated(parent, "book "+id, func(ctx context.Context) error {
		var e error
		b, e = goodreads.DefaultClient.BookById(ctx, id)
		return e
	})
	if isNotFound(err) {
		return ratingHit{}, false, nil
	}
	if err != nil {
		return ratingHit{}, false, err
	}
	bid := b.Id
	if bid == "" {
		bid = id
	}
	hit = ratingHit{
		GoodreadsId:            bid,
		GoodreadsUrl:           "https://www.goodreads.com/book/show/" + bid,
		Title:                  b.Title,
		Author:                 b.Author,
		Cover:                  b.ImageUrl,
		PublishedYear:          b.PublishedYear,
		GoodreadsAverageRating: b.AverageRating,
		GoodreadsRatingsCount:  b.RatingsCount,
	}
	return hit, true, nil
}

var goodreadsIdRe = regexp.MustCompile(`^[0-9]{1,12}$`)

// /goodreads/book?id=<goodreads id>: one book, same shape as /ratings. An
// unknown id answers 200 with no matches (a 404 here would read as "helper
// not set up" on the theme's side).
func bookHandler(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if !goodreadsIdRe.MatchString(id) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "id must be a Goodreads book number"})
		return
	}
	hit, found, err := bookWithGate(r.Context(), id)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "goodreads did not answer"})
		return
	}
	hits := []ratingHit{}
	if found {
		hits = append(hits, hit)
	}
	writeJSON(w, http.StatusOK, map[string]any{"matches": hits})
}

func ratingsHandler(w http.ResponseWriter, r *http.Request) {
	query := strings.TrimSpace(r.URL.Query().Get("query"))
	author := strings.TrimSpace(r.URL.Query().Get("author"))
	if query == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "query is required"})
		return
	}
	field := "title"
	if isbnLike.MatchString(query) {
		field = "all"
		query = strings.ReplaceAll(query, "-", "")
	}

	works, err := searchWithGate(r.Context(), query, field)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "goodreads did not answer"})
		return
	}

	hits := make([]ratingHit, 0, len(works))
	for _, wk := range works {
		if wk.BookId == "" {
			continue
		}
		hits = append(hits, ratingHit{
			GoodreadsId:            wk.BookId,
			GoodreadsUrl:           "https://www.goodreads.com/book/show/" + wk.BookId,
			Title:                  strings.TrimSpace(wk.Title),
			Author:                 strings.TrimSpace(wk.Author),
			Cover:                  wk.ImageUrl,
			PublishedYear:          strings.TrimSpace(wk.PublishedYear),
			GoodreadsAverageRating: wk.Average(),
			GoodreadsRatingsCount:  wk.Count(),
		})
	}
	if author != "" {
		sort.SliceStable(hits, func(i, j int) bool {
			return authorRank(author, hits[i].Author) < authorRank(author, hits[j].Author)
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"matches": hits})
}

func main() {
	router, err := server.NewRouter()
	if err != nil {
		log.Fatalf("Failed to create router: %s", err)
	}

	job.restore()
	mux := http.NewServeMux()
	mux.HandleFunc("/goodreads/ratings", ratingsHandler)
	mux.HandleFunc("/goodreads/book", bookHandler)
	mux.HandleFunc("/goodreads/scan", scanHandler)
	mux.HandleFunc("/goodreads/scan/", scanHandler)
	mux.Handle("/", router)

	log.Printf("Server listening on %s (with /goodreads/ratings, /goodreads/book and /goodreads/scan)\n", serverAddress)
	err = http.ListenAndServe(serverAddress, mux)
	if err != nil {
		log.Fatalf("Server exited with error: %s", err)
	}
}
